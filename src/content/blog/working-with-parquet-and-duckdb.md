---
title: 'Working with Parquet and DuckDB'
description: 'Use columnar storage and an in-process SQL engine to query millions of rows faster than pandas — without a database server.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-parquet-duckdb.png'
difficulty: 'high'
tags: ['preparation']
---

CSV and SQLite work fine up to a few million rows. Beyond that, query times start climbing and memory usage becomes a problem. Parquet and DuckDB solve both issues — Parquet stores data in a columnar format that compresses well and reads fast, and DuckDB queries it with SQL without loading the entire file into memory. Together they handle datasets that would bring pandas to its knees, without requiring a database server.

## What is Parquet?

Parquet is a columnar file format originally developed for the Hadoop ecosystem. Instead of storing data row by row (like CSV), it stores data column by column. This has two major consequences:

1. **Compression is much better.** Each column contains values of the same type, which compresses more efficiently than mixed-type rows. In the [test below](#performance-comparison), a 482 MB CSV became a 162 MB Parquet file, a third of the size.
2. **Analytical queries are faster.** If you query only three columns from a 50-column dataset, Parquet reads only those three columns off disk. CSV must read the entire file.

Parquet is the standard format for data lakes, Spark jobs, and analytical workloads. If you are storing more than a few million rows, Parquet should be your default. How much space you save depends on the data. In that same test, the repetitive `ticker` column went from 48 MB of text to almost nothing, while the random `volume` column only shrank from 74 MB to 57 MB. If you're paying for storage or transferring files regularly, the format switch pays for itself before you touch the query performance benefits.

## What is DuckDB?

DuckDB is an in-process analytical SQL database. Like SQLite, it runs inside your Python process with no server required. Unlike SQLite, it is built for analytical queries: aggregations, window functions, and joins across large datasets. On the 10 million rows in the test below, averaging the closing price for every ticker took SQLite 3.1 seconds from its own table, and DuckDB 0.04 seconds straight from the Parquet file.

DuckDB can query:
- Parquet files directly (without loading them into memory)
- CSV files
- pandas DataFrames
- JSON files
- Remote files over HTTP or S3

```bash
pip install duckdb pyarrow pandas
```

## The Data

The examples read `data/raw/prices.csv`, and any table of daily prices will do. This makes one from a [public file that Plotly publishes](https://github.com/plotly/datasets/blob/master/all_stocks_5yr.csv), which covers 505 large US companies from February 2013 to February 2018:

```python
from pathlib import Path

import pandas as pd

URL = "https://raw.githubusercontent.com/plotly/datasets/master/all_stocks_5yr.csv"

for folder in ("data/raw", "data/parquet"):   # writing fails if the folder is missing
    Path(folder).mkdir(parents=True, exist_ok=True)

prices = pd.read_csv(URL).rename(columns={"Name": "ticker"})   # a 30 MB download
prices.to_csv("data/raw/prices.csv", index=False)
```

## Writing Parquet Files

### From a pandas DataFrame

```python
import pandas as pd

df = pd.read_csv("data/raw/prices.csv")
df.to_parquet("data/parquet/prices.parquet", index=False)
```

### With explicit schema control (pyarrow)

```python
import pyarrow as pa
import pyarrow.parquet as pq
import pandas as pd

df = pd.read_csv("data/raw/prices.csv")
df["date"] = pd.to_datetime(df["date"])
df["close"] = pd.to_numeric(df["close"])

table = pa.Table.from_pandas(df, preserve_index=False)
pq.write_table(table, "data/parquet/prices.parquet", compression="snappy")
```

`snappy` is the default compression — fast to decompress, moderate compression ratio. `zstd` gives better compression at a small speed cost: 128 MB instead of 162 MB in the test below. The rule of thumb: use snappy when query speed matters most, use zstd when you're archiving or paying per GB of storage. The performance difference is small enough that you can switch later without rewriting your pipeline logic.

### Partitioned Parquet (for large datasets)

Partitioning splits one dataset into folders, one for each value of a column. A query that filters on that column skips whole folders.

```python
import pyarrow as pa
import pyarrow.parquet as pq

df["year"] = df["date"].dt.year   # the partition column has to exist before you write

table = pa.Table.from_pandas(df, preserve_index=False)

pq.write_to_dataset(
    table,
    root_path="data/parquet/prices_by_year",
    partition_cols=["year"],
    min_rows_per_group=100_000,
    basename_template="part-{i}.parquet",
    existing_data_behavior="delete_matching",
)
```

This creates a directory structure like:
```
prices_by_year/
  year=2013/
    part-0.parquet
  ...
  year=2018/
    part-0.parquet
```

The last two settings make the script safe to run again. By default, pyarrow gives every file a random name and leaves the existing files alone, so a second run adds a second copy of the data and every row is counted twice. With `delete_matching`, each run replaces the year folders it writes to. It replaces the whole folder, so write complete years.

`min_rows_per_group` keeps each file in a few large blocks. Without it, the 10 million rows of the [test below](#performance-comparison) came out as 306 tiny blocks per file and took 40% more space.

**Partition by a column with few distinct values.** It's tempting to add `ticker`, since most queries filter on it. This is what happened with those 10 million rows, which cover 2,000 tickers over 20 years:

| Layout | Files | Size | Time to write | One ticker, one year | Average per ticker since 2024 |
|---|---|---|---|---|---|
| One file | 1 | 170 MB | 1.7s | 7 ms | 23 ms |
| A folder per year | 20 | 218 MB | 1.2s | 3 ms | 7 ms |
| A folder per year and ticker | 40,000 | 553 MB | about 1 minute | 2.8s | 3.0s |

The query times are medians of five runs, on the same machine as the test below. Splitting by year helped a little. Splitting by ticker as well made both queries hundreds of times slower, including the one that asks for a single ticker, because DuckDB has to work through 40,000 file names before it can read anything. Parquet files already record the lowest and highest value of each column in every block, so a file sorted by ticker lets DuckDB skip to the right rows without a folder for each one.

## Querying with DuckDB

### Basic queries

```python
import duckdb

# Query a Parquet file directly — no loading into memory
result = duckdb.sql("""
    SELECT ticker, AVG(close) AS avg_close, COUNT(*) AS days
    FROM 'data/parquet/prices.parquet'
    WHERE date >= '2017-01-01'
    GROUP BY ticker
    ORDER BY avg_close DESC
""").df()

print(result)
```

`.df()` returns a pandas DataFrame. `.fetchall()` returns a list of tuples. `.to_arrow_table()` returns a PyArrow table. (`.arrow()` used to do that too, but in DuckDB 2.0 it returns a reader that hands over the result in batches.)

### Querying partitioned datasets

```python
result = duckdb.sql("""
    SELECT ticker, date, close
    FROM read_parquet('data/parquet/prices_by_year/**/*.parquet', hive_partitioning=true)
    WHERE year = 2017 AND ticker = 'AAPL'
""").df()
```

### Querying a pandas DataFrame directly

DuckDB can reference in-memory DataFrames by variable name in SQL queries.

```python
import duckdb
import pandas as pd

df = pd.read_csv("data/raw/prices.csv")

result = duckdb.sql("SELECT ticker, MAX(close) FROM df GROUP BY ticker").df()
```

There is no import step. DuckDB reads the DataFrame where it already sits in memory, instead of loading its own copy first. This is the feature that surprises most pandas users: you can mix in-memory DataFrames and on-disk Parquet files in the same query. Partially processed data in memory, historical data in files — DuckDB treats them as the same thing.

### Window functions

DuckDB has full SQL window function support, which pandas makes awkward.

```python
result = duckdb.sql("""
    SELECT
        ticker,
        date,
        close,
        AVG(close) OVER (
            PARTITION BY ticker
            ORDER BY date
            ROWS BETWEEN 6 PRECEDING AND CURRENT ROW
        ) AS close_7d_avg,
        close - LAG(close, 1) OVER (PARTITION BY ticker ORDER BY date) AS daily_change
    FROM 'data/parquet/prices.parquet'
    ORDER BY ticker, date
""").df()
```

## Performance Comparison

This test uses 10 million rows of made-up daily prices: 2,000 tickers, seven columns. The query keeps dates from 2024 onward and averages the closing price for each ticker.

| Operation | pandas CSV | pandas Parquet | DuckDB Parquet |
|-----------|-----------|----------------|----------------|
| Load file | 0.48s | 0.27s | — (not loaded) |
| Filter + aggregate | 0.16s | 0.15s | 0.06s |
| Peak memory | 1,661 MB | 1,649 MB | 193 MB |

Each number is the median of five runs, each in a fresh process with the files already cached by the operating system. The machine was a cloud VM with 4 vCPUs (Intel Xeon, 2.8 GHz) and 16 GB of memory, running Python 3.13, pandas 3.1.2 and DuckDB 2.0.1 in December 2026.

**Memory is the real gap.** pandas needed about 1.6 GB whichever file it read, because it holds all seven columns at once. DuckDB uses streaming execution: it processes data in chunks and never holds the full dataset. It peaked at 193 MB, and 109 MB of that was Python with the libraries imported. In a small cloud function, or on a laptop with a browser open, that can decide whether the job finishes at all.

**Parquet doesn't shrink pandas by itself.** You also have to ask for fewer columns. With `columns=["ticker", "date", "close"]` added to `pd.read_parquet`, loading took 0.16s and peak memory fell to 932 MB.

**On older pandas, Parquet matters more.** With pandas 2.2.3 on the same machine, the CSV took 3.9s to load and the Parquet file 0.5s. By 3.1.2 the CSV reader had closed most of that gap, so speed alone is a weaker reason to switch.

All of this fits easily in memory. For a harder test, [Stop Forcing Tools Into Jobs They Weren't Built For](/article/tool-job-fit/) runs 22 benchmark queries over 41.5 GB of Parquet on a machine the same size.

### Run It Yourself

Save this as `bench.py` and run `python bench.py make` once to create both files. Then run `python bench.py duckdb`, and the same with `csv`, `parquet` and `parquet-3-columns`. The memory reading needs Linux or macOS, and macOS reports it in bytes, so divide by 1,024 once more there.

```python
# bench.py: run "python bench.py make" once, then one method per process
import resource, sys, time

QUERY = """
    SELECT ticker, AVG(close) AS avg_close, COUNT(*) AS days
    FROM 'prices.parquet'
    WHERE date >= '2024-01-01'
    GROUP BY ticker
"""

def make(tickers=2_000, days=5_000):
    """10M rows of random-walk daily prices, as CSV and Parquet."""
    import numpy as np
    import pandas as pd

    rng = np.random.default_rng(42)
    n = tickers * days
    walk = np.cumsum(rng.normal(0, 0.015, (tickers, days)), axis=1)
    close = np.exp(walk + rng.uniform(2, 6, (tickers, 1))).ravel().round(2)
    dates = pd.bdate_range("2006-01-02", periods=days).strftime("%Y-%m-%d")
    df = pd.DataFrame({
        "ticker": np.repeat([f"T{i:04d}" for i in range(tickers)], days),
        "date": np.tile(np.array(dates), tickers),
        "open": (close * (1 + rng.normal(0, 0.005, n))).round(2),
        "high": (close * 1.01).round(2),
        "low": (close * 0.99).round(2),
        "close": close,
        "volume": rng.integers(10_000, 50_000_000, n),
    })
    df.to_csv("prices.csv", index=False)
    df.to_parquet("prices.parquet", index=False)

LOADERS = {
    "csv": lambda pd: pd.read_csv("prices.csv"),
    "parquet": lambda pd: pd.read_parquet("prices.parquet"),
    "parquet-3-columns": lambda pd: pd.read_parquet(
        "prices.parquet", columns=["ticker", "date", "close"]),
}

def run(method):
    import duckdb
    import pandas as pd  # imported before the clock starts

    start = loaded = time.perf_counter()
    if method == "duckdb":
        result = duckdb.sql(QUERY).df()
    else:
        df = LOADERS[method](pd)
        loaded = time.perf_counter()
        recent = df[df["date"] >= "2024-01-01"]
        result = recent.groupby("ticker")["close"].agg(["mean", "count"])
    done = time.perf_counter()
    peak_mb = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / 1024  # KB on Linux
    print(f"{method}: load {loaded - start:.2f}s, query {done - loaded:.2f}s, "
          f"peak {peak_mb:,.0f} MB, {len(result)} tickers")

if __name__ == "__main__":
    make() if sys.argv[1] == "make" else run(sys.argv[1])
```

## A Practical Pattern: ETL to Parquet

```python
import duckdb
import pandas as pd
from pathlib import Path

RAW_DIR = Path("data/raw")
PARQUET_DIR = Path("data/parquet")
PARQUET_DIR.mkdir(parents=True, exist_ok=True)

def convert_csv_to_parquet(csv_path: Path) -> Path:
    """Convert a CSV file to Parquet using DuckDB (fast, low memory)."""
    out_path = PARQUET_DIR / csv_path.with_suffix(".parquet").name
    duckdb.read_csv(str(csv_path)).write_parquet(str(out_path))
    return out_path

def query_prices(ticker: str, start_date: str) -> pd.DataFrame:
    return duckdb.execute(
        """
        SELECT date, open, high, low, close, volume
        FROM read_parquet(?)
        WHERE ticker = ? AND date >= ?
        ORDER BY date
        """,
        [str(PARQUET_DIR / "prices.parquet"), ticker, start_date],
    ).df()

if __name__ == "__main__":
    for csv_file in RAW_DIR.glob("*.csv"):
        out = convert_csv_to_parquet(csv_file)
        print(f"Converted {csv_file.name} → {out.name}")

    df = query_prices("AAPL", "2017-01-01")
    print(df.head())
```

The `?` marks are filled in from the list, in order. Don't build the query with an f-string instead. A value with a quote in it, such as `O'X`, breaks the query, and a value typed by someone else can change what the query does.

## When to Use What

| Use case | Recommended |
|----------|-------------|
| < 100K rows, simple queries | pandas + CSV |
| 100K–10M rows, frequent re-reads | pandas + Parquet |
| > 1M rows, analytical SQL | DuckDB + Parquet |
| Sharing data with other tools (Spark, BigQuery) | Parquet |
| Transactional writes (INSERT/UPDATE) | SQLite or PostgreSQL |

DuckDB is not a replacement for transactional databases. It is an analytical query engine. For pipelines that mix high-frequency writes with heavy reads, use PostgreSQL for writes and export to Parquet for analysis.

## Next Steps

- **[Organizing Data with SQL](/article/organizing-data-with-sql/)** — Structuring data for queryability before moving to columnar formats.
- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)** — Where Parquet fits in a full pipeline.
- **[DuckDB for Financial Data Analysis](/article/duckdb-for-financial-analysis/)** — A worked example of DuckDB applied to real financial market data.
