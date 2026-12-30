# Editorial TODOs

Questions only Michael can answer. Each one is a `<!-- TODO(michael): … -->` comment in the Markdown, removed when the site is built, so `grep -rn "TODO(michael)" src/` finds them all. Replace each comment with real content, or delete the sentence it qualifies. Line numbers are as of this commit.

## Placeholders in content

| Slug | Line | Type | Question |
|---|---|---|---|
| `article/90-percent-accurate-false-alarms` | 98 | EXPERIENCE | An alert or model output people stopped trusting because too many were wrong. Roughly what share were real, how did you find out people had stopped looking, and what changed? |
| `article/agent-harness-for-data-engineering` | 195 | EXPERIENCE | Have you run an agent against a real pipeline? What did it catch, what scared you? |
| `article/call-your-shot-feedback-loops` | 92 | EXPERIENCE | A time you (or a team) wrote a prediction down and missed. What was predicted, the actual result, and what you learned? |
| `article/cdc-requires-roi-to-be-taken-seriously` | 93 | EXPERIENCE | A real CDC proposal you saw funded or killed, and the number that decided it. |
| `article/from-cheerleader-to-quarterback` | 159 | EXPERIENCE | Confirm the claim above matches your experience. Then: the domain you learned on the job and the moment it changed an analysis. |
| `article/low-hanging-fruit-reduces-risk-and-builds-expertise` | 16 | EXPERIENCE | Confirm the claim above (teams that deliver impact usually start small). |
| `article/telephone-game-bad-analytics` | 25 | EXPERIENCE | A real request that got distorted through handoffs. Original ask vs what got built. |
| `article/the-golden-age-of-api-access-is-over` | 31 | SOURCE | Add dated links for each bullet: X API tier announcement and current pricing (developer.x.com), Reddit's April 2023 API announcement and the Apollo shutdown, Pushshift's May 2023 access removal, and Spotify's November 2024 Web API changes post. Verify the dates and dollar figures against them. |
| `article/the-golden-age-of-api-access-is-over` | 65 | SOURCE | Link the Ninth Circuit's 2022 hiQ v. LinkedIn opinion and a report of the December 2022 settlement. |
| `article/think-rest-create` | 20 | SOURCE | Cite the default mode network research, or soften. Candidate to confirm: Raichle, M. E., et al. (2001), "A default mode of brain function," PNAS. |
| `article/think-rest-create` | 52 | SOURCE | Cite the incubation research. Candidate to confirm: Sio, U. N., & Ormerod, T. C. (2009), "Does incubation enhance problem solving? A meta-analytic review," Psychological Bulletin. |
| `article/think-rest-create` | 58 | SOURCE | Cite the sleep replay/consolidation and sleep-and-insight claims in this section. Candidate to confirm: Wagner, U., et al. (2004), "Sleep inspires insight," Nature. |
| `article/think-rest-create` | 84 | SOURCE | Find a citation for "intention before sleep improves consolidation for that problem", or cut the sentence. |
| `article/write-for-the-executive-survive-the-analyst` | 17 | EXPERIENCE | A real exec readout where a reviewer found a hole (or didn't). Anonymized numbers. |

Total: 14 (8 EXPERIENCE, 6 SOURCE).

## Questions with no marker in the source

| Where | Question |
|---|---|
| Homepage and About | What is your current job title, and should the site say it? Both pages name only the Becton Dickinson role. |
| `article/bd-mpar-aws-device-downtime` | Compare both quotes with the original AWS post. |
| `article/tool-job-fit` | Open the four pricing and usage links in the warehouse passage and confirm the figures. |
| `article/stock-trader-project-writeup` | Do you still have the scripts or datasets behind Table 2 of the thesis? They would settle whether the reversed time shift in the published code affected the results. |
| The 12 essays on Google's list (below) | They now cite real cases, but almost none come from your own work. One true story in each, even three sentences with the numbers changed, is the one thing no other site can copy. Two already have a marker above; the other ten have nothing to answer yet. |
| Correction notes | Several published articles had wrong code or numbers (see "Corrected in December 2026"). The text is fixed and `updatedDate` is set, but no article tells readers what changed. Should the ones people may have copied say so? The candidates are the revenue and churn queries, the API paging loop and the WebSocket login. |
| `mryagerr/stackoverflow-monitoring` | The MIT `LICENSE` file is on that repo's branch `claude/zen-fermat-xj4wia`. It takes effect once merged into the default branch. |
| `mryagerr/stackoverflow-monitoring` | Four problems in the pipeline's code, found by reading it and not fixed: (1) shares are divided by everyone in the file, although only 14,099 of 30,903 people answered the 2026 language question, so they come out less than half the published ones; (2) the tag lookup sends every tag name as one search string, so totals for several tags probably come back empty (not tested, the API can't be reached from here); (3) the dbt step calls `api/v1/packages`, while dbt's own client reads `api/v1/{name}.json` (not tested either); (4) the README's sample output is invented, and it cites the data dump, which the code never reads. Fix them? |
| `public/ads.txt` | Delete it once the AdSense account is closed. |

## Site-wide decisions

| Question | Answer | What was done |
|---|---|---|
| LinkedIn URL `linkedin.com/in/michealpetrillo` correct? | Yes | Added to `AUTHOR_SAME_AS` (Person JSON-LD `sameAs`) |
| What should the box at the end of each article ask for? | Connect on LinkedIn | Replaced the RSS and email links, so no MailerLite form is needed. RSS is linked from the footer. |
| Which dates should articles show? | The real ones | `pubDate` is the day each article first appeared in this repo. Later edits go in `updatedDate`. |
| Ads? | None | AdSense script removed; privacy and terms pages updated to match. |
| How are articles made? | One line on About | "Articles are drafted with AI. Michael chooses the topics and approves every piece before it's published." |
| Overlapping articles? | Merge | Seven became three (`fear-the-black-box`, `building-your-first-data-pipeline`, `stock-trader-project-writeup`); old URLs 301-redirect. |
| Posts vs Articles | Option 1 | Posts merged into Articles under "Project Writeups" (`projects` tag), "Welcome to Posts" deleted, `/posts/…` 301-redirected (`public/_redirects`), Posts nav tab removed, CLAUDE.md updated |
| Source of the multi-year 30-min data and the 54% / 37,636-row results? | Unknown | Unverifiable numbers, feature ranking and Granger conclusions removed. The write-up is built around the 2020 thesis, the one verifiable source. A later review of the thesis code found two errors, and the write-up explains both: a wrong ticker, which is in the results, and a time shift in the wrong direction, which may or may not be. |
| Publish the thesis PDF and link the repo? | Yes | `public/petrillo-2020-thesis.pdf`, linked from `/about/` and the write-up; repo linked from the write-up |
| Snowflake cost example in `tool-job-fit`: restore the specific figures? | Situation confirmed, figures not | The $30,000, 40 GB and "under two seconds" figures stay out. Replaced with Snowflake list prices, Fivetran's usage study and a measured run: TPC-H scale factor 100 (41.5 GB of Parquet from `tpchgen-cli`), DuckDB 2.0.1, 4 vCPUs, 16 GB, local disk, one query at a time. Median 5.9 s, slowest 13.7 s, total 132 s; 4 of 22 finished in under 2 s. |
| Take down the published outline `excel-to-sql-low-hanging-fruit`? | Yes | Article and hero image deleted; the old URL 301-redirects to `organizing-data-with-sql`. The outline is still in git: `git show 8aaaa9c:src/content/blog/excel-to-sql-low-hanging-fruit.md`. |
| Replace the benchmark in `working-with-parquet-and-duckdb` with measured numbers? | Yes | 10 million generated rows, pandas 3.1.2 and DuckDB 2.0.1, 4 vCPUs, 16 GB, median of five runs. The script is in the article. The one-line SQLite comparison was run separately (SQLite 3.55.0, no index). The hero image was redrawn too; it had claimed "~18s" against "~0.3s". |
| Which 21 pages are "Crawled - currently not indexed"? | Search Console export of Dec 29, 2026 | See the next section. |
| License for the Stack Overflow pipeline? | MIT | `LICENSE` added on a branch of that repo (see above). |
| First person? | No | bd-mpar post stays third person. First-person phrasing added in the earlier pass ("my thesis", "in my experience") and the homepage bio were converted to third person / neutral wording. First person that was already in older articles was left alone. |

## The 21 pages Google crawled but did not index

From the Search Console export of Dec 29, 2026. For 16 of the 17 articles, the live text is still 97-100% of what Google read, so these are verdicts on the articles as published in spring 2026. Length, internal links and overlap with other articles do not separate them from the articles that are not on the list. Nothing was merged or retired: the two most similar articles on the site score 0.24 out of 1 (TF-IDF cosine similarity).

| Page | Problem found | What was done |
|---|---|---|
| `/posts`, `/rss.xml`, `/sitemap.xml` | Not articles | Nothing. They are not meant to appear in search. |
| `/projects/stackoverflow-monitoring/` | Its results table was invented (COBOL at 12.4%, against 1.1% in the official 2026 results) | Rebuilt on the official 2026 results, for languages and databases, with a script readers can run |
| `article/working-with-parquet-and-duckdb` | Benchmark never run; 40,000 small files; the examples read a file that readers didn't have | Measured benchmark; one file per year; a public price file to follow along with |
| `article/visualizing-data-with-python` | No data, no pictures, columns that did not exist | Real prices, nine charts made by the code shown |
| `article/duckdb-for-financial-analysis` | Results from unpublished made-up data; the price check missed 11 of 12 bad rows | Public file of 505 companies; each large price gap explained with a source |
| `article/scheduling-and-automating-pipelines` | An hour early every winter; an import that no longer exists | Time zones and failure emails fixed and tested |
| `article/building-your-first-data-pipeline` | Loaded 49 of 247 users and reported success | Reads until an empty page; time zones stated |
| `article/trusted-datasets-build-engagement` | Missing months averaged as zero | Stored as `NULL`; what the missing months mean |
| `article/dashboards-are-waiting-rooms` | Invented cost ranges; miscounted steps | Labelled worked example; what goes wrong without a human check |
| `article/analytics-technical-debt` | Join types the wrong way round; churn query counted lost customers as kept | Both fixed and tested; two documented failures |
| `article/data-trust-and-time-the-real-currencies-of-roi` | "It always surfaces" | Research on lost trust; payback arithmetic |
| `article/data-quality-gaps-sme` | Revenue query dropped refunds and real customers | New example whose three answers can be reproduced |
| `article/write-for-the-executive-survive-the-analyst` | Said 14% where its own figures give 11% | Corrected; two real examples |
| `article/from-cheerleader-to-quarterback` | Opinion without evidence | Two studies, with their limits |
| `article/gas-gauges-and-kpi-mastery` | No real gauge | The EPA air quality dial, with runnable code |
| `article/crawl-walk-run-building-engagement` | No example; unsourced claims | The three stages worked through on survey data; when not to start small |
| `article/not-everyone-is-a-data-analyst` | Invented "one person in ten", also in the main image | Removed from both; evidence on filters and on patients reading their own results |
| `article/data-landscape-facilitating-all-stakeholders` | John Deere example went beyond its source | Rewritten from the source; EU Data Act and the 2026 settlements |
| `article/data-careers-are-not-pokemon-evolutions` | No evidence | Three years of US pay data |

## Found with the audit-articles skill, not fixed

These articles are not on Google's list. The problems turned up on December 30, 2026, while testing `.claude/skills/audit-articles/`.

| Slug | Problem |
|---|---|
| `article/data-cleaning-and-validation` | Step 2 takes the median of `price` before Step 4 turns prices into numbers, so a value such as `18 USD` stops it. The `price_missing` flag is computed after the gaps are filled, so it is always 0. Step 3 keeps one row per user and date, then Step 6 insists that each user appears once. A missing price is flagged as an outlier. The folder `data/cleaned/` is never created. With `lazy=True`, pandera raises `SchemaErrors`, not `SchemaError`. Three calls are deprecated (pandas 3.1, pandera 0.37). |
| `article/python-pandas-data-wrangling`, `article/organizing-data-with-sql`, `article/working-with-csv-and-json`, `article/data-cleaning-and-validation` | The code reads a file that the article never supplies or describes, so a reader can't follow along. |
| `article/agent-harness-for-data-engineering` | `permissions.py` and `audit.py` use `ToolResult` without importing it, and the article doesn't say that its helper functions are placeholders. |

## Unaudited — findings

The external audit read 24 of the 48 articles. The other 24 articles and 3 posts got the C0 voice diagnostics, a syntax check of every Python block (`ast.parse`) and SQL block (DuckDB parser), and a read-through. All blocks parsed. Two verified code bugs were fixed in that pass. The code problems it listed were fixed in December 2026; the claims under "Unsourced statistics" that remain are for you to decide.

### Fixed in the first pass (verified by running)

| Slug | Bug | Fix |
|---|---|---|
| `article/data-cleaning-and-validation` | `df["price"].fillna(..., inplace=True)` (3 lines) silently does nothing under pandas Copy-on-Write (default in pandas 3.x); confirmed with pandas 3 (`ChainedAssignmentError`, values unchanged) | Assign back: `df["price"] = df["price"].fillna(...)` |
| `article/scheduling-and-automating-pipelines` | `df.to_sql(..., method="ignore")` raises `ValueError: Invalid parameter method: ignore` | Replaced with SQLite `INSERT OR IGNORE` / `INSERT OR REPLACE` examples (tested) |

### Corrected in December 2026 (every changed example was run)

| Slug | Problem | Fix |
|---|---|---|
| `article/scheduling-and-automating-pipelines` | "4 PM ET = 8 PM UTC" is true only in summer, so the cron and Prefect jobs ran at 3 PM New York time in winter, before the close | Schedules carry the `America/New_York` time zone. The cron on Ubuntu and Debian ignores `CRON_TZ`, which the article now says. |
| `article/scheduling-and-automating-pipelines` | `CronSchedule` cannot be imported from `prefect.schedules`; failure emails contained no error | `Cron(..., timezone=...)`; the error text is in the email |
| `article/working-with-websockets-and-streaming-data` | The welcome message was read as the login reply, so rejected keys were reported as "Subscribed" | Each reply is checked in order. Tested against a local server that follows Alpaca's documented messages, not against Alpaca. |
| `article/working-with-websockets-and-streaming-data` | Health check never updated its own clock; keys were written into the code; reconnecting gave up for good after ten drops, however far apart | `time.monotonic()` with `mark_alive()`; keys from the environment; the counter resets after a minute of healthy connection |
| `article/pulling-data-from-apis` | No timeouts; crashed on a dated `Retry-After`; retried without end; paging stopped early when the server caps the page size | `timeout=30` everywhere; urllib3's `Retry` with a limit; reads until an empty page |
| `article/working-with-parquet-and-duckdb` | Partitioned by a `year` column that did not exist; one file per ticker and year; SQL built from strings | Column added; one file per year; values passed as parameters |
| `article/python-pandas-data-wrangling` | Results never assigned; `astype(int)` fails on a missing value | Assigned on every line; `Int64`; IDs read as text |
| `article/working-with-csv-and-json` | Crashed on blank lines; the JSON to CSV example wrote one cell | Blank lines skipped; records flattened first |

### Unsourced statistics and absolutes

| Slug | Claim | Suggested action |
|---|---|---|
| `article/low-hanging-fruit-reduces-risk-and-builds-expertise` | "the gap in analytical work is almost never methodological" | Frame as opinion |
| `article/how-to-be-a-data-champion` | "Most organizations do not have a data problem. They have a data champion problem." | Frame as opinion |
| `article/kpis-are-a-cultural-change` | "Most organizations do not do this" | Frame as opinion |
| `article/tool-job-fit` | Repeated absolutes ("always at 3 AM…", "almost never the people who…") | Fine as rhetoric if you're comfortable owning it as opinion |

Three earlier rows are resolved: the cost ranges in `dashboards-are-waiting-rooms` are now a labelled example, `data-trust-and-time-the-real-currencies-of-roi` no longer says an error "always surfaces", and the color-vision figure in `visualizing-data-with-python` has its population and a source.

### Unlabeled hypotheticals

None found in the unaudited essays: they open with generic framing ("A common failure pattern…", "Consider a small analytics team…"). `article/data-trust-and-time-the-real-currencies-of-roi` uses "$500K data platform" and "$5K project" as clearly hypothetical contrasts; no label needed.
