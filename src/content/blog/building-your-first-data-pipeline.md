---
title: 'Building Your First Data Pipeline'
description: 'Working Python for extract, transform and load, plus the three decisions that turn a script into a pipeline: where it runs, what starts it, and where the data lands.'
pubDate: 'Mar 24 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-pipeline.png'
difficulty: 'high'
tags: ['pipelines']
---

"Build a data pipeline" sounds like it needs a platform team and a budget. It doesn't. A pipeline is three stages of code plus three decisions about where that code lives:

```
SCHEDULER  ──▶  COMPUTE                            ──▶  STORAGE
"run at 6am"    Extract ──▶ Transform ──▶ Load          raw + clean
```

The stages do the work. The decisions make it a pipeline rather than a script someone has to remember to run. This guide builds the code first, then makes each decision with the smallest tool that works.

## The Three Stages

| Stage | What Happens |
|-------|-------------|
| **Extract** | Pull data from the source (API, file, database) |
| **Transform** | Clean, reshape, deduplicate and validate it |
| **Load** | Write it to the destination (database, file, warehouse) |

This is **ETL**. Load the raw data first and transform it inside the database, and the same three verbs become ELT. [ETL vs ELT](/article/etl-vs-elt/) covers when each one fits.

## Project Structure

```
project/
├── data/
│   ├── raw/           # exactly what the source returned, never edited
│   ├── clean/         # transformed output
│   └── journal.db     # where the clean data is loaded
├── pipeline/
│   ├── __init__.py
│   ├── extract.py     # fetches from the source
│   ├── transform.py   # cleans and reshapes
│   ├── load.py        # writes to the destination
│   └── incremental.py # added later: fetch only what's new
├── logs/
├── run.py             # runs the stages in order
├── requirements.txt   # pandas, requests
└── .env               # API keys (never commit this)
```

## Step 1: Extract

The extract stage saves what the source returns, unmodified. Transformation logic changes as you learn more about the data, and a raw copy means you can re-run a fixed transform without fetching everything again.

```python
# pipeline/extract.py
import json
import os
import time
from pathlib import Path

import requests

API_BASE = "https://api.example.com"
HEADERS = {"Authorization": f"Bearer {os.environ['EXAMPLE_API_KEY']}"}
PAGE_SIZE = 100

def fetch_all(endpoint, **filters):
    """Return every record from a paginated endpoint."""
    records, page = [], 1
    while True:
        resp = requests.get(
            f"{API_BASE}/{endpoint}",
            headers=HEADERS,
            params={**filters, "page": page, "per_page": PAGE_SIZE},
            timeout=30,
        )
        resp.raise_for_status()
        batch = resp.json()["results"]
        if not batch:   # an empty page means we have everything
            return records
        records.extend(batch)
        page += 1
        time.sleep(0.2)

def extract_users(raw_path="data/raw/users.json"):
    records = fetch_all("users")
    Path(raw_path).parent.mkdir(parents=True, exist_ok=True)
    Path(raw_path).write_text(json.dumps(records, indent=2))
    print(f"Extracted {len(records)} users → {raw_path}")
    return raw_path
```

The `timeout` matters: without it, a server that stops responding hangs the pipeline forever.

So does stopping at an *empty* page rather than a short one. Many APIs cap the page size, so a request for 100 records may return 50. A loop that takes the first short page for the last one would load those 50, report success, and quietly drop the rest.

## Step 2: Transform

```python
# pipeline/transform.py
import json
from pathlib import Path

import pandas as pd

def transform_users(raw_path, clean_path="data/clean/users.csv"):
    df = pd.DataFrame(json.loads(Path(raw_path).read_text()))
    df.columns = df.columns.str.lower().str.replace(" ", "_")

    # Rows without an id or email can't be used. The gaps also turned the
    # ids into floats, so turn them back into integers.
    df = df.dropna(subset=["id", "email"]).astype({"id": "int64"})

    df["email"] = df["email"].str.strip().str.lower()
    df["name"] = df["name"].str.strip()
    df["created_at"] = pd.to_datetime(df["created_at"], errors="coerce", utc=True)

    # One row per email, keeping the most recent
    df = df.sort_values("created_at", ascending=False, na_position="last")
    df = df.drop_duplicates(subset="email")

    Path(clean_path).parent.mkdir(parents=True, exist_ok=True)
    df[["id", "name", "email", "created_at", "status"]].to_csv(clean_path, index=False)
    print(f"Transformed {len(df)} users → {clean_path}")
    return clean_path
```

## Step 3: Load

```python
# pipeline/load.py
import sqlite3
from contextlib import closing

import pandas as pd

def load_users(clean_path, db_path="data/journal.db"):
    df = pd.read_csv(clean_path)
    with closing(sqlite3.connect(db_path)) as conn:
        df.to_sql("users", conn, if_exists="replace", index=False)
        count = conn.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    print(f"Loaded {count} users → {db_path}")
```

`if_exists="replace"` rebuilds the table on every run. That is the simplest way to make a pipeline **idempotent**: run it twice, and you get the same table, not twice the rows.

## Step 4: Wire It Together

```python
# run.py
from pipeline.extract import extract_users
from pipeline.transform import transform_users
from pipeline.load import load_users

def run():
    raw_path = extract_users()
    clean_path = transform_users(raw_path)
    load_users(clean_path)

if __name__ == "__main__":
    run()
```

```
$ python run.py
Extracted 247 users → data/raw/users.json
Transformed 241 users → data/clean/users.csv
Loaded 241 users → data/journal.db
```

There is no `try`/`except` here on purpose. An unhandled error already stops the run, prints a traceback and returns a failing exit code. Catching the error only to print it risks turning a failure into a run that looks fine. Handle an error only when there is something useful to do about it, such as retrying a request or sending an alert.

## Decision 1: Where It Runs

A pipeline that only runs on your laptop stops when you close the lid. It needs a designated home: a known place where the work runs every time, whether or not you're logged in.

| Option | Good for | Trade-off |
|---|---|---|
| Your own laptop or desktop | First prototype, learning | Stops when the machine sleeps |
| A small always-on VM | Steady daily jobs | You patch and babysit it |
| A container (Docker, ECS, Cloud Run) | Reproducible dependencies | You build and store an image |
| A serverless function (Lambda, Cloud Functions, Workers) | Short, spiky jobs | Time and memory limits, cold starts |
| A managed runner (GitHub Actions) | Jobs whose code already lives there | Tied to that platform's quotas |

Whichever you pick, pin the Python version and the packages (`requirements.txt` or a container image), so the job doesn't break the day a library updates. And size it for the work. Ten thousand rows need a tiny machine. Don't reach for a cluster to move a spreadsheet.

For a first real pipeline, a small VM or a scheduled GitHub Actions job is plenty.

## Decision 2: What Starts It

### Cron (Linux and macOS)

Cron comes with macOS and most Linux systems. Give it a time pattern and a command, and it runs that command on schedule. Edit the schedule with `crontab -e`, then add one line:

```bash
0 6 * * * cd /home/me/project && set -a && . ./.env && .venv/bin/python run.py >> logs/run.log 2>&1
```

The five fields in front are minute, hour, day of month, month and day of week, and `*` means "every":

| Pattern | Meaning |
|---|---|
| `*/15 * * * *` | Every 15 minutes |
| `0 * * * *` | Top of every hour |
| `0 6 * * *` | Every day at 6:00 AM |
| `0 6 * * 1` | Every Monday at 6:00 AM |
| `0 0 1 * *` | Midnight on the first of each month |

The rest of the line is there because of three things that trip people up:

- **Cron starts in your home directory.** Relative paths like `data/raw` resolve there unless you `cd` into the project first.
- **Cron has almost no environment.** It doesn't load your shell profile, so your [virtual environment](/article/python-virtual-environments/) isn't active and `EXAMPLE_API_KEY` isn't set. `set -a && . ./.env` loads the keys, and `.venv/bin/python` picks the right Python.
- **Cron fails quietly.** It tries to email you the output, which goes nowhere on most machines. Send output and errors to a log file instead, and create the `logs/` folder first. If it doesn't exist, the redirect fails and the job never runs.

Cron also uses the computer's own time zone, which is UTC on most cloud servers. There, `0 6` runs at 1 or 2 in the morning in New York, depending on the season. If the local hour matters, see [Time Zones and Daylight Saving](/article/scheduling-and-automating-pipelines/#time-zones-and-daylight-saving).

On Windows, Task Scheduler does the same job.

### GitHub Actions (no server)

```yaml
# .github/workflows/pipeline.yml
name: Data pipeline
on:
  schedule:
    - cron: '0 6 * * *'
      timezone: 'America/New_York'  # leave this out and GitHub uses UTC
  workflow_dispatch:                # adds a "Run workflow" button, for testing

jobs:
  run:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-python@v7
        with:
          python-version: '3.12'
      - run: pip install -r requirements.txt
      - run: python run.py
        env:
          EXAMPLE_API_KEY: ${{ secrets.EXAMPLE_API_KEY }}
```

Two limits to know about. Scheduled runs can be delayed or dropped when GitHub is busy, which is fine for "sometime this morning" and not for "exactly at 6:00." And every run gets a fresh machine that is thrown away afterward, so the SQLite file in this example would vanish. Load into a hosted database instead, or save the files as build artifacts.

## Decision 3: Where the Data Lands

| Storage type | Examples | Use it for |
|---|---|---|
| Object storage | S3, R2, GCS, or a local `data/raw/` folder | Raw, untouched source data |
| Relational database | PostgreSQL, SQLite, MySQL | Clean rows that apps and analysts query |
| Data warehouse | Snowflake, BigQuery, Redshift | Analytical queries over large tables |
| Embedded analytical engine | DuckDB | Warehouse-style SQL over local files, no server |

File formats are a separate choice. CSV, JSON and Parquet describe how the bytes are laid out, and most of these systems can read or write all three. Parquet files queried by DuckDB make a perfectly good small warehouse. [Stop Forcing Tools Into Jobs They Weren't Built For](/article/tool-job-fit/) covers the signs that you've outgrown it.

Whatever you choose, keep raw and clean data apart. Your cleaning logic will change, and when it does you replay it against the raw files you already have.

## Loading Only What's New

Rebuilding the whole table works fine while the data is small. Once the source grows or the API enforces rate limits, fetch only what changed since the last run. That takes a **watermark**: a saved marker of how far the last successful run got.

```python
# pipeline/incremental.py
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from pipeline.extract import fetch_all

STATE_FILE = Path("data/pipeline_state.json")
RAW_DIR = Path("data/raw")

def load_watermark():
    if STATE_FILE.exists():
        return json.loads(STATE_FILE.read_text())["events_since"]
    return "2020-01-01T00:00:00Z"  # first run: take everything

def sync_events(db_path="data/journal.db"):
    since = load_watermark()
    events = fetch_all("events", since=since)
    if not events:
        print(f"No new events since {since}")
        return

    # Keep the raw copy before touching anything
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    (RAW_DIR / f"events_{stamp}.json").write_text(json.dumps(events))

    # "with conn" commits if everything worked and rolls back if anything failed
    with closing(sqlite3.connect(db_path)) as conn, conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS events (
                id TEXT PRIMARY KEY, user_id TEXT, event_type TEXT,
                created_at TEXT, amount REAL
            )
        """)
        conn.executemany(
            "INSERT OR REPLACE INTO events "
            "VALUES (:id, :user_id, :event_type, :created_at, :amount)",
            events,
        )

    # Move the watermark last, once the load has been committed
    latest = max(e["created_at"] for e in events)
    STATE_FILE.write_text(json.dumps({"events_since": latest}))
    print(f"Upserted {len(events)} events; next run starts at {latest}")
```

The order is what makes this safe. The watermark moves **last**, after the load has been committed. Save it right after the fetch instead, and a crash during the load means those records are never fetched again.

`INSERT OR REPLACE` (in PostgreSQL, `INSERT ... ON CONFLICT DO UPDATE`) makes a re-run harmless: a record that arrives twice overwrites itself instead of being duplicated. That only works if the key is stable. Keyed on something that changes between runs, such as a load timestamp, it would insert duplicates.

Two things to check about your API:

- **Is the `since` filter inclusive?** If it only returns records *after* the timestamp, step the watermark back a little, so records sharing the last timestamp aren't missed. The upsert absorbs the overlap.
- **Is there an `updated_at` field?** Use it instead of `created_at` if there is, or edits to old records will never be picked up. Either way, comparing timestamps as text only works if they all share one format and time zone.

## What to Build Next

- **Validation.** Check row counts, required columns and types before loading. [Data Cleaning and Validation](/article/data-cleaning-and-validation/) shows how.
- **Logging.** Replace `print()` with Python's `logging` module, so you can control the level of detail.
- **Run history.** Write a row to a `pipeline_runs` table with the time, record count and any error.
- **An orchestrator**, once cron starts to hurt. When you need retries, dependencies between jobs or backfills, Airflow, Dagster and Prefect take over the scheduler's job. [Scheduling and Automating Data Pipelines](/article/scheduling-and-automating-pipelines/) covers that step.

The heavy tooling can wait. Once this runs on a schedule and writes somewhere durable, it is a pipeline. Start with the floor.

## Related Articles

- **[Pulling Data from REST APIs](/article/pulling-data-from-apis/)**: The extract step in depth, including pagination, rate limiting and authentication.
- **[Scheduling and Automating Data Pipelines](/article/scheduling-and-automating-pipelines/)**: Going beyond a single cron line to retries, GitHub Actions and orchestrators.
- **[ETL vs ELT: Choosing the Right Pipeline Pattern](/article/etl-vs-elt/)**: The trade-off between transforming before or after loading.
