---
title: 'Crawl, Walk, Run: Why Many Attempts Beat One Perfect Try'
description: 'Ship a small, accurate answer today and let questions shape the next version. With a worked example on real survey data, and when not to start small.'
pubDate: 'Mar 30 2026'
updatedDate: 'Dec 30 2026'
heroImage: '/blog-crawl-walk-run.png'
difficulty: 'low'
tags: ['culture']
---

A common failure pattern in analytical work resembles high standards but functions as delay. The project that never ships because it is not quite ready. The analysis held in draft while one more data source is gathered. The report that could go out today but is held back because the visualization is not yet polished.

The outcome is consistent: work that does not land. The effort expended is real; the business impact is zero.

The operational alternative is crawl, walk, run: a staging framework for delivering analytical work in sequenced increments. The premise: **an incomplete-but-useful deliverable, shipped today, usually generates more business value than a complete one shipped months later.** There are exceptions, and they have [their own section](#when-not-to-crawl) below.

## What Crawl, Walk, Run Actually Means

The phrase is common in training and in project work. It applies anywhere you are trying to build engagement, with stakeholders, audiences, teams, or customers.

**Crawl** is the minimum viable version. It is small enough to ship today. It answers one question instead of five. It covers the most important thing and ignores everything else. A crawl deliverable is functional, honest about its limitations, and in front of actual users before it is fully formed.

**Walk** is the version that incorporates what you learned from the crawl. It is better because you now know things you did not know before: what stakeholders actually cared about, what the data actually shows, what questions the first version raised that need answering. Walk is a smarter crawl as well as a bigger one.

**Run** is where you are operating with enough feedback, trust, and domain knowledge to move fast and deliver high-confidence work. Run is not where you start. It is where accumulated crawls and walks take you.

The common mistake is attempting to start at run. Teams skip crawl and walk because those stages feel unpolished and unrepresentative of their best work. They iterate privately toward a complete version, rarely reach it, and forgo the engagement that would have been building the entire time.

## All Three Stages on Real Data

Take a question that a training manager might ask: which programming languages do developers want to use more than they use them today? The [Stack Overflow Developer Survey](https://survey.stackoverflow.co/2026) can answer it. Each year it asks developers which languages they have worked in extensively over the past year, and which they want to work in over the next.

**Crawl: one year, one subtraction.** In the 2026 survey, 18.0% had used Rust and 26.3% wanted to. That gap of +8.3 points is the largest of any language. JavaScript is at the other end: 62.0% had used it and 27.8% wanted to, a gap of −34.2. This version needs one file and one subtraction. It answers the question, and it ships with one line of caution: a negative gap does not mean that people dislike a language.

**Walk: the first question that comes back.** "Is Rust's lead growing?" Two more years of data say no:

| Rust | 2024 | 2025 | 2026 |
|---|---|---|---|
| Used it | 12.6% | 14.8% | 18.0% |
| Wanted it | 28.7% | 29.2% | 26.3% |
| Gap in points | +16.2 | +14.4 | +8.3 |

The headline survives, because Rust is still first. But the gap has halved in two years, mostly because more people now use the language.

**Run: the second question.** "Python is the language that most people want. Why is it fifth from the bottom?" The reader is right. In 2026, 33.4% wanted Python, more than any other language, yet its gap is −24.6. The cause is how people answer. On average they named 6.2 languages they had used and only 4.1 they wanted. So a popular language gets a large negative gap almost automatically.

Dividing instead of subtracting corrects for that. Across all languages, there are 65 "want it" answers for every 100 "used it" answers:

| Language | Gap in points | Wanted per 100 users |
|---|---|---|
| Rust | +8.3 | 146 |
| *All languages together* | | *65* |
| TypeScript | −16.3 | 63 |
| Python | −24.6 | 58 |
| JavaScript | −34.2 | 45 |
| PowerShell | −16.0 | 35 |

The chart shows the same thing for all 50 languages. The solid line is where as many people want a language as use it. The dashed line is the average:

![Scatter chart of 50 programming languages by the share who worked in each one and the share who want to. Rust, Go and Zig sit above the line where the two are equal. Python, SQL and JavaScript are far to the right, below the average line. PowerShell and PHP are the furthest below average for their size.](/charts/languages-used-vs-wanted-2026.png)

TypeScript and PowerShell have almost the same gap. Per user, TypeScript is close to average and PowerShell is the lowest of all 50 languages in the survey. This measure has a flaw of its own, because it flatters languages with very few users. So the run version shows both columns.

The crawl was not a mistake. Its numbers were right, its first place survived both later versions, and it told readers what a negative gap does not mean. What it could not do was predict the questions that would come back, and those are what made the later versions worth building.

*The questions are invented to show the pattern. The numbers are real: they are calculated from the published results of the Stack Overflow Developer Survey, Stack Exchange Inc., for [2024 to 2026](https://github.com/StackExchange/Survey/tree/main/packages/archive), used under the [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/). Gaps are calculated before rounding. The [project page](/projects/stackoverflow-monitoring/) has a longer table and the caveats.*

## Perfection Delays Engagement

"Perfect is the enemy of good" is usually deployed as a productivity argument. The more consequential framing is organizational: perfection is the enemy of **engagement**, and engagement is the prerequisite for analytical work to influence decisions.

In an analytical context, engagement means:

- Stakeholders who trust your outputs enough to act on them
- Audiences who come back because they found the last thing useful
- Collaborators who share early, because they know you will engage constructively
- Decision makers who pull you into problems early, because your track record earns you that access

None of this builds from a single polished deliverable. It accumulates through repeated interaction. Each piece of work, however incomplete, is a data point about reliability, capability, and whether subsequent outputs warrant attention.

A year of consistently shipping incomplete-but-useful work gives people twelve chances to respond. A year spent perfecting one deliverable gives them one.

```
Option A: 1 perfect deliverable after 12 months
  → 1 data point about your reliability
  → 1 chance for feedback
  → 1 opportunity to build trust

Option B: 1 imperfect deliverable per month for 12 months
  → 12 data points about your reliability
  → 12 rounds of feedback shaping your understanding
  → 12 compounding deposits in the trust account
  → each subsequent deliverable arrives with more context and more credibility
```

The engagement gap widens every month. By month twelve, Option B has an audience that has observed a full iteration cycle: learning, improvement, responsiveness. Option A has an audience meeting the work for the first time.

## Why the First Version Is Incomplete by Design

The crawl stage is intentionally incomplete. Incomplete is distinct from careless.

Careless work is inaccurate, misleading, or poorly considered. Incomplete work is accurate and honest but deliberately scoped. It addresses one question well and does not attempt more.

The crawl version must be incomplete because the information required to build the complete version does not yet exist. Which component the audience will actually use, which metric turns out to be the wrong one to track, which follow-up question the first analysis raises: none of this can be determined in advance. It only surfaces through exposure to actual stakeholders.

People are also worse at predicting what will help than they expect to be. Microsoft's Bing team tests its product ideas on live users. It [reported in 2013](https://blogs.bing.com/search-quality-insights/2013/08/08/large-scale-experimentation-at-bing) that fewer than a third of them improve the measure they were designed to improve. A [2020 paper](https://link.springer.com/content/pdf/10.1186/s13063-020-4084-y.pdf) by people who run such tests puts the failures at about two-thirds. These were ideas that professionals found promising enough to build. There is no reason to expect a first guess at a dashboard to do better.

Every shipped version is an experiment. Faster experiments accumulate decision-relevant information faster. A rough draft improved through real feedback operates on better information than a three-month refinement that has never encountered reality. The incomplete work that ships is not the failure mode: it is the primary source of the information required to get the next version right.

## When Not to Crawl

Starting small is a bet that a mistake will be cheap to fix. Sometimes it will not be. Do the slow version first when:

- **The number cannot be taken back.** A figure in a filing, a contract or a press release has to be right the first time.
- **The number will be copied.** Once a figure is in someone else's slides, your correction will not follow it there.
- **Someone will act on it at once and cannot undo it.** A list of accounts to close is not a draft.

Even where a crawl makes sense, one rule holds: **a crawl can be narrow, but it cannot be wrong.** Leave out regions, history and segments, and say so. Do not leave out the check that the total matches the source. People forgive a small answer. They are slower to forgive a wrong one, as [Trust and Time](/article/data-trust-and-time-the-real-currencies-of-roi/) explains.

## The Mechanics of Engagement

The crawl-walk-run framework works because engagement compounds with **frequency and improvement over time** instead of rising linearly with quality.

Stakeholders do not evaluate each piece of work in isolation. They build a model of the person producing the work: Is this person reliable? Do successive outputs improve? Do they incorporate feedback? Is continued attention warranted?

Frequent, improving work answers those questions faster than infrequent perfect work. The signal that matters most is not that an individual piece is impressive; it is that the practitioner ships regularly, incorporates feedback, and produces successive versions that improve on the prior ones.

The result is compound engagement. Early work reaches a small audience, which produces feedback, which improves the next iteration, which reaches a larger audience, which produces more feedback. Trust is built through repeated contact over time.

A single polished piece, followed by a long gap, followed by another polished piece, is two data points with a gap, which falls short of a track record.

## The Practical Application: Stage Everything

The crawl-walk-run principle is an operational method as much as a philosophy. Here is how it applies to common analytical work:

**Reports and dashboards:** Ship the core metric first. One number with context, delivered clearly. Let stakeholders use it before you add the secondary metrics, the trend lines, and the segmentation. Find out what they actually look at before you build the parts they will ignore.

**Analyses:** Publish the finding before you have answered every follow-up question. Frame the scope clearly. "This analysis looks at X; it does not yet address Y" is more useful than a three-month delay. The follow-up questions will be better because of the conversation the first version creates.

**Audience building:** Publish the idea before it is fully formed. A short, sharp post with one clear insight, published today, starts a conversation that a comprehensive guide in six months cannot. The guide will be better because of what the short post taught you.

**Team processes:** Implement the simple version first. The process that covers eighty percent of cases, described clearly and actually followed, is more valuable than the comprehensive framework that is too complex to adopt. Simplify, ship, iterate.

In every case the discipline is the same: **identify the minimum version that is accurate and useful, ship it, collect feedback, and iterate**.

## Work as Communication, Not Signaling

Crawl-walk-run requires treating each deliverable as a communication within an ongoing relationship rather than a statement of individual capability.

When work is treated as a capability signal, incomplete work becomes costly to release: a flawed deliverable implies a flawed practitioner. This is the mechanism by which standards become delay.

When work is treated as communication, the relevant question shifts from "does this represent my best output?" to "does this move the decision forward?" Incomplete work becomes a useful object to put in front of stakeholders whose feedback improves the next version. Feedback becomes input to the iteration rather than a verdict on the practitioner.

The crawl is the first move in a sequence, shipped specifically to generate the feedback required to build the second and third, rather than a rough draft released apologetically.

## Volume Drives Quality

The condensed form: **many honest attempts teach you more than one polished attempt**.

This is not an argument that quality is irrelevant. It is an argument that quality emerges from iteration. The path to high-quality work runs through a sequence of incomplete versions refined by real feedback. Attempts to produce high-quality work in isolation, before that process has run, take significantly longer and miss information that only stakeholder exposure can reveal.

Crawl delivers the first data point and starts the feedback loop.
Walk delivers the improved version informed by what the crawl surfaced.
Run delivers the high-confidence version that is only possible after the first two.

Run cannot be reached directly. Engagement does not begin after the practitioner feels ready to operate at the run stage: it begins at the crawl.

## Related Articles

- **[Low Hanging Fruit Reduces Risk and Builds the Expertise to Climb Higher](/article/low-hanging-fruit-reduces-risk-and-builds-expertise/)**: The risk math behind starting small and iterating toward more complex analytical work.
- **[Not Everyone Is a Data Analyst](/article/not-everyone-is-a-data-analyst/)**: Designing deliverables for the audience you are actually building engagement with.
- **[KPIs Are a Cultural Change, Not a Dashboard Project](/article/kpis-are-a-cultural-change/)**: Why the crawl-walk-run principle applies to data culture as much as individual deliverables.
