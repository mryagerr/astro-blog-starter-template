---
title: 'DuckDB for Financial Data Analysis'
description: 'Fast analytical SQL over five years of real stock prices with DuckDB: catching bad data, computing returns and rolling indicators, and building a feature table. No server required.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-duckdb-finance.png'
difficulty: 'high'
tags: ['analysis']
financialDisclaimer: true
---

The [Parquet and DuckDB article](/article/working-with-parquet-and-duckdb/) covers the basics: installing DuckDB, writing Parquet files, running queries. This article goes further. It uses five years of real prices for 505 large US companies and covers the patterns that come up repeatedly in financial analysis: data checks, returns, rolling windows, ranking, joins, and exporting results for a model.

Every result below comes from running the code above it on a public file, so you can check each one. One of them is a warning. A single wrong price in that file makes an electric utility the hottest stock of all 505, and the sections on [data checks](#ohlcv-data-quality-checks) and [ranking](#ranking-and-filtering) show how to catch it before a model learns from it.

## Setting Up a Local Stock Data Store

The data is a [public file that Plotly publishes](https://github.com/plotly/datasets/blob/master/all_stocks_5yr.csv): 619,040 rows of daily prices from February 2013 to February 2018. Convert it to Parquet once and query it many times.

```python
from pathlib import Path
from urllib.request import urlretrieve

import duckdb

URL = "https://raw.githubusercontent.com/plotly/datasets/master/all_stocks_5yr.csv"
RAW = Path("data/raw/all_stocks_5yr.csv")
for folder in ("data/raw", "data/parquet", "data/signals"):
    Path(folder).mkdir(parents=True, exist_ok=True)

if not RAW.exists():   # 30 MB, so download it only once
    urlretrieve(URL, RAW)

duckdb.sql(f"""
    COPY (
        SELECT
            Name                   AS ticker,
            CAST(date AS DATE)     AS date,
            open, high, low, close,
            CAST(volume AS BIGINT) AS volume
        FROM read_csv('{RAW}')
        ORDER BY ticker, date
    )
    TO 'data/parquet/prices.parquet'
    (FORMAT PARQUET, COMPRESSION 'zstd')
""")
```

The 30 MB CSV becomes a 9 MB Parquet file in well under a second. The `ORDER BY` pays off later: in a sorted file, DuckDB can skip the parts that can't contain the ticker you ask for.

Many sources give you one CSV per ticker instead. DuckDB reads a whole folder of them at once:

```sql
SELECT parse_filename(filename, true) AS ticker, *
FROM read_csv('data/per_ticker/*.csv', filename = true)
```

`filename = true` adds the source file path as a `filename` column, and `parse_filename(filename, true)` strips the directory and the `.csv` extension, so `data/per_ticker/AAPL.csv` becomes `AAPL`.

## OHLCV Data Quality Checks

Each row holds a day's open, high, low, close and volume (OHLCV). Raw price data from free sources contains errors that are easy to miss and expensive to ignore. Run these checks immediately after loading, before any calculations.

```python
issues = duckdb.sql("""
    WITH flagged AS (
        SELECT
            *,

            -- The high must be the highest price of the day, and the low the lowest
            CASE WHEN open IS NULL OR high IS NULL OR low IS NULL OR close IS NULL
                                                        THEN 'missing price'
                 WHEN high < GREATEST(open, low, close) THEN 'high is not the highest'
                 WHEN low  > LEAST(open, high, close)   THEN 'low is not the lowest'
            END AS price_error,

            CASE WHEN close <= 0  THEN 'non-positive close'
                 WHEN volume <= 0 THEN 'no shares traded'
            END AS range_error,

            -- Rare enough that every case deserves a look
            CASE WHEN ABS(
                close / NULLIF(LAG(close, 1) OVER (PARTITION BY ticker ORDER BY date), 0) - 1
            ) > 0.50 THEN 'moved more than 50% in a day'
            END AS gap_warning

        FROM 'data/parquet/prices.parquet'
    )
    SELECT *
    FROM flagged
    WHERE price_error IS NOT NULL
       OR range_error IS NOT NULL
       OR gap_warning IS NOT NULL
    ORDER BY ticker, date
""").df()

print(f"{len(issues)} suspicious rows")
for column in ("price_error", "range_error", "gap_warning"):
    print(issues[column].value_counts().to_string())
```

The flags are computed in a CTE and filtered in the outer query because SQL evaluates `WHERE` before window functions: putting `gap_warning` (which uses `LAG`) directly in the `WHERE` clause fails with `WHERE clause cannot contain window functions`.

On this file it finds 30 rows out of 619,040:

| Flag | Rows |
|---|---|
| A high that isn't the highest price, or a low that isn't the lowest | 12 |
| Missing open, high or low | 11 |
| No shares traded | 4 (all of them also missing prices) |
| Moved more than 50% in a day | 7 |

Check both ends of the range. In 11 of those 12 impossible rows the high looks fine, and only the low gives the error away.

### What the Large Gaps Turned Out to Be

Seven one-day moves of more than 50% look alike in a query. They have four different causes, and each needs a different response:

| Stock | Date | Change | Cause | Response |
|---|---|---|---|---|
| Vertex | Apr&nbsp;19, 2013 | +61.9% | [Good results from a drug trial](https://www.fool.com/investing/general/2013/04/19/vertex-shares-soar-on-renewed-hope-for-cystic-fibr.aspx) | Keep it: it happened |
| AMD | Apr&nbsp;22, 2016 | +52.3% | [A licensing deal in China](https://www.bit-tech.net/news/tech/cpus/amd-shares-spike/1) | Keep it: it happened |
| NiSource | Jul&nbsp;2, 2015 | −62.6% | [Its pipeline business became a separate company](https://www.sec.gov/Archives/edgar/data/0001629995/000119312515243669/d42242dex991.htm) | Adjust: holders also received shares in it |
| eBay | Jul&nbsp;20, 2015 | −56.9% | [PayPal became a separate company](https://newsroom.paypal-corp.com/2015-07-20-PayPal-Celebrates-Listing-on-Nasdaq-and-Completes-Separation-from-eBay-Inc) | Adjust: holders also received shares in it |
| Discovery, two share classes | Aug&nbsp;7, 2014 | −50.6% and −51.0% | [A 2-for-1 split](https://www.nasdaqtrader.com/TraderNews.aspx?id=ETA2014-62) the file didn't adjust for | Adjust the earlier prices |
| Alliant Energy | May&nbsp;20, 2016 | +101.0% | A wrong price the day before | Correct or drop that row |

Alliant's row for May 19, 2016 shows a low of $35.09 and a close of $17.87, which is impossible. The company was [splitting its stock 2-for-1 that week](https://www.sec.gov/Archives/edgar/data/0000352541/000035254116000165/lnt630201610-q.htm), and the close looks like it was halved one time too many. Doubled, it is $35.74, right inside that day's range. The next day's +101% is only the price going back to normal.

![Line chart of Alliant Energy's closing price in spring 2016. It stays between $34 and $40 except on May 19, when it drops to $17.87 for a single day and then returns.](/charts/alliant-energy-bad-price.png)

The June 17 label belongs to [the ranking example](#ranking-and-filtering) further down, where this one point does its damage.

### Finding Days That Aren't There

A query over rows can't flag a row that doesn't exist. To find missing days, compare each ticker with the calendar of every date in the file:

```python
missing = duckdb.sql("""
    WITH calendar AS (
        SELECT DISTINCT date FROM 'data/parquet/prices.parquet'
    ),
    span AS (
        SELECT ticker, MIN(date) AS first_day, MAX(date) AS last_day, COUNT(*) AS days
        FROM 'data/parquet/prices.parquet'
        GROUP BY ticker
    )
    SELECT ticker, COUNT(*) - ANY_VALUE(days) AS missing_days
    FROM span
    JOIN calendar ON calendar.date BETWEEN first_day AND last_day
    GROUP BY ticker
    HAVING missing_days > 0
    ORDER BY missing_days DESC, ticker
""").df()
```

```
ticker  missing_days
   DHR            16
     O            16
    ES            10
   ICE             5
   BMY             2
  ORCL             2
```

Danaher (`DHR`), Eversource (`ES`) and Realty Income (`O`) have no rows between March 6 and March 23, 2015. Any "daily" return computed for March 23 covers more than two weeks.

### A Note on Survivorship Bias

The tickers in your dataset are usually the ones that *still exist*. Companies that went bankrupt, were acquired, or were delisted during your study window are absent, but they were live trading candidates at the time. Training a model only on survivors inflates apparent returns because the worst outcomes are excluded by construction.

This file has the problem too. [Its description](https://baselight.app/u/kaggle/dataset/camnugent_sandp500) says it covers the companies that were in the S&P 500 when it was made, which was February 2018. Dell was in the index when the data starts and [dropped out in October 2013, when it was taken private](https://www.fool.com/investing/general/2013/10/21/transocean-marsh-mclennan-to-replace-dell-in-sp-in.aspx). It isn't in the file.

There is no simple fix from free data sources. Being aware of the bias is the first step: when your backtest shows strong performance, ask whether the result would hold for the full population of tradeable stocks at the time, not just the ones that survived.

## Computing Returns

Daily and cumulative returns are the foundation of almost every financial calculation.

```python
returns = duckdb.sql("""
    SELECT
        ticker,
        date,
        close,

        -- Daily return
        close / LAG(close, 1) OVER w - 1 AS daily_return,

        -- Cumulative return from the first available date
        close / FIRST_VALUE(close) OVER w - 1 AS cum_return,

        -- Log return (for statistics)
        LN(close / LAG(close, 1) OVER w) AS log_return

    FROM 'data/parquet/prices.parquet'
    WINDOW w AS (PARTITION BY ticker ORDER BY date)
    ORDER BY ticker, date
""").df()
```

Using a named `WINDOW` clause avoids repeating the partition/order definition across every column.

The last `cum_return` of each ticker is its return over the whole period. For these four, before dividends:

```
ticker       date   close  cum_return
  AAPL 2018-02-07  159.54      1.3512
  AMZN 2018-02-07 1416.78      4.4086
 GOOGL 2018-02-07 1055.41      1.6850
  MSFT 2018-02-07   89.61      2.2526
```

Amazon's 4.4086 means a gain of 441%: every dollar became $5.41.

## Rolling Indicators

### Simple and Exponential Moving Averages

DuckDB's window functions handle rolling aggregations directly. Two details matter if these columns feed a model:

- **Warm-up rows.** A `ROWS BETWEEN 19 PRECEDING` window on the 3rd row of a ticker averages 3 values, not 20. Those partial-window values look like real indicators but aren't. The query below emits `NULL` until the window is full, so a later `dropna()` removes them instead of letting them leak into features.
- **Volatility is measured on returns, not prices.** The standard deviation of *close prices* scales with the price level and trend (a $400 stock looks "more volatile" than a $40 one). The standard deviation of *daily returns* is the conventional volatility measure. Multiplying by `SQRT(252)` annualizes it, because a year has about 252 trading days. (This file has 1,259 in five years.)

```python
indicators = duckdb.sql("""
    WITH r AS (
        SELECT
            ticker,
            date,
            close,
            close / LAG(close, 1) OVER (PARTITION BY ticker ORDER BY date) - 1 AS daily_return
        FROM 'data/parquet/prices.parquet'
    )
    SELECT
        ticker,
        date,
        close,

        -- 20-day simple moving average (NULL until 20 rows are available)
        CASE WHEN COUNT(close) OVER w20 = 20 THEN AVG(close) OVER w20 END AS sma_20,

        -- 50-day SMA
        CASE WHEN COUNT(close) OVER w50 = 50 THEN AVG(close) OVER w50 END AS sma_50,

        -- 20-day volatility: sample std dev of daily returns, annualized
        CASE WHEN COUNT(daily_return) OVER w20 = 20
             THEN STDDEV_SAMP(daily_return) OVER w20 * SQRT(252) END AS vol_20_ann

    FROM r
    WINDOW
        w20 AS (PARTITION BY ticker ORDER BY date ROWS BETWEEN 19 PRECEDING AND CURRENT ROW),
        w50 AS (PARTITION BY ticker ORDER BY date ROWS BETWEEN 49 PRECEDING AND CURRENT ROW)
    ORDER BY ticker, date
""").df()
```

All 505 tickers take about a quarter of a second on a four-core machine. These are Apple's first rows where every column is filled in:

```
ticker       date   close  sma_20  sma_50  vol_20_ann
  AAPL 2013-04-22 56.9528 61.0301 62.7474      0.2954
  AAPL 2013-04-23 58.0185 60.6197 62.5507      0.3073
  AAPL 2013-04-24 57.9231 60.2220 62.3379      0.3078
  AAPL 2013-04-25 58.3399 59.9099 62.1678      0.3070
  AAPL 2013-04-26 59.6007 59.7281 62.0256      0.3147
```

An exponential moving average is recursive: each value depends on the previous EMA, not on a fixed window of raw rows. Plain window functions can't express that recursion, and a recursive CTE works but is slow and hard to read. The pragmatic approach is to compute EMAs in pandas on the DuckDB result:

```python
indicators["ema_20"] = (
    indicators.groupby("ticker")["close"]
    .transform(lambda s: s.ewm(span=20, adjust=False).mean())
)
```

`span=20` sets the smoothing factor to 2 / (20 + 1), the usual definition for a "20-day EMA". `adjust=False` uses the recursive form that charting platforms use. Some of them start from a simple average rather than the first price, so the first values can differ. Treat the first 20 or so as warm-up, just like the SMA rows.

### Relative Strength Index (RSI)

RSI compares a stock's average gain with its average loss over the last 14 days, on a scale from 0 to 100. Both averages map cleanly onto window functions.

The version below uses a **simple** 14-period average of gains and losses. That is Cutler's RSI, an SMA variant. Wilder's original RSI (the one most charting platforms show) uses a recursive, exponentially smoothed average, so values from this query will differ somewhat from your broker's chart, especially right after large moves. Cutler's variant is easier to express in SQL and doesn't depend on where the series starts.

```python
rsi = duckdb.sql("""
    WITH daily AS (
        SELECT
            ticker,
            date,
            close,
            close - LAG(close, 1) OVER (PARTITION BY ticker ORDER BY date) AS chg
        FROM 'data/parquet/prices.parquet'
    ),
    averages AS (
        SELECT
            ticker,
            date,
            close,
            COUNT(*)                   OVER w14 AS n,
            AVG(GREATEST(chg, 0))      OVER w14 AS avg_gain,
            AVG(ABS(LEAST(chg, 0)))    OVER w14 AS avg_loss
        FROM daily
        WHERE chg IS NOT NULL
        WINDOW w14 AS (PARTITION BY ticker ORDER BY date ROWS BETWEEN 13 PRECEDING AND CURRENT ROW)
    )
    SELECT
        ticker,
        date,
        close,
        CASE
            WHEN n < 14       THEN NULL   -- warm-up: fewer than 14 price changes
            WHEN avg_loss = 0 THEN 100    -- no down moves in the window
            ELSE 100 - 100 / (1 + avg_gain / avg_loss)
        END AS rsi_14
    FROM averages
    ORDER BY ticker, date
""").df()
```

The `avg_loss = 0` branch matters. The usual guard against dividing by zero, `NULLIF(avg_loss, 0)`, returns `NULL` for a window with no down days. A strong uptrend, exactly when RSI should read 100, then silently shows up as a missing value. It is rare but real: 37 rows in this file have it. Marathon Petroleum had four in a row in February 2015:

```
ticker       date  close  rsi_14
   MPC 2015-02-04  48.10   96.12
   MPC 2015-02-05  48.65  100.00
   MPC 2015-02-06  49.44  100.00
   MPC 2015-02-09  50.08  100.00
   MPC 2015-02-10  51.09  100.00
   MPC 2015-02-11  50.46   93.53
```

## Querying Multiple Tickers at Once

Pass the list as a parameter instead of pasting it into the SQL text. Nothing needs quoting, and it works the same for five tickers or five hundred.

```python
WATCHLIST = ["AAPL", "MSFT", "NVDA", "GOOGL", "AMZN"]

result = duckdb.execute("""
    SELECT *
    FROM 'data/parquet/prices.parquet'
    WHERE ticker = ANY(?)
      AND date >= ?
    ORDER BY ticker, date
""", [WATCHLIST, "2018-01-01"]).df()
```

This is where the sorted file helps. Parquet stores rows in groups and notes the lowest and highest value in each, so DuckDB can rule out whole groups without reading them. A query for two tickers reads 2 of this file's 6 groups. With the same rows in random order, it has to read all 6.

## Ranking and Filtering

Find the top performers by return over a rolling window, a common screening task.

```python
momentum = duckdb.sql("""
    WITH r AS (
        SELECT
            ticker,
            date,
            close / LAG(close, 20) OVER (PARTITION BY ticker ORDER BY date) - 1 AS ret_20d
        FROM 'data/parquet/prices.parquet'
    )
    SELECT
        date,
        ticker,
        ret_20d,
        RANK() OVER (PARTITION BY date ORDER BY ret_20d DESC) AS rank_desc
    FROM r
    WHERE ret_20d IS NOT NULL
    QUALIFY rank_desc <= 5
    ORDER BY date DESC, rank_desc
""").df()
```

This returns the five tickers with the highest 20-day return for each trading day: a momentum screen. `QUALIFY` does for window functions what `HAVING` does for `GROUP BY`. It filters after they are computed. Not every database has it, but DuckDB does. The last day in the file:

```
      date ticker  ret_20d  rank_desc
2018-02-07   NFLX   0.2640          1
2018-02-07    DPS   0.2353          2
2018-02-07     XL   0.2277          3
2018-02-07   TRIP   0.1868          4
2018-02-07    HCA   0.1442          5
```

Now ask the same table for June 17, 2016:

```
      date ticker  ret_20d  rank_desc
2016-06-17    LNT   1.1774          1
2016-06-17    AMD   0.3952          2
2016-06-17   KORS   0.2278          3
2016-06-17    WDC   0.2142          4
2016-06-17     MU   0.2115          5
```

`LNT` is Alliant Energy, an electric utility, apparently up 118% in 20 trading days, three times as much as the runner-up, AMD. Its real gain was about 9%, to $38.91. It tops the list because the row from 20 trading days earlier is the bad one, $17.87. A backtest that buys the top of this list would have bought it, because of one wrong number in 619,040 rows. That is why the data checks come first.

## Joining Prices with External Signals

Suppose another process writes a CSV of daily sentiment scores per ticker. DuckDB can join it to the prices directly, without loading either one first. Two things go wrong with a naive `LEFT JOIN` here:

- **Fan-out.** If the sentiment file has more than one row for the same ticker and date (a re-run, or two scrapes on the same day), each price row matches every duplicate, and the result has more rows than the price table. Aggregate the signal to one row per ticker-date *before* joining.
- **Timing.** A sentiment score labeled with today's date may be computed from posts written after the close. Using it as a feature for today's price is look-ahead. The safe default is to lag it one period, so day *t*'s features use the signal from day *t − 1*.

This makes a placeholder file to practice on. The scores are random numbers, not real sentiment, and two rows are repeated on purpose:

```python
import numpy as np
import pandas as pd

signals = duckdb.sql("""
    SELECT ticker, date FROM 'data/parquet/prices.parquet'
    WHERE ticker IN ('AAPL', 'MSFT')
    ORDER BY ticker, date
""").df()
rng = np.random.default_rng(0)
signals["reddit_sentiment"] = rng.uniform(-1, 1, len(signals)).round(3)
signals["headline_sentiment"] = rng.uniform(-1, 1, len(signals)).round(3)
signals = pd.concat([signals, signals.head(2)])   # what a re-run would leave behind
signals.to_csv("data/signals/sentiment.csv", index=False)
```

```python
joined = duckdb.sql("""
    WITH sentiment AS (
        -- one row per ticker-date, no matter how many raw rows exist
        SELECT
            ticker,
            CAST(date AS DATE)      AS date,
            AVG(reddit_sentiment)   AS reddit_sentiment,
            AVG(headline_sentiment) AS headline_sentiment
        FROM read_csv('data/signals/sentiment.csv')
        GROUP BY 1, 2
    )
    SELECT
        p.ticker,
        p.date,
        p.close,
        p.close / LAG(p.close, 1) OVER w - 1 AS ret_1d,
        -- previous day's signals: known before today's session
        LAG(s.reddit_sentiment, 1)   OVER w AS reddit_sentiment_lag1,
        LAG(s.headline_sentiment, 1) OVER w AS headline_sentiment_lag1
    FROM 'data/parquet/prices.parquet' p
    LEFT JOIN sentiment s
        ON p.ticker = s.ticker AND p.date = s.date
    WHERE p.ticker IN ('AAPL', 'MSFT')
    WINDOW w AS (PARTITION BY p.ticker ORDER BY p.date)
    ORDER BY p.ticker, p.date
""").df()
```

Two tickers over 1,259 days are 2,518 rows, and that is what this returns. The naive join, without the `GROUP BY`, returns 2,520.

## Persisting Results

For results you use repeatedly, write them back to Parquet. DuckDB can read a pandas DataFrame by its variable name, so the indicators from earlier, including the EMA that pandas added, take one statement:

```python
duckdb.sql("""
    COPY (SELECT * FROM indicators ORDER BY ticker, date)
    TO 'data/parquet/prices_with_indicators.parquet'
    (FORMAT PARQUET, COMPRESSION 'zstd')
""")
```

Subsequent queries read the pre-computed indicators instead of recomputing them on every run.

## Exporting for Machine Learning

The final feature matrix for model training is usually a flat DataFrame. DuckDB can produce it in one query.

```python
features = duckdb.sql("""
    WITH sentiment AS (
        SELECT
            ticker,
            CAST(date AS DATE)      AS date,
            AVG(reddit_sentiment)   AS reddit_sentiment,
            AVG(headline_sentiment) AS headline_sentiment
        FROM read_csv('data/signals/sentiment.csv')
        GROUP BY 1, 2
    )
    SELECT
        p.ticker,
        p.date,
        -- Price features
        p.close,
        p.close / LAG(p.close, 1) OVER w - 1 AS ret_1d,
        p.close / LAG(p.close, 5) OVER w - 1 AS ret_5d,
        CASE WHEN COUNT(p.close) OVER w20 = 20
             THEN AVG(p.close) OVER w20 / p.close - 1 END AS dist_sma20,

        -- Sentiment features, lagged one day to avoid look-ahead
        LAG(s.reddit_sentiment, 1)   OVER w AS reddit_sentiment_lag1,
        LAG(s.headline_sentiment, 1) OVER w AS headline_sentiment_lag1,

        -- Target: 1 if tomorrow's close is higher, 0 otherwise (flat days count as 0).
        -- NULL on each ticker's last row, where there is no next close.
        CASE
            WHEN LEAD(p.close, 1) OVER w IS NULL THEN NULL
            WHEN LEAD(p.close, 1) OVER w > p.close THEN 1
            ELSE 0
        END AS target

    FROM 'data/parquet/prices.parquet' p
    LEFT JOIN sentiment s
        ON p.ticker = s.ticker AND p.date = s.date
    WHERE p.ticker IN ('AAPL', 'MSFT')
    WINDOW
        w   AS (PARTITION BY p.ticker ORDER BY p.date),
        w20 AS (PARTITION BY p.ticker ORDER BY p.date ROWS BETWEEN 19 PRECEDING AND CURRENT ROW)
    ORDER BY p.ticker, p.date
""").df()

# Drop warm-up rows (partial windows), the first lagged rows, and each ticker's
# last row (no next-day target)
features = features.dropna()
```

Every column is qualified with `p.` or `s.` because both sides of the join have `ticker` and `date` columns. Unqualified names fail with `Ambiguous reference to column name "ticker"`.

The target is mapped to 0/1 explicitly. A `SIGN()` of the forward return yields −1, 0 or 1, and the 0 (an unchanged close) quietly creates a third class that a binary classifier isn't expecting. Here, flat days count as "not up". If ties are common in your data (illiquid tickers, intraday bars), consider dropping them instead.

`dropna()` keeps 2,478 of the 2,518 rows. For each ticker it removes the first 19 rows (partial 20-day window, which also covers the 1-day and 5-day lags) and the last row (no next-day target).

This pattern (build the full feature matrix in SQL, hand off a clean DataFrame to scikit-learn) keeps the transformation logic in one place and makes it reproducible.

## Performance Tips

- **Filter early.** Put date and ticker filters in the query, not after `.df()`, so DuckDB never loads the rows you don't need.
- **Sort by what you filter on.** To see whether it helps, put `EXPLAIN ANALYZE` in front of a query and look for `Row Groups Scanned`.
- **Use persistent connections for repeated queries.** `duckdb.connect("analytics.duckdb")` creates a persistent database file. Register Parquet views once, query them many times:

  ```python
  con = duckdb.connect("analytics.duckdb")
  con.execute("CREATE OR REPLACE VIEW prices AS SELECT * FROM read_parquet('data/parquet/prices.parquet')")
  con.sql("SELECT ticker, MAX(date) AS last_day FROM prices GROUP BY ticker ORDER BY ticker LIMIT 5").show()
  ```

  The view stores only the query, not the data, so it always reflects the current Parquet file.
- **Parallelism is automatic.** DuckDB uses all available CPU cores by default. No configuration needed.

## Next Steps

- **[Working with Parquet and DuckDB](/article/working-with-parquet-and-duckdb/)** — Setup, file writes, and basic queries.
- **[Visualizing Data with Python](/article/visualizing-data-with-python/)** — Charts of the same price file.
- **[Can Reddit Predict Stock Moves?](/article/stock-trader-project-writeup/#better-signals-cheapest-first)** — Which signals to add to the feature matrix built above, and how to test them without fooling yourself.
- **[Building Your First Data Pipeline](/article/building-your-first-data-pipeline/)** — Wrapping these queries in a reproducible pipeline.
