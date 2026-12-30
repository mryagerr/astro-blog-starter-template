# Mistakes found on this site

Each entry was in a published article here, or was caught while correcting one. Running the code, redoing the sum or opening the source exposed them, so do that instead of looking for the mistake by eye. Where an entry says *Test:*, that is the quickest way to see it.

Contents: [Any tutorial](#any-tutorial) · [Python and pandas](#python-and-pandas) · [API clients](#api-clients) · [Scheduled jobs](#scheduled-jobs) · [Streaming](#streaming) · [SQL and storage](#sql-and-storage) · [Numbers in prose](#numbers-in-prose) · [Sources and examples](#sources-and-examples) · [Images and layout](#images-and-layout)

Behavior was confirmed with pandas 3.1, DuckDB 2.0, SQLite 3.55 and Prefect 3.9 in December 2026. Check it against the current versions, because these libraries change. DuckDB 2.0, for example, changed what `.arrow()` returns and took `.fetchone()` away from the result of `duckdb.sql()`.

## Any tutorial

- **No data.** The code is right, but it reads `data/raw/prices.csv` and never says where that comes from. *Test:* run it in an empty folder. *Fix:* a public file with a download line, or a few lines that create a small one.
- **A missing folder.** `savefig("charts/x.png")` and `to_parquet("data/out/x.parquet")` fail if the folder isn't there.
- **A column nobody created.** A later block uses `year` or `daily_return` and no earlier block makes it.
- **Benchmarks nobody ran.** Round, dramatic numbers with no machine, data size or script. *Test:* run it. The CSV load that was "12.4 seconds" took 0.48. *Fix:* medians of several fresh runs, plus the hardware, the versions and the script.
- **Output that doesn't belong to the code above it.** Rerun the code and paste what it prints.

## Python and pandas

- `df["x"].fillna(0, inplace=True)` changes nothing in pandas 3. Assign the result back.
- `astype(int)` fails on a column with a gap. `astype(str)` turns ID 1001 into `"1001.0"` if any ID is missing. Use `Int64`, and read IDs as text so that leading zeros survive.
- **Steps in an order that can't work.** The median of a price column is taken two steps before the column is turned into numbers, so one `18 USD` stops the script. A "was missing" flag is computed after the gaps are filled, so it is always 0. *Test:* put a gap and a text value in the same column.
- **A final check that contradicts an earlier step.** Duplicates are removed per user and date, and then an `assert` insists that each user appears once. *Test:* give one user two dates.
- `~df["price"].between(low, high)` is true for a missing price, so gaps get reported as outliers.
- Deprecated calls. They work today and fail in a later version. `run_blocks.py` prints every warning that the article's own code raises.
- Results that are computed and never assigned (`df.dropna()` on a line of its own).
- Nested JSON written with `to_csv` puts a whole Python dict into one cell. Flatten it with `pd.json_normalize` first.
- `json.loads` fails on a blank line, so a JSON Lines reader has to skip them.
- `latin-1` never raises an error, but it turns the curly quotes, dashes and € of old Windows files into invisible characters. Those files are `cp1252`.

## API clients

- **Stopping at a short page.** `if len(batch) < page_size: break` loses data when the server caps the page size. Ours loaded 49 of 247 users and reported success. Read until a page is empty. *Test:* a small local server that returns at most 50 records however many are asked for.
- No `timeout`, so one silent server hangs the job forever.
- `int(response.headers["Retry-After"])` crashes when the header holds a date, which the standard allows.
- Retrying without a limit.

To test a client for a made-up host such as `api.example.com`, write a local server with `http.server` that misbehaves in these ways, and point the article's code at it.

## Scheduled jobs

- **A fixed UTC time for a local event.** 20:00 UTC is 4 PM in New York in summer and 3 PM in winter. *Test:* convert the time for one date in July and one in December.
- `CRON_TZ` works in the cron of Fedora and Red Hat. Debian and Ubuntu ignore it without a message.
- GitHub Actions uses UTC unless the schedule sets `timezone`.
- `CronSchedule` can't be imported from `prefect.schedules`. It is `Cron("…", timezone="…")`.
- A failure email that contains only `str(e)`, which for a missing column is just the column's name. Send the traceback.
- A second run that doubles the rows. *Test:* run every pipeline twice and count.

## Streaming

- **The welcome message read as the login reply.** With a rejected key, the client printed "Subscribed" and waited forever. *Test:* use a wrong key.
- A health check whose clock is never updated, so it can't detect a stall. *Test:* a server that stops sending but stays connected.
- A reconnect counter that never resets, so the client gives up after ten drops spread over months.

## SQL and storage

Always test a query on a handful of rows whose right answer you know, with a refund, a duplicate, an empty field and a boundary date among them.

- `NOT IN ('internal', 'test')` also drops rows where the column is empty, because `NULL NOT IN (…)` is not true.
- Dropping negative amounts as "bad data" turns refunds into revenue.
- A `LEFT JOIN` repeats the left row for every match, so counts and sums of its columns come out too high. By itself it never drops a left row. An `INNER JOIN` drops every row without a match.
- `BETWEEN` includes both ends. Two back-to-back windows then share a day, and a lost customer counted as kept.
- FRED marks a missing month with `"."`. Stored as text, SQLite averages it as zero: 4.0, 5.0 and `"."` give 3.0, not 4.5.
- Partitioning by a column with thousands of values. Year and ticker made 40,000 files, and a query that took 7 ms from one file took 2.8 seconds.
- SQLite and DuckDB don't share all their date functions. If the text says that a query works in both, run it in both.

## Numbers in prose

- **Percentage changes multiply.** +9%, +6% and −4% make +10.9%, not the +14% that was printed. *Test:* multiply 1.09 × 1.06 × 0.96.
- **Counts of listed things.** "Count the steps. Eight." There were nine.
- **The wrong base.** Only 14,099 of the 30,903 people in the 2026 Stack Overflow survey answered the language question. Dividing by everyone more than halves each percentage.
- **Rounding twice.** Subtract the raw values and round once, or the difference won't match the published one.
- **One year sold as a trend.** In the US survey data, data engineers out-earned data scientists in 2025 and 2026, but not in 2024. Look at every year there is.
- **A question that was reworded.** Before you blame opinion for a change, look at a question whose wording stayed the same.
- **A measure that favors the big or the small.** Subtract the users of a tool from the people who want it, and the popular tools look unwanted almost automatically. Show a ratio beside the difference.

## Sources and examples

- **Invented statistics:** "one person in ten is an analyst", "20–40 hours to build a dashboard". If no source turns up, the number goes. Don't replace it with a vaguer invention.
- **A real company with extra details.** The John Deere example said more than its source did. Compare it sentence by sentence.
- **A missing population.** "8% of men are colorblind" applies to men with Northern European ancestry.
- **Stronger words than the source has:** "nobody checked", "it always surfaces".
- **A results table without results.** One page showed survey percentages that no survey had produced: COBOL at 12.4%, against 1.1% in the official file. If the raw data isn't in reach, take the table down.

## Images and layout

- A number that was removed from the text and stayed in the main image. Open every image that belongs to a page you change.
- Overlapping words, text outside its box, or template code in a finished picture.
- An element with both a set width and padding, which runs past the edge of the window at some widths and not at others. *Test:* `view_page.cjs --widths`.
