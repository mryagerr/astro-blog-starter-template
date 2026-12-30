---
title: 'Python & Pandas for Data Wrangling'
description: 'Load messy data into a DataFrame and use pandas to clean, reshape, and prepare it for analysis or storage.'
pubDate: 'Mar 24 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-pandas.png'
difficulty: 'low'
tags: ['preparation']
---

Data wrangling is the work of transforming raw data into a clean, consistent shape. Raw data from APIs, exports, and file dumps almost always needs cleaning before it's useful — missing values, wrong types, inconsistent formatting, duplicate rows. Pandas is the standard Python tool for this work.

## Loading Data into a DataFrame

A DataFrame is a table — rows and columns, like a spreadsheet or database table — held in memory.

```python
import pandas as pd

# From a CSV file
df = pd.read_csv("data/raw/users.csv")

# From a JSON file
df = pd.read_json("data/raw/events.json")

# From a list of dicts (e.g. API response)
records = [
    {"id": 1, "name": "Alice", "score": 92},
    {"id": 2, "name": "Bob",   "score": None},
]
df = pd.DataFrame(records)
```

## Understanding Your Data

Before cleaning, look at what you have:

```python
df.shape          # (rows, columns)
df.dtypes         # column data types
df.head(10)       # first 10 rows
df.tail(5)        # last 5 rows
df.info()         # summary: types, non-null counts
df.describe()     # stats for numeric columns
df.isnull().sum() # count of missing values per column
df.duplicated().sum()  # count of duplicate rows
```

## Selecting and Filtering

```python
# Select a single column (returns a Series)
df["name"]

# Select multiple columns (returns a DataFrame)
df[["name", "email", "score"]]

# Filter rows by condition
df[df["score"] > 80]
df[df["city"] == "Chicago"]

# Multiple conditions (use & and | with parentheses)
df[(df["score"] > 70) & (df["active"] == True)]
df[(df["city"] == "Austin") | (df["city"] == "Dallas")]

# Filter with .query() — often more readable
df.query("score > 70 and active == True")
```

## Handling Missing Values

The most important thing to know about missing values is that there's no universal right answer — the correct strategy depends on why the data is missing. Dropping nulls is the easiest choice and often the wrong one. If 30% of your rows have a null in one column, dropping them doesn't clean your data; it removes 30% of your signal.

These are alternatives, not steps to run in order. Pick the one that suits each column:

```python
# Drop rows where any column is null
df = df.dropna()

# Drop rows where a specific column is null
df = df.dropna(subset=["email"])

# Fill nulls with a fixed value
df["score"] = df["score"].fillna(0)
df["city"] = df["city"].fillna("Unknown")

# Fill nulls with the column mean
df["score"] = df["score"].fillna(df["score"].mean())

# Forward-fill (useful for time series)
df["value"] = df["value"].ffill()
```

Notice the assignment on every line. Pandas methods return a new object and leave the original alone, so `df["score"].fillna(0)` on its own line does nothing to `df`. It raises no error either, which makes this one of the easiest pandas mistakes to miss.

Always think before dropping rows. If 40% of your data has a null email, dropping those rows may destroy your dataset. Consider whether the null means "no email" (fill with empty string) or "bad data" (investigate).

## Fixing Data Types

Pandas sometimes infers the wrong type, especially from CSV files:

```python
# Inspect types
print(df.dtypes)

# Convert a column to a specific type
df["age"] = df["age"].astype("Int64")     # whole numbers, missing values allowed
df["score"] = df["score"].astype(float)
df["user_id"] = df["user_id"].astype(str)

# Parse dates (very common)
df["created_at"] = pd.to_datetime(df["created_at"])

# Handle date parsing errors gracefully
df["created_at"] = pd.to_datetime(df["created_at"], errors="coerce")
# invalid dates become NaT (Not a Time) instead of raising an exception
```

Two traps when a numeric column has gaps:

- **Use `"Int64"`, with a capital I, for whole numbers.** Plain `int` can't represent a missing value, so `astype(int)` stops with an error on the first gap.
- **Read IDs as text from the start.** Pandas loads a number column with gaps as decimals, so `astype(str)` turns the ID `1001` into `"1001.0"`, and it no longer matches the same ID anywhere else. `pd.read_csv(path, dtype={"user_id": str})` avoids the problem.

## Renaming and Reordering Columns

```python
# Rename specific columns
df = df.rename(columns={
    "user_id": "id",
    "full_name": "name",
    "signup_date": "created_at",
})

# Rename all columns to lowercase with underscores
df.columns = df.columns.str.lower().str.replace(" ", "_")

# Select and reorder columns
df = df[["id", "name", "email", "created_at", "score"]]
```

## Cleaning String Data

String operations in pandas use the `.str` accessor:

```python
# Remove leading/trailing whitespace
df["name"] = df["name"].str.strip()

# Normalize case
df["email"] = df["email"].str.lower()
df["city"]  = df["city"].str.title()

# Extract part of a string
df["domain"] = df["email"].str.split("@").str[1]

# Replace values
df["status"] = df["status"].str.replace("cancelled", "canceled")

# Check for pattern
df["is_gmail"] = df["email"].str.endswith("@gmail.com")
```

## Deduplication

```python
# Drop exact duplicate rows
df = df.drop_duplicates()

# Drop duplicates based on specific columns (keep first occurrence)
df = df.drop_duplicates(subset=["email"], keep="first")

# Drop duplicates, keep the most recent (sort first)
df = df.sort_values("created_at", ascending=False)
df = df.drop_duplicates(subset=["email"], keep="first")
```

## Adding and Transforming Columns

```python
# Add a new column
df["full_name"] = df["first_name"] + " " + df["last_name"]

# Apply a function to each row
df["score_grade"] = df["score"].apply(lambda x: "pass" if x >= 60 else "fail")

# Apply a function row-wise (multiple columns)
def categorize(row):
    if row["score"] >= 90:
        return "A"
    elif row["score"] >= 80:
        return "B"
    else:
        return "C"

df["grade"] = df.apply(categorize, axis=1)
```

`.apply()` with a Python function is one of the slowest things you can do in pandas. It calls your function once per value or per row, bypassing the vectorized code that makes pandas fast. Before reaching for it, check whether there's a vectorized alternative: `.str` methods, arithmetic on the whole column, `np.where()` for two outcomes, or `np.select()` for more.

```python
import numpy as np

# The same two columns, computed all at once
df["score_grade"] = np.where(df["score"] >= 60, "pass", "fail")
df["grade"] = np.select(
    [df["score"] >= 90, df["score"] >= 80],
    ["A", "B"],
    default="C",
)
```

On a million rows, the gap depends on which kind of `.apply()` you use:

| | With `.apply()` | Vectorized | Difference |
|---|---|---|---|
| `score_grade`, one column at a time | 0.13s | 0.006s | about 20x |
| `grade`, row by row (`axis=1`) | 4.3s | 0.008s | about 500x |

Those are times from pandas 3.1.2 on a cloud machine with 4 vCPUs. The row-by-row version is the one to avoid, because pandas builds a whole new object for every row.

```python
# Map values to new values
status_map = {"active": 1, "inactive": 0, "pending": 0}
df["is_active"] = df["status"].map(status_map)
```

## Grouping and Aggregating

```python
# Count by group
df.groupby("city")["id"].count()

# Multiple aggregations
df.groupby("city").agg(
    user_count=("id", "count"),
    avg_score=("score", "mean"),
    total_score=("score", "sum"),
)

# Reset index so the result is a clean DataFrame
summary = df.groupby("status")["amount"].sum().reset_index()
summary.columns = ["status", "total_amount"]
```

## Merging DataFrames

The pandas equivalent of a SQL JOIN — with one trap that catches almost everyone at least once: if both DataFrames have duplicate keys, `pd.merge()` produces a cartesian product of every matching pair. Three rows with `user_id=1` on the left and four rows with `user_id=1` on the right gives you twelve rows in the output — silently, with no warning. Check `len(df)` before and after a merge, or have pandas check for you with `validate`.

```python
users = pd.read_csv("users.csv")
orders = pd.read_csv("orders.csv")

# Inner join (only matching rows)
merged = pd.merge(orders, users, on="user_id", how="inner")

# Left join (all orders, with user info where available)
merged = pd.merge(orders, users, on="user_id", how="left")

# Stop with a MergeError if any user_id appears twice in users
merged = pd.merge(orders, users, on="user_id", how="left", validate="many_to_one")

# Join on columns with different names
merged = pd.merge(
    orders, users,
    left_on="customer_id",
    right_on="id",
    how="left"
)
```

## Saving Clean Data

```python
# Save to CSV
df.to_csv("data/clean/users.csv", index=False)

# Save to JSON
df.to_json("data/clean/users.json", orient="records", indent=2)

# Save to SQLite
import sqlite3
conn = sqlite3.connect("data/journal.db")
df.to_sql("users", conn, if_exists="replace", index=False)
conn.close()

# Save to Parquet (efficient for large files)
df.to_parquet("data/clean/users.parquet")
```

## A Minimal Cleaning Pipeline

```python
import pandas as pd

def clean_users(raw_path, clean_path):
    df = pd.read_csv(raw_path)

    # Normalize column names
    df.columns = df.columns.str.lower().str.replace(" ", "_")

    # Drop rows without a valid email
    df = df.dropna(subset=["email"])

    # Normalize strings
    df["email"] = df["email"].str.strip().str.lower()
    df["name"]  = df["name"].str.strip().str.title()

    # Parse dates
    df["created_at"] = pd.to_datetime(df["created_at"], errors="coerce")

    # Deduplicate
    df = df.drop_duplicates(subset=["email"], keep="first")

    # Save
    df.to_csv(clean_path, index=False)
    print(f"Cleaned {len(df)} records → {clean_path}")

clean_users("data/raw/users.csv", "data/clean/users.csv")
```

## Memory Usage and When to Switch Tools

Pandas holds the entire DataFrame in memory. For typical data work — files under a few hundred megabytes — this is fine. At larger sizes, it becomes the bottleneck.

### Checking Memory Usage

```python
# Total memory used by the DataFrame
print(df.memory_usage(deep=True).sum() / 1_024**2, "MB")

# Per-column breakdown
print(df.memory_usage(deep=True).sort_values(ascending=False))
```

`deep=True` counts the text itself, not just the pointers to it. That matters on pandas 2, which keeps text in `object` columns: a test column of a million short strings measured 49 MB with `deep=True` and 8 MB without. Pandas 3 stores text in a more compact `str` type and reports its full size either way, 9.5 MB for the same column.

### Reducing Memory with Downcasting

Many DataFrames use more memory than necessary because pandas defaults to 64-bit types:

```python
# Downcast integers (int64 → smallest int that fits the values)
df["age"]    = pd.to_numeric(df["age"],    downcast="integer")
df["count"]  = pd.to_numeric(df["count"],  downcast="integer")

# Downcast floats (float64 → float32 where precision is not critical)
df["price"]  = pd.to_numeric(df["price"],  downcast="float")

# Convert low-cardinality string columns to categoricals
# Useful when a column has few unique values (status, city, category)
df["status"] = df["status"].astype("category")
```

Categorical encoding is especially effective on columns like `ticker`. It stores each distinct value once, plus a small number per row that points to it. With 10 tickers across a million rows, the 9.5 MB column above shrank to about 1 MB.

### When Pandas Is the Wrong Tool

| Situation | Better tool |
|-----------|------------|
| File is too large to fit in RAM | DuckDB (query in chunks) or Polars (lazy evaluation) |
| Need fast column operations on 10M+ rows | Polars (`pip install polars`) |
| Need distributed processing across machines | Dask or Spark |
| All you need is SQL aggregations on a file | `duckdb.sql("SELECT ... FROM 'file.parquet'")` — skip pandas entirely |

A rough rule: if `df.memory_usage(deep=True).sum()` exceeds half your available RAM, or if your transformations take more than a minute on a modern laptop, evaluate DuckDB or Polars first. Neither is a drop-in replacement. DuckDB runs SQL, including directly on a DataFrame you already have. Polars has its own syntax (`group_by`, `join` and `fill_null` instead of `groupby`, `merge` and `fillna`) and no `loc`. The payoff can be worth the rewrite: in [a test on a 10-million-row Parquet file](/article/working-with-parquet-and-duckdb/#performance-comparison), DuckDB answered in 0.06s with 193 MB of memory. pandas took 0.42s and 1.6 GB to load the file and run the same query.

## Next Steps

- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)** — Combine collection, cleaning, and storage into an automated workflow.
- **[Organizing Data with SQL](/article/organizing-data-with-sql/)** — Query your clean data with SQL.
- **[Data Cleaning and Validation](/article/data-cleaning-and-validation/)** — Systematic techniques for handling missing values, duplicates, and type mismatches.
- **[Visualizing Data with Python](/article/visualizing-data-with-python/)** — Plotting the cleaned result with matplotlib, seaborn or plotly.
