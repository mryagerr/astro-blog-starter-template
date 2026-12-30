---
title: 'Scheduling and Automating Data Pipelines'
description: 'Move from manually running scripts to pipelines that run on a schedule — using cron, Python schedulers, and lightweight orchestration tools.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-scheduling.png'
difficulty: 'high'
tags: ['pipelines']
---

A script you run manually is a chore. A script that runs on a schedule is a pipeline. Automation is what turns a one-off data pull into a reliable data feed. This article covers the progression from simple cron jobs to lightweight orchestration — with the right tool for each stage.

## When to Automate

Not every script needs a schedule. Automate when:

- The data needs to be fresh (daily prices, hourly API polls, [real-time feeds](/article/working-with-websockets-and-streaming-data/))
- The script runs more than once a week
- Other people or systems depend on the output being available

Don't automate scripts that are still changing or that fail intermittently. Fix the script first, then put it on a schedule.

## Option 1: Cron (Linux/macOS)

Cron is the simplest scheduler there is. It's already installed on macOS and on most Linux servers, though not in slim Docker images, and it uses almost no resources.

### Basic Cron Syntax

```
┌───────── minute (0-59)
│ ┌───────── hour (0-23)
│ │ ┌───────── day of month (1-31)
│ │ │ ┌───────── month (1-12)
│ │ │ │ ┌───────── day of week (0-6, Sunday=0)
│ │ │ │ │
* * * * * command
```

Common patterns:

```cron
# Every day at 6:00 AM
0 6 * * * /usr/bin/python3 /home/user/scripts/fetch_prices.py

# Every hour
0 * * * * /usr/bin/python3 /home/user/scripts/poll_api.py

# Every 15 minutes
*/15 * * * * /usr/bin/python3 /home/user/scripts/check_feed.py

# Every weekday after the US market close (server clock set to UTC)
5 21 * * 1-5 /usr/bin/python3 /home/user/scripts/daily_close.py
```

Edit your crontab with `crontab -e`. Use absolute paths for the interpreter, the script and every file the script opens. Cron starts jobs in your home directory with a bare environment: on Ubuntu, `PATH` is just `/usr/bin:/bin`, and nothing from your `.bashrc` or `.profile` is loaded.

### Time Zones and Daylight Saving

Cron reads those times in the server's time zone, and most cloud servers run on UTC. That matters for anything tied to local time. The US stock market's regular session closes at 4 PM in New York all year, but 4 PM in New York is not a fixed UTC time:

| | Market close, in UTC | `0 20 * * 1-5` runs at | `5 21 * * 1-5` runs at |
|---|---|---|---|
| Summer (EDT, UTC-4) | 20:00 | 4:00 PM New York | 5:05 PM New York |
| Winter (EST, UTC-5) | 21:00 | **3:00 PM New York** | 4:05 PM New York |

A job set to 20:00 UTC looks right in July. From November to March it runs an hour before the close and saves prices that aren't final, without raising an error. There are three ways to handle it:

- **Pick a UTC time that is late enough in both seasons.** `5 21 * * 1-5` always runs after the close. It just waits an extra hour in summer.
- **Set `CRON_TZ`, if your cron supports it.** On Fedora and Red Hat systems, the line `CRON_TZ=America/New_York` above a job makes cron read its times in New York time. Debian and Ubuntu ship a different cron that ignores the setting and carries on in server time, so test it before relying on it.
- **Use a scheduler that understands time zones.** APScheduler, Prefect and GitHub Actions, all covered below, do.

None of these know about market holidays. The job still runs on New Year's Day, so the script has to cope with a day that has no new prices.

### Capturing Output

```cron
# Redirect stdout and stderr to a log file
0 6 * * * /usr/bin/python3 /home/user/scripts/fetch.py >> /home/user/logs/fetch.log 2>&1
```

Rotate logs with `logrotate` to prevent them from growing indefinitely.

### Cron Limitations

- No built-in retry on failure
- No dependency management between jobs
- Difficult to monitor across multiple machines
- No time zone setting per job on Debian and Ubuntu

For simple single-machine pipelines, cron is the right tool. For anything more complex, use a proper scheduler.

## Option 2: APScheduler (In-Process Python)

If your pipeline is already a Python script, `APScheduler` lets you add scheduling inside the process — no cron setup required.

```python
from apscheduler.schedulers.blocking import BlockingScheduler
from datetime import datetime

scheduler = BlockingScheduler()

@scheduler.scheduled_job("interval", minutes=30)
def fetch_data():
    print(f"Running fetch at {datetime.now()}")
    # your data collection logic here

@scheduler.scheduled_job(
    "cron",
    day_of_week="mon-fri", hour=16, minute=5,
    timezone="America/New_York",   # 4:05 PM New York time, all year
)
def daily_report():
    print("Running daily report")
    # your report logic here

scheduler.start()
```

Install with `pip install apscheduler`. APScheduler supports interval, cron-style, and one-shot schedules. It runs in-process, so it lives and dies with your script.

Useful for:
- Long-running processes that also poll on a schedule
- Development environments where you don't want to configure system cron
- Scripts that need to pass in-memory state between runs

## Option 3: Prefect (Lightweight Orchestration)

When your pipeline has multiple steps, dependencies, and you want observability, a proper orchestrator is worth the setup cost. Prefect is the most approachable option for solo and small-team projects.

### Installing and Running Locally

```bash
pip install prefect
prefect server start   # starts the local UI at http://localhost:4200

# In a second terminal: send your runs to that server, so they show up in the UI
prefect config set PREFECT_API_URL=http://127.0.0.1:4200/api
```

### Defining a Flow

```python
from pathlib import Path

from prefect import flow, task
import pandas as pd
import requests

@task(retries=3, retry_delay_seconds=60)
def fetch_prices(ticker: str) -> list:
    response = requests.get(f"https://api.example.com/prices/{ticker}", timeout=30)
    response.raise_for_status()
    return response.json()["prices"]

@task
def clean_prices(prices: list) -> pd.DataFrame:
    df = pd.DataFrame(prices)
    df["price"] = pd.to_numeric(df["price"], errors="coerce")
    return df.dropna(subset=["price"])

@task
def save_prices(df: pd.DataFrame, ticker: str):
    out_dir = Path("data/cleaned")
    out_dir.mkdir(parents=True, exist_ok=True)
    df.to_csv(out_dir / f"{ticker}_prices.csv", index=False)
    print(f"Saved {len(df)} rows for {ticker}")

@flow(name="daily-price-pipeline")
def price_pipeline(tickers: list = ["AAPL", "MSFT", "GOOG"]):
    for ticker in tickers:
        prices = fetch_prices(ticker)
        df = clean_prices(prices)
        save_prices(df, ticker)

if __name__ == "__main__":
    price_pipeline()
```

### Scheduling a Flow

Replace the last two lines of the script with a call to `serve`, which registers the schedule and then keeps running, waiting for the next run to come due:

```python
from prefect.schedules import Cron

if __name__ == "__main__":
    price_pipeline.serve(
        name="daily-prices",
        schedule=Cron("5 16 * * 1-5", timezone="America/New_York"),
    )
```

Because the schedule carries its own time zone, 4:05 PM means 4:05 PM in New York in January and in July. The shorter form, `serve(cron="5 16 * * 1-5")`, also works, but it runs in UTC.

Prefect gives you:
- **Automatic retries** with configurable backoff
- **Run history** with success/failure status per task
- **Parameter passing** between tasks without global state
- **A web UI** showing every run, its logs, and its duration

## Handling Failures Gracefully

Scheduled jobs fail silently by default. Add alerting so failures don't go unnoticed.

### Simple Email Alert (via smtplib)

```python
import os
import smtplib
import traceback
from email.message import EmailMessage

def send_alert(subject: str, body: str):
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = "pipeline@example.com"
    msg["To"] = "you@example.com"
    msg.set_content(body)

    with smtplib.SMTP("smtp.gmail.com", 587, timeout=30) as smtp:
        smtp.starttls()
        smtp.login("pipeline@example.com", os.environ["SMTP_PASSWORD"])
        smtp.send_message(msg)

# Wrap your main function
if __name__ == "__main__":
    try:
        run_pipeline()
    except Exception:
        send_alert("Pipeline failed", traceback.format_exc())
        raise
```

Send the full traceback rather than `str(e)`. For a missing column, `str(e)` is just the column's name in quotes, which tells you very little at 7 AM. The password comes from the environment, which [Secrets Management](#secrets-management) covers below.

This alert only fires when the script starts and then fails. If the server is down or the crontab line is wrong, nothing runs and nothing is sent. A freshness check on the output, run from somewhere else, catches that case.

### Logging to File

```python
import logging
from pathlib import Path

LOG_DIR = Path(__file__).parent / "logs"   # next to the script, not wherever cron starts
LOG_DIR.mkdir(exist_ok=True)

logging.basicConfig(
    filename=LOG_DIR / "pipeline.log",
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(message)s",
)

logger = logging.getLogger(__name__)

logger.info("Pipeline started")
# ... pipeline code ...
logger.info("Pipeline finished: %d rows written", row_count)
```

## Idempotency: Safe to Re-Run

Automated pipelines will run multiple times. Some will overlap or run twice due to bugs or retries. Write your pipeline so running it twice produces the same result as running it once.

```python
# Idempotent inserts in SQLite, keyed on the table's PRIMARY KEY.
# conn is an open sqlite3 connection; rows is a list of (ticker, date, close).
# (pandas' to_sql has no "skip existing rows" option: `method` only accepts
# None, "multi", or a callable, so do this with SQL directly.)

# Skip rows whose key already exists
conn.executemany(
    "INSERT OR IGNORE INTO prices (ticker, date, close) VALUES (?, ?, ?)",
    rows,
)

# Or overwrite them with the new values
conn.executemany(
    "INSERT OR REPLACE INTO prices (ticker, date, close) VALUES (?, ?, ?)",
    rows,
)
```

An idempotent pipeline is safe to re-run from any point. This makes debugging and recovery vastly simpler.

## Secrets Management

Scheduled pipelines almost always need credentials — API keys, database passwords, email app passwords. How you store and access those secrets matters.

### What Not to Do

Never put secrets directly in source code or commit them to a repository:

```python
# BAD — visible to anyone with repo access
API_KEY = "sk-live-abc123..."
```

### Local Development: .env Files

Store secrets in a `.env` file in the project root and load them with `python-dotenv`. The `.env` file is listed in `.gitignore` so it is never committed.

```bash
pip install python-dotenv
```

```ini
# .env  (never commit this file)
EXAMPLE_API_KEY=sk-live-abc123...
SMTP_PASSWORD=app-password-here
DB_PASSWORD=secret
```

```python
# At the top of run.py or any script that needs credentials
from dotenv import load_dotenv
import os

load_dotenv()   # reads .env into environment variables

API_KEY = os.environ["EXAMPLE_API_KEY"]
```

### GitHub Actions: Repository Secrets

For pipelines that run in GitHub Actions, store secrets in the repository settings under **Settings → Secrets and variables → Actions**, then reference them in the workflow:

```yaml
# .github/workflows/pipeline.yml
name: Daily pipeline

on:
  schedule:
    - cron: "5 16 * * 1-5"          # 4:05 PM New York time, Monday to Friday
      timezone: "America/New_York"  # leave this out and GitHub uses UTC
  workflow_dispatch:                # adds a button for running it by hand

jobs:
  run:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: "3.13"
      - run: pip install -r requirements.txt
      - run: python run.py
        env:
          EXAMPLE_API_KEY: ${{ secrets.EXAMPLE_API_KEY }}
          SMTP_PASSWORD: ${{ secrets.SMTP_PASSWORD }}
```

GitHub masks these values if they show up in the logs, but only when it finds the exact text. Its documentation says that [automatic redaction is not guaranteed](https://docs.github.com/en/actions/reference/security/secure-use), because a secret that has been encoded, split or embedded in JSON no longer matches. Don't print credentials and rely on the mask.

[GitHub's schedule documentation](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) lists three limits to know about before you depend on it:

- The schedule only runs from the default branch. A workflow file on a feature branch won't fire.
- Runs can start late, or be dropped, when GitHub is busy. The start of every hour is the worst time, so avoid minute 0.
- In a public repository, schedules switch off after 60 days without any activity.

### Production Servers: Environment Variables

On a VPS or cloud VM, set environment variables at the system or service level rather than using a `.env` file. For `systemd` services:

```ini
# /etc/systemd/system/pipeline.service
[Service]
EnvironmentFile=/etc/pipeline.env
ExecStart=/usr/bin/python3 /opt/pipeline/run.py
```

```bash
sudo chmod 600 /etc/pipeline.env   # one KEY=value per line, readable by root only
```

Keep the values in that separate file rather than writing them into the unit with `Environment=`. The systemd manual (`man systemd.exec`) warns that variables set in a unit can be read by unprivileged users on the machine, and recommends `LoadCredential=` for passwords and keys that need stronger protection.

Cron is the case that catches people out. It doesn't read `.bashrc` or `.profile`, so a key exported there works when you run the script by hand and is missing when cron runs it. Two things do work:

- **Load `.env` inside the script**, as shown above. `load_dotenv()` starts looking in the script's own folder, so it finds the file no matter where cron starts the job.
- **Set the variable in the crontab.** A line such as `EXAMPLE_API_KEY=sk-live-abc123...` above the jobs applies to every job below it.

The principle in all cases is the same: secrets live in the environment, not in the code. The script reads them with `os.environ["KEY"]` — if the variable is missing, the pipeline fails immediately with a clear `KeyError` rather than silently using a wrong value.

## Choosing the Right Tool

| Situation | Recommended Tool |
|-----------|-----------------|
| Single script, simple schedule | Cron |
| Python process with in-built scheduling | APScheduler |
| Code already on GitHub, no server to run it on | GitHub Actions |
| Multi-step pipeline, need retries + UI | Prefect |
| Large team, complex dependencies | Airflow or Dagster |

Start simple. Cron handles most scheduled jobs. Add complexity only when you hit a concrete limitation.

## Next Steps

- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)** — End-to-end pipeline structure before adding scheduling.
- **[Data Cleaning and Validation](/article/data-cleaning-and-validation/)** — Ensuring your scheduled pulls produce clean output.
- **[ETL vs ELT: Choosing the Right Pipeline Pattern](/article/etl-vs-elt/)** — Understanding the pipeline architecture before deciding where and when transformations run.
