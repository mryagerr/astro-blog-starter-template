---
title: 'Can Reddit Predict Stock Moves? What a 2020 Thesis Found, and How to Test It Properly'
description: 'Adding Reddit comments to a stock prediction model raised accuracy by one point, a gap too small to tell apart from luck. What was built, the mistakes in the code, which data to add next, and an evaluation that would hold up.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 23 2026'
heroImage: '/blog-stock-prediction.png'
difficulty: 'high'
tags: ['projects', 'analysis', 'collection']
financialDisclaimer: true
---

Does what people say on Reddit help predict what a stock does next? Michael Petrillo's 2020 master's thesis at Colorado State University Global, *Stock Change Prediction Utilizing Social Media Pools* ([PDF](/petrillo-2020-thesis.pdf), [code](https://github.com/mryagerr/reddit_monitoring_capstone)), set out to test it. The best Reddit data beat prices alone by one percentage point. That gap is too small to tell apart from luck. A later review of the code also turned up two mistakes: one of the ten stocks was the wrong company, and the published version feeds its models prices from the future.

This article covers what was built, what it found, what went wrong, which data sources are worth adding, and a test that would settle the question.

> **A note on numbers.** Every result about real stocks below comes from the thesis. Earlier versions of this page also described a larger re-run, but its results couldn't be traced to a reproducible run, so they were removed. The improved test at the end has only been run on simulated prices.

---

## What the Project Was

The question was narrow: does adding Reddit comments to a support vector machine (SVM) classifier make it better at predicting short-term price changes than the same model trained on prices alone?

- **Symbols:** the S&P 500 index (^GSPC), the VIX (^VIX), AAPL, AMZN, BA, DIS, NFLX, NVDA, WMT and one that was meant to be Tesla.
- **Target:** the price change over the *next hour*, sorted into five classes: down more than 1.5%, down 0.75% to 1.5%, flat, up 0.75% to 1.5%, and up more than 1.5%.
- **Control:** the same price features with no Reddit data.
- **Experiment:** price features plus comments from one of four subreddits (r/StockMarket, r/investing, r/stocks and r/wallstreetbets), or from all eight that were collected.

The idea behind it: Reddit discussion might carry information about near-term prices, because it reflects the same news and mood that traders react to.

## How It Was Built

**Prices.** 30-minute bars pulled with `yfinance`, from January 30 to April 23, 2020. Yahoo only serves about 60 days of 30-minute history, so that was the most available. The features were percentage changes between bars, meant to cover the previous hour and a half.

**Reddit.** About 795,000 posts, comments and replies from eight subreddits, pulled with PRAW and keyed on Reddit's own IDs so re-runs didn't create duplicates. TextBlob scored how positive and how subjective each one was. Each was also tagged for whether it named one of the 10 symbols and whether it talked about buying or selling.

**Storage and scheduling.** A Python script, started daily by Windows Task Scheduler, wrote everything to a local MySQL database. Charts were made in Tableau.

## What It Found

| What the model was given | Average accuracy |
|---|---|
| Prices + r/StockMarket | 77.3% |
| Prices + r/investing | 76.5% |
| Prices + r/stocks | 76.4% |
| **Prices only (the control)** | **76.3%** |
| Prices + all eight subreddits | 76.2% |
| Prices + r/wallstreetbets | 75.5% |

*Average over the 10 symbols, from Table 2 of the thesis.*

- **Smaller and more focused did better.** r/StockMarket was one of the least active subreddits and scored highest. r/wallstreetbets, the most active, scored lowest.
- **Reddit data made the model bolder.** The price-only model almost always predicted "flat," the safe bet for accuracy. On the S&P 500 it called none of 45 declines, while the model with r/StockMarket data called 5 of 42.
- **Volatile symbols beat every version of the model.** Accuracy was above 90% on the S&P 500, Walmart and Apple, and between 43% and 62% on the VIX, Boeing and the tenth symbol.

---

## What Went Wrong

### Two mistakes in the code

**One of the ten symbols was the wrong company.** The code asks Yahoo for `TLSA`, which is Tiziana Life Sciences, a small biotech. Tesla is `TSLA`. This mistake reached the results: the thesis's accuracy table has a TLSA column. Working backward from its scores, that column also had fewer test rows than the other nine, which fits a thinly traded stock and doesn't fit Tesla.

**The published code uses prices from the future.** Each row was meant to combine a price change with the bars from 60 and 90 minutes *earlier*. The script that builds the data has a minus sign where it needs a plus, so it pairs each bar with the ones from 60 and 90 minutes *later*:

```python
# As published: gives a later bar an earlier label
df["Datetime"] = df["Datetime"] - pd.DateOffset(minutes=60)

# What it needed
df["Datetime"] = df["Datetime"] + pd.DateOffset(minutes=60)
```

A model trained on that data isn't predicting the next hour. It's working backward from prices nobody would have had yet.

It isn't certain that the thesis results have this second problem. The thesis names this repository as its code, but the two don't match exactly: the code holds out 33% of rows for testing, and the scores in the thesis's table only work out at 20%.

Neither mistake stands out in the finished numbers, which look perfectly plausible. Both would have been caught by [tracing each number back to its source](/article/fear-the-black-box/).

### Limits of the design

Even without those mistakes, the test couldn't have answered the question.

**The gap is smaller than the noise.** Working backward from the published scores, most symbols had 95 test rows for r/StockMarket and 118 for the control. At that size, one standard error on the one-point gap is about 1.8 points. Chance alone would produce a gap at least that big more often than not.

**The models weren't scored on the same rows.** A Reddit model only has rows for bars when someone had posted. For r/StockMarket and the S&P 500 that was 474 of 590, so part of any gap could come from which bars dropped out.

**The test rows were picked at random.** The code uses scikit-learn's shuffled train/test split. With time series, that lets the model learn from bars that come *after* the ones it is tested on, which can inflate accuracy. This window made it worse. Volatility jumped in March 2020, and a shuffled split lets a model learn what March looks like from other bars in March.

**"Flat" was too wide.** On the S&P 500, 492 of the control's 590 bars were flat, so always guessing "flat" would have been right 83.4% of the time. The control was right 83.9% of the time. Those counts, like the 5 of 42 above, include rows the model was trained on. (On its test rows alone, the thesis gives the same model 94.9% and doesn't explain the difference.)

**There was very little data.** The thesis counts 1,078 data points over 60 days, and itself estimates that a regression model would need about 15 years of data at that rate.

**The sentiment scorer wasn't built for finance.** TextBlob uses a general-purpose word list. Loughran and McDonald (2011) found that almost three-quarters of the words a widely used general dictionary counts as negative, such as *tax*, *cost*, *capital* and *liability*, aren't negative in a financial context.

**Reddit's listings aren't a sample.** PRAW returns "top" and "hot" posts, not every comment, and scores and reply counts are snapshots from the moment of the pull.

---

## Better Signals, Cheapest First

Before tuning the model, give it something better to learn from. These are ordered roughly by effort:

| Source | What the research found | Access |
|---|---|---|
| **A sentiment scorer that fits** | General word lists misread financial text (Loughran & McDonald, 2011). VADER was built for social media: slang, capitals, emoji (Hutto & Gilbert, 2014) | Both free. They solve different problems, so test both |
| **Change in the VIX** | The VIX reflects how much volatility options traders expect over the next 30 days (Whaley, 2009). The thesis only tried to predict it. Try its change as an input | Free |
| **Wikipedia page views** | Views of company and finance pages rose before market falls (Moat et al., 2013) | Free official API, daily totals only |
| **SEC filings** | The tone of a 10-K is linked to how the stock reacts (Loughran & McDonald, 2011) | Free official API, but it returns filing details first. The document takes a second request, and the SEC requires a `User-Agent` that identifies you |
| **News headlines** | Pessimistic wording in a daily *Wall Street Journal* column predicted lower prices the next day, then a reversal (Tetlock, 2007) | Free tiers are limited. Check the current terms |
| **Google Trends** | Searches for finance terms rose before market falls (Preis et al., 2013) | Harder than it was. The `pytrends` library is archived, and Google's official API is an alpha you have to apply for |
| **Posts on X (Twitter)** | Mood predicted the Dow 2 to 6 *days* ahead (Bollen et al., 2011). A later attempt couldn't reproduce the pattern and found no out-of-sample value (Lachanski & Pav, 2017) | Paid |

The last row carries a warning for the whole project. Even the famous result was about days, not hours, and it didn't survive a second look. One-hour moves may simply be too noisy for social sentiment.

### Line up the clocks

These sources don't share a schedule. Prices arrive every 30 minutes, Wikipedia totals daily, filings quarterly. Joining them on an exact timestamp quietly produces `NULL` for most rows.

The fix is an **as-of join**: for each price bar, take the latest value that was already *available* at that moment. DuckDB supports it directly:

```sql
WITH wiki_daily AS (
    -- A day's total isn't known until the day ends
    SELECT ticker, views, day + INTERVAL 1 DAY AS available_at
    FROM wiki
)
SELECT p.ticker, p.ts, p.close, w.views AS wiki_views, w.available_at
FROM prices p
ASOF LEFT JOIN wiki_daily w
    ON p.ticker = w.ticker AND p.ts >= w.available_at
```

Without `available_at`, a 10:00 bar would see page views from the afternoon. That is the same mistake as in the 2020 code: an input from the future. Keep each input's own timestamp in the table, and refuse to train if any of them is late:

```python
late = features["available_at"] > features["ts"]
if late.any():
    raise ValueError(f"{late.sum()} rows use data from the future")
```

---

## A Test That Would Hold Up

Everything below assumes a table called `features` with one row per ticker per bar: a timestamp `ts`, the inputs, and a `target` that is 1 if the next bar closes higher and 0 if not. [DuckDB for Financial Data Analysis](/article/duckdb-for-financial-analysis/) shows how to build one. Two details matter:

- **Map the target to 0 and 1 explicitly.** `SIGN()` of the return also yields 0 when the price doesn't change, which quietly creates a third class.
- **Measure volatility on returns, not prices.** The standard deviation of raw prices mostly tells you which stock is expensive.

### 1. Check for a signal before building anything

A Granger causality test asks whether past sentiment helps predict future returns beyond what past returns already tell you. It takes minutes, and it can save months of building collection infrastructure.

```python
from statsmodels.tsa.stattools import grangercausalitytests

# Training period only, so the test period can't influence what gets built
for ticker, bars in train.sort_values("ts").groupby("ticker"):
    # Tests whether the second column helps predict the first
    result = grangercausalitytests(bars[["ret_1", "reddit_sentiment"]], maxlag=4)
    p_values = [round(float(r[0]["ssr_ftest"][1]), 3) for r in result.values()]
    print(ticker, p_values)  # one p-value per lag
```

Read the results with suspicion. Ten tickers at four lags is 40 tests, so a couple will fall below 0.05 by luck alone. In a simulation with no signal at all, one ticker in six did (p = 0.012).

### 2. Split by time, and touch the test period once

Three slices, in order. **Train** fits the model. **Validation** is for every choice, such as how confident the model must be before it calls "up." **Test** is used once, at the end. Any choice made by looking at test results turns the test period into more training data.

```python
import pandas as pd
from sklearn.inspection import permutation_importance
from sklearn.metrics import precision_score
from sklearn.model_selection import GridSearchCV, TimeSeriesSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC

COLS = ["ret_1", "ret_5", "vol_20", "reddit_sentiment", "reddit_volume", "vix_change"]
VAL_START, TEST_START = "2021-10-01", "2022-01-01"  # example dates

# Time first: TimeSeriesSplit cuts by row position, not by date
features = features.sort_values(["ts", "ticker"]).reset_index(drop=True)
train = features[features["ts"] < VAL_START]
val = features[(features["ts"] >= VAL_START) & (features["ts"] < TEST_START)]
test = features[features["ts"] >= TEST_START]

# The scaler sits inside the pipeline, so each fold learns it from its own past.
# The gap keeps one full bar between the training and scoring rows of each fold.
search = GridSearchCV(
    make_pipeline(StandardScaler(), SVC(class_weight="balanced")),
    {"svc__C": [0.1, 1, 10], "svc__kernel": ["linear", "rbf"]},
    cv=TimeSeriesSplit(n_splits=5, gap=train["ticker"].nunique()),
    scoring="balanced_accuracy",
    n_jobs=-1,
)
search.fit(train[COLS], train["target"])
model = search.best_estimator_

# Validation: choose how confident the model must be before it calls "up"
scores = pd.Series(model.decision_function(val[COLS]), index=val.index)
cutoffs = scores.quantile([0.5, 0.6, 0.7, 0.8, 0.9])
cutoff = max(cutoffs, key=lambda c: precision_score(val["target"], scores >= c))

# Validation: which features matter on data the model hasn't seen?
imp = permutation_importance(
    model, val[COLS], val["target"],
    scoring="balanced_accuracy", n_repeats=10, random_state=0, n_jobs=-1,
)
print(pd.Series(imp.importances_mean, index=COLS).sort_values(ascending=False).round(3))

# Test: once, at the end, against the share of bars that went up anyway
calls = model.decision_function(test[COLS]) >= cutoff
print(f"'Up' calls that were right: {precision_score(test['target'], calls):.1%}")
print(f"Bars that went up anyway:  {test['target'].mean():.1%}")
```

Four things matter more than the choice of model:

- **The baseline isn't 50%.** If 53% of bars went up anyway, a model that always says "up" is right 53% of the time. That is the number to beat.
- **The rows aren't independent.** Neighboring bars resemble each other and all tickers move with the market, so real uncertainty is wider than the row count suggests.
- **Eras differ.** 2021 was the meme-stock year, with unusual volatility and unusual Reddit traffic. A model trained on it may have learned the era rather than a pattern, so test it on a different one.
- **An edge isn't a strategy.** A point or two of accuracy on short bars has to survive trading costs before it is worth anything.

The cutoff is a trade-off, too. Raise it and the model makes fewer "up" calls that are right more often, which suits anyone for whom a bad trade costs more than a missed one.

Two practical notes. `SVC` slows down sharply beyond a few tens of thousands of rows, so start with a sample or a linear model. And save the winner with `joblib.dump(model, "model.joblib")`: because the scaler is part of the pipeline, it gets saved too, and new data is scaled the same way.

### 3. Run it on random prices first

A test you can trust should find nothing when there is nothing to find. On three sets of simulated random prices, the script's "up" calls were right 44% to 51% of the time, against a base rate of about 50%. With a signal planted in the sentiment column, they were right 74% to 76% of the time. If your version finds an edge in random prices, something is leaking from the future.

---

## Where This Leaves the Question

The thesis showed that one person with a laptop could collect the data. It didn't show that Reddit predicts prices, and it couldn't have shown that it doesn't. The question is still open.

Running the evaluation above on several years of real data is how to close it. That takes a paid data vendor, or a collector that saves Yahoo's 60-day window before it rolls off.

## References

- Bollen, J., Mao, H., & Zeng, X. (2011). Twitter mood predicts the stock market. *Journal of Computational Science*, 2(1), 1–8.
- Hutto, C., & Gilbert, E. (2014). VADER: A parsimonious rule-based model for sentiment analysis of social media text. *Proceedings of ICWSM*.
- Lachanski, M., & Pav, S. (2017). [Shy of the character limit: "Twitter mood predicts the stock market" revisited](https://econjwatch.org/articles/shy-of-the-character-limit-twitter-mood-predicts-the-stock-market-revisited). *Econ Journal Watch*, 14(3), 302–345.
- Loughran, T., & McDonald, B. (2011). When is a liability not a liability? Textual analysis, dictionaries, and 10-Ks. *Journal of Finance*, 66(1), 35–65.
- Moat, H. S., Curme, C., Avakian, A., Kenett, D. Y., Stanley, H. E., & Preis, T. (2013). Quantifying Wikipedia usage patterns before stock market moves. *Scientific Reports*, 3, 1801.
- Petrillo, M. (2020). [*Stock change prediction utilizing social media pools*](/petrillo-2020-thesis.pdf) [Master's thesis, not peer-reviewed]. Colorado State University Global.
- Preis, T., Moat, H. S., & Stanley, H. E. (2013). Quantifying trading behavior in financial markets using Google Trends. *Scientific Reports*, 3, 1684.
- Tetlock, P. C. (2007). Giving content to investor sentiment: The role of media in the stock market. *Journal of Finance*, 62(3), 1139–1168.
- Whaley, R. E. (2009). Understanding the VIX. *Journal of Portfolio Management*, 35(3), 98–105.

## Related Articles

- **[DuckDB for Financial Data Analysis](/article/duckdb-for-financial-analysis/)**: Building the feature table this evaluation starts from.
- **[Fear the Black Box](/article/fear-the-black-box/)**: How to trace a number to its source before someone else does.
- **[Pulling Data from REST APIs](/article/pulling-data-from-apis/)**: Fetching paginated data, handling rate limits and saving raw responses.
- **[The Golden Age of API Access Is Over](/article/the-golden-age-of-api-access-is-over/)**: Why social media data is harder to get than it was in 2020.
