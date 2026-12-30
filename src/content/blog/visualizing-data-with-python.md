---
title: 'Visualizing Data with Python'
description: 'Turn raw numbers into charts that reveal patterns — using matplotlib, seaborn, and plotly for static and interactive visualizations.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-visualize-python.png'
difficulty: 'low'
tags: ['analysis']
---

Numbers in a spreadsheet hide their patterns. A well-chosen chart reveals them instantly. Visualization is not decoration — it is the fastest way to find outliers, understand distributions, and communicate findings. This article covers three Python libraries that handle most visualization needs, and when to use each. Every chart below was drawn from five years of real stock prices by the code shown above it, so you can run it all and get the same pictures.

## The Three Libraries

| Library | Best for | Output |
|---------|----------|--------|
| **matplotlib** | Full control, publication figures, subplots | Static image |
| **seaborn** | Statistical plots, clean defaults | Static image |
| **plotly** | Interactive charts, dashboards, web embedding | Interactive HTML |

Install them:

```bash
pip install matplotlib seaborn plotly pandas
```

A practical default: start with seaborn. It has sensible defaults and the statistical plot types you'll reach for first. Switch to plotly when the output needs to be interactive or live in a browser. Reach for matplotlib directly only when you need control that seaborn can't give you, which is less often than you'd think.

## The Data

The examples use daily prices for four companies: Apple, Amazon, Google and Microsoft. They come from a [public file that Plotly publishes](https://github.com/plotly/datasets/blob/master/all_stocks_5yr.csv), which covers 505 large US companies from February 2013 to February 2018. Run this once at the top of your script or notebook:

```python
from pathlib import Path
from urllib.request import urlretrieve

import numpy as np
import pandas as pd

URL = "https://raw.githubusercontent.com/plotly/datasets/master/all_stocks_5yr.csv"
LOCAL = Path("data/raw/all_stocks_5yr.csv")
TICKERS = ["AAPL", "AMZN", "GOOGL", "MSFT"]

if not LOCAL.exists():   # 30 MB, so download it only once
    LOCAL.parent.mkdir(parents=True, exist_ok=True)
    urlretrieve(URL, LOCAL)

prices = pd.read_csv(LOCAL, parse_dates=["date"]).rename(columns={"Name": "ticker"})
df = prices[prices["ticker"].isin(TICKERS)].sort_values(["ticker", "date"]).copy()

# Extra columns for the charts below
close = df.groupby("ticker")["close"]
df["daily_return"] = close.pct_change()
df["abs_return"] = df["daily_return"].abs()
df["volume_log"] = np.log10(df["volume"])
df["close_normalized"] = df["close"] / close.transform("first") * 100   # first day = 100

aapl = df[df["ticker"] == "AAPL"]

Path("charts").mkdir(exist_ok=True)   # saving a chart fails if the folder is missing
```

## matplotlib: The Foundation

seaborn and pandas' own `.plot()` both draw with matplotlib, so knowing the basics prevents confusion when their charts behave unexpectedly. (Plotly is separate: it draws in the browser with JavaScript.)

### The Figure/Axes Model

```python
import matplotlib.pyplot as plt

fig, ax = plt.subplots(figsize=(7, 3.6))

ax.plot(aapl["date"], aapl["close"], linewidth=1.5, color="#0173b2")
ax.set_title("Apple daily closing price", fontsize=13, loc="left")
ax.set_ylabel("USD, adjusted for splits")
ax.grid(axis="y", alpha=0.3)
ax.spines[["top", "right"]].set_visible(False)

fig.tight_layout()
fig.savefig("charts/aapl_close.png", dpi=200)
plt.show()
```

![Line chart of Apple's daily closing price from February 2013 to February 2018, rising from about $68 to about $160.](/charts/apple-closing-price-line.png)

`fig` is the whole figure window. `ax` is the plot area inside it. Most customization happens on the `ax` object. There is no legend, because one line needs only a title to say what it is.

Choose a `figsize` close to the size the chart will be shown at. Text is measured in points, so a 14-inch figure squeezed into a 7-inch column has labels at half their intended size.

### Multiple Subplots

```python
import matplotlib.dates as mdates

fig, axes = plt.subplots(2, 2, figsize=(7, 4.6), sharex=True)

for ax, ticker in zip(axes.flat, TICKERS):
    subset = df[df["ticker"] == ticker]
    ax.plot(subset["date"], subset["close"], linewidth=1.2, color="#0173b2")
    ax.set_title(ticker, loc="left")
    ax.grid(axis="y", alpha=0.3)
    ax.spines[["top", "right"]].set_visible(False)

axes[0, 0].xaxis.set_major_locator(mdates.YearLocator())   # one label per year
axes[0, 0].xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
fig.suptitle("Daily closing price (USD)", x=0.01, ha="left", fontsize=13)
fig.tight_layout()
fig.savefig("charts/grid.png", dpi=200)
```

![Four small line charts of the closing prices of Apple, Amazon, Google and Microsoft, each on its own price scale.](/charts/four-stocks-small-multiples.png)

Each panel has its own price scale, so compare the shapes and not the heights. On one shared scale, Amazon at $1,417 would flatten Microsoft at $90 into a line along the bottom.

## seaborn: Statistical Visualization

seaborn sits on top of matplotlib and adds sensible defaults and statistical plot types. It is the fastest way to go from a DataFrame to a meaningful chart. When seaborn has no option for something, matplotlib does: most seaborn functions take an `ax=` argument that says where to draw, and you can keep adjusting that `ax` afterwards. A few, such as `lmplot`, build a whole figure of their own and return a grid object instead.

### Distribution Plots

```python
import seaborn as sns
import matplotlib.pyplot as plt

# Set a clean theme
sns.set_theme(style="whitegrid")

fig, axes = plt.subplots(1, 2, figsize=(7, 3.6))

# Histogram with density curve
sns.histplot(df["daily_return"] * 100, bins=80, kde=True, ax=axes[0])
axes[0].set(title="All four stocks together", xlabel="Daily return (%)", ylabel="Days")

# Box plots by group
sns.boxplot(data=df, x="ticker", y=df["daily_return"] * 100, fliersize=2, ax=axes[1])
axes[1].set(title="By ticker", xlabel="", ylabel="Daily return (%)")

fig.tight_layout()
fig.savefig("charts/distributions.png", dpi=200)
```

![A histogram of daily returns with a tall narrow peak near zero and long thin tails, next to box plots of returns for each of the four stocks.](/charts/daily-returns-histogram-box-plot.png)

An average would hide what these show. Most days are quiet: 62% of them moved the price by less than 1%. But the tails are long. There were 58 daily moves of more than 5%, where a bell curve with the same spread would predict about 6. Each dot in the box plots is a day far outside that stock's usual range. The highest one, Google's 16.3% jump on July 17, 2015, came [the day after a strong earnings report](https://www.startribune.com/google-soars-16-after-strong-earnings-report/316450461/).

### Correlation Heatmap

```python
# Pivot to wide format: one column per ticker
pivot = df.pivot(index="date", columns="ticker", values="close")
corr = pivot.pct_change().corr()

fig, ax = plt.subplots(figsize=(6, 4.3))
sns.heatmap(
    corr,
    annot=True,
    fmt=".2f",
    cmap="coolwarm",
    vmin=-1,
    vmax=1,
    ax=ax,
)
ax.set(title="Correlation of daily returns", xlabel="", ylabel="")
fig.tight_layout()
fig.savefig("charts/correlation.png", dpi=200)
```

![Heatmap of the correlations between the daily returns of the four stocks, ranging from 0.29 for Apple and Amazon to 0.55 for Amazon and Google.](/charts/stock-return-correlation-heatmap.png)

The `pct_change()` matters. Without it, the same code correlates raw prices, and every pair scores between 0.82 and 0.97. That looks like four stocks moving in lockstep, but it only says that all four rose over five years. Day to day, they are much more independent: the highest pair is 0.55.

### Scatter Plot with Regression

```python
grid = sns.lmplot(
    data=df,
    x="volume_log",
    y="abs_return",
    col="ticker",
    col_wrap=2,
    height=2.3,
    aspect=1.5,
    facet_kws={"sharex": False},
    scatter_kws={"alpha": 0.25, "s": 8},
    line_kws={"color": "#d55e00"},
)
grid.set_axis_labels("Shares traded (log10)", "Size of price move")
grid.set_titles("{col_name}")
grid.savefig("charts/scatter.png", dpi=200)
```

![Four scatter plots, one per stock, of shares traded against the size of the day's price move. Each has an upward-sloping trend line.](/charts/volume-vs-price-move-scatter.png)

The volume axis is a log scale: 7 means 10 million shares and 8 means 100 million. A price move of 0.05 is 5%, up or down.

Busy days are big-move days for all four companies. Within each one, the correlation between volume and move size is between 0.43 and 0.60.

One panel per ticker isn't just tidier here. It changes the answer. Put all four in a single scatter plot and the correlation drops to 0.15, because Apple trades about 46 million shares on a typical day and Google about 1.9 million. The differences between the companies drown out the pattern inside each one.

## plotly: Interactive Charts

Static PNGs are fine for reports and papers. For dashboards, notebooks, or any output that will be viewed in a browser, plotly's interactivity (hover tooltips, zoom, pan, click-to-filter) makes a significant difference. One caveat: if the output is going into a PDF, slide deck, or email, most recipients won't open an `.html` file. Interactive charts are for audiences already in a browser. For everything else, export a static image. The plotly charts below are shown as still pictures; the code produces the interactive versions.

```bash
pip install plotly
```

### Line Chart

```python
import plotly.express as px

fig = px.line(
    aapl,
    x="date",
    y="close",
    title="AAPL Daily Close",
    labels={"close": "Close Price (USD)", "date": "Date"},
    template="plotly_white",
)

# Save as interactive HTML
fig.write_html("charts/aapl_close.html")

# Display in a Jupyter notebook
fig.show()
```

Each HTML file carries its own copy of the plotly library, which makes even this small chart 4.8 MB. Add `include_plotlyjs="cdn"` to load the library from the web instead, and the same chart is 59 KB. The catch is that the reader has to be online.

### Multi-ticker Comparison

```python
fig = px.line(
    df,
    x="date",
    y="close_normalized",   # every line starts at 100
    color="ticker",
    title="Growth of $100 invested in February 2013",
    labels={"close_normalized": "Value (USD)", "date": "", "ticker": "Ticker"},
    color_discrete_sequence=["#0173b2", "#de8f05", "#029e73", "#d55e00"],
    template="plotly_white",
)
fig.write_html("charts/comparison.html")
```

![Line chart of $100 invested in each stock in February 2013. By February 2018 Amazon had reached $541, Microsoft $325, Google $268 and Apple $235.](/charts/growth-of-100-dollars.png)

Starting every line at 100 makes stocks with very different prices comparable. By February 2018, $100 had become $541 in Amazon, $325 in Microsoft, $268 in Google and $235 in Apple, not counting dividends. In the HTML version you can hover over any day to read the exact value.

### Candlestick Chart

```python
import plotly.graph_objects as go

recent = aapl[aapl["date"] >= "2017-11-01"]   # five years of candles would be a blur

fig = go.Figure(data=[go.Candlestick(
    x=recent["date"],
    open=recent["open"],
    high=recent["high"],
    low=recent["low"],
    close=recent["close"],
    increasing_line_color="#0173b2",
    decreasing_line_color="#d55e00",
)])

fig.update_layout(
    title="Apple, November 2017 to February 2018",
    yaxis_title="Price (USD)",
    xaxis_rangeslider_visible=False,
    template="plotly_white",
)
fig.update_xaxes(rangebreaks=[{"bounds": ["sat", "mon"]}])   # no gaps for weekends
fig.write_html("charts/aapl_candlestick.html")
```

![Candlestick chart of Apple's daily prices from November 2017 to February 2018, with rising days in blue and falling days in orange. The price peaks in mid-January and then falls sharply.](/charts/apple-candlestick.png)

Each candle shows four prices. The thick body runs from the opening price to the closing price, and the thin lines reach to the day's high and low. The gaps that remain are market holidays. The colors are set by hand because the default pair is green and red, which is the pair that color-blind readers most often can't tell apart.

### Price and Volume Together

```python
from plotly.subplots import make_subplots

fig = make_subplots(
    rows=2, cols=1,
    shared_xaxes=True,
    row_heights=[0.7, 0.3],
    vertical_spacing=0.06,
)

fig.add_trace(go.Scatter(x=aapl["date"], y=aapl["close"], line_color="#0173b2"), row=1, col=1)
fig.add_trace(
    go.Bar(x=aapl["date"], y=aapl["volume"], marker_color="#6b7280", marker_line_width=0),
    row=2, col=1,
)

fig.update_yaxes(title_text="Price (USD)", row=1, col=1)
fig.update_yaxes(title_text="Shares traded", row=2, col=1)
fig.update_layout(
    title="Apple price and trading volume",
    template="plotly_white",
    showlegend=False,
    bargap=0,
)
fig.write_html("charts/aapl_price_volume.html")
```

![Two stacked charts that share a time axis: Apple's price as a line on top, and the number of shares traded each day as bars below, with tall spikes on a few days.](/charts/apple-price-and-volume.png)

`marker_line_width=0` and `bargap=0` matter here. Plotly draws a thin white outline around every bar, and with 1,259 bars in the chart the outlines cover the bars almost completely.

Price and volume get a panel each and share the time axis. Don't put them on one panel with two different y-axes. Where the lines cross then depends on how you scaled the axes, and readers will see a relationship in it anyway.

## Saving Chart Output Consistently

Organize charts by date and type to keep the output directory manageable. This helper takes a plotly figure and writes both versions:

```python
from pathlib import Path
from datetime import date

CHART_DIR = Path("charts") / str(date.today())
CHART_DIR.mkdir(parents=True, exist_ok=True)

def save_fig(fig, name: str, formats=("png", "html")):
    for fmt in formats:
        path = CHART_DIR / f"{name}.{fmt}"
        if fmt == "png":
            fig.write_image(str(path), scale=2)   # needs kaleido and Chrome, see below
        elif fmt == "html":
            fig.write_html(str(path))
        print(f"Saved {path}")
```

Plotly draws static images by opening the chart in a hidden browser. Install the helper with `pip install kaleido`. It uses the copy of Chrome on your computer, and if you don't have one, the `plotly_get_chrome` command downloads it. For matplotlib and seaborn figures, use `fig.savefig(path, dpi=200)` instead.

## Static vs. Interactive: Choosing a Format

The right output format depends on where the chart will be seen and what the reader needs to do with it.

| Situation | Use |
|-----------|-----|
| Report, paper, or slide deck | Static PNG/SVG (matplotlib or seaborn) |
| Jupyter notebook for personal exploration | Either — plotly renders inline |
| Web page or dashboard | Interactive HTML (plotly) |
| Hundreds of thousands of points | Static. A scatter plot of the full file's 618,000 daily returns is 16 MB as interactive HTML and 55 KB as a PNG |
| Reader needs to filter, zoom, or hover | Interactive (plotly) |
| You need precise pixel-level control | matplotlib |

A practical default: use seaborn for exploration and static export, switch to plotly when you're sharing something that benefits from tooltips or filtering.

## Chart Choice Guide

| Question to answer | Recommended chart |
|-------------------|------------------|
| How does a value change over time? | Line chart |
| How is a numeric value distributed? | Histogram, box plot |
| Are two variables correlated? | Scatter plot |
| How do categories compare? | Bar chart |
| What fraction does each part represent? | Stacked bar (not pie) |
| How do many variables correlate? | Heatmap |
| What is the price range over time? | Candlestick |

Avoid pie charts. The only defensible case is two categories where the split is dramatic enough to be obvious at a glance. Anything else, use a bar chart. A pie asks readers to judge angles, and a bar chart asks them to judge positions along a line. William Cleveland and Robert McGill [tested both in 1984](https://doi.org/10.1080/01621459.1984.10478080) and found that people judge positions more accurately. The pie chart is the chart type that looks like a choice and is usually a mistake.

## Colorblind-Friendly Palettes

About 1 in 12 men and 1 in 200 women with Northern European ancestry have some form of red-green color blindness, [according to the US National Library of Medicine](https://medlineplus.gov/genetics/condition/color-vision-deficiency/). In a meeting with a dozen of those men, the odds are about two in three that at least one of them does.

Default colors don't hold up for them. For someone who has no red-sensitive cones, matplotlib's default orange and green look the same, and so do plotly's default blue and purple. You can check your own colors by simulating it:

```python
# pip install colorspacious
from colorspacious import cspace_convert
from matplotlib.colors import to_rgb

RED_BLIND = {"name": "sRGB1+CVD", "cvd_type": "protanomaly", "severity": 100}

def as_red_blind(color):
    """Roughly how a color looks to someone without red-sensitive cones."""
    return np.clip(cspace_convert(to_rgb(color), RED_BLIND, "sRGB1"), 0, 1)

palettes = {
    "matplotlib default": sns.color_palette("tab10")[:4],
    "seaborn colorblind": sns.color_palette("colorblind")[:4],
}

fig, axes = plt.subplots(2, 2, figsize=(7, 4.8), sharex=True, sharey=True)
for row, (name, colors) in zip(axes, palettes.items()):
    for ax, simulate in zip(row, (False, True)):
        for ticker, color in zip(TICKERS, colors):
            line = df[df["ticker"] == ticker]
            shown = as_red_blind(color) if simulate else color
            ax.plot(line["date"], line["close_normalized"], color=shown, linewidth=1.3)
    row[0].set_ylabel(name)
axes[0, 0].set_title("Normal vision")
axes[0, 1].set_title("Red-blind (simulated)")
axes[1, 0].xaxis.set_major_locator(mdates.YearLocator())
axes[1, 0].xaxis.set_major_formatter(mdates.DateFormatter("%Y"))
fig.tight_layout()
fig.savefig("charts/colorblind.png", dpi=200)
```

![The $100 growth chart drawn four times. In matplotlib's default colors, the simulation of red-blindness turns two of the four lines the same olive color. In seaborn's colorblind palette, all four lines can still be told apart.](/charts/color-blindness-palette-comparison.png)

In the top right panel, two of the four stocks have become one color. In the bottom right the colors move closer together, but all four can still be told apart. Use a colorblind-safe palette whenever a chart will be shared:

```python
# seaborn's colorblind palette, for every chart from here on
sns.set_palette("colorblind")

# Or for one chart
sns.lineplot(data=df, x="date", y="close_normalized", hue="ticker", palette="colorblind")
```

For matplotlib directly:

```python
# Okabe-Ito palette, widely recommended for accessibility.
# Its yellow (#F0E442) is left out: on a white page it is too pale for lines.
OKABE_ITO = ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9"]

fig, ax = plt.subplots()
for ticker, color in zip(TICKERS, OKABE_ITO):
    subset = df[df["ticker"] == ticker]
    ax.plot(subset["date"], subset["close_normalized"], color=color, label=ticker)
ax.legend()
```

Beyond color: use different line styles (`linestyle="--"`, `":"`) or markers alongside color when printing in black and white is a possibility.

## Next Steps

- **[Python Pandas Data Wrangling](/article/python-pandas-data-wrangling/)** — Preparing the DataFrame before you plot it.
- **[Can Reddit Predict Stock Moves?](/article/stock-trader-project-writeup/#better-signals-cheapest-first)** — Finding more signals worth visualizing.
- **[DuckDB for Financial Data Analysis](/article/duckdb-for-financial-analysis/)** — Querying larger datasets efficiently before visualizing them.
