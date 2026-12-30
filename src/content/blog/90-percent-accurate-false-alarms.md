---
title: '90% Accurate and Wrong 11 Times Out of 12'
description: 'A model can be right 90% of the time and still raise alerts that are wrong 11 times out of 12. The model is not broken. The event is rare. Here is the arithmetic to do before launch, and what to change when it comes out badly.'
pubDate: 'Dec 30 2026'
heroImage: '/blog-false-alarms.png'
difficulty: 'low'
tags: ['analysis']
---

A model predicts which devices will fail in the next week. It is right 90% of the time. The number goes on a slide, the room nods, and the alerts go live.

Then the technicians start checking them. The first alert is a healthy device. So is the second. By the time a real one arrives, nobody is looking.

Nobody lied about the 90%. It was the answer to a question the technicians never asked.

---

## The Arithmetic

Take a hypothetical fleet of 10,000 devices, where 100 of them (1%) will fail this week. The model is right 90% of the time in both directions: it flags 90% of the devices about to fail, and it stays quiet on 90% of the healthy ones.

| | About to fail | Healthy | Total |
|---|---|---|---|
| **Alert** | 90 | 990 | **1,080** |
| **No alert** | 10 | 8,910 | 8,920 |
| **Total** | 100 | 9,900 | 10,000 |

The model raises 1,080 alerts, and 90 of them are real. The other 990 are healthy devices. That is 11 wrong alerts out of every 12.

The slide is still correct. The model made the right call on 90 failing devices and 8,910 healthy ones, which is 9,000 out of 10,000.

The two numbers answer different questions:

- **The slide:** how often is the model right about a device?
- **The technician:** when the model raises an alert, how often is it right?

The gap comes from how rare failures are. Healthy devices outnumber failing ones 99 to 1, so a small share of the healthy group is far bigger than a large share of the failing one.

## Accuracy Rewards Silence

Now consider a model that never raises an alert. It is right about all 9,900 healthy devices and wrong about 100, so it is **99% accurate**. It beats the first model by nine points and catches nothing.

When the event is rare, accuracy mostly measures how good a model is at saying "nothing is wrong." Ask for these three numbers instead:

| Number | Question it answers | In this example |
|---|---|---|
| **Recall** | Of the real failures, how many were caught? | 90 of 100 (90%) |
| **False alarm rate** | Of the healthy devices, how many were flagged? | 990 of 9,900 (10%) |
| **Precision** | Of the alerts, how many were real? | 90 of 1,080 (8.3%) |

The first two describe the model. The third describes the model *in a particular place*, because it depends on how common the problem is there. It is also the only one the person receiving the alert ever experiences.

## The Same Model in Different Places

Keep the model exactly as it is and change only how common failure is:

| Share of devices about to fail | Alerts per 10,000 | Real alerts | Precision |
|---|---|---|---|
| 50% | 5,000 | 4,500 | 90% |
| 20% | 2,600 | 1,800 | 69% |
| 10% | 1,800 | 900 | 50% |
| 5% | 1,400 | 450 | 32% |
| 1% | 1,080 | 90 | 8.3% |
| 0.1% | 1,008 | 9 | 0.9% |

The top row is a trap. Rare events are hard to learn from, so it is common to train on a balanced sample, half failures and half healthy. That can be reasonable for training. But if the *test* data is balanced too, the report says 90% precision, and production delivers 8.3%.

Test on the mix the model will meet in real life. If it was tested on anything else, the precision in the report belongs to a different fleet.

## Catching More Is the Wrong Lever

The instinct is to build a better model, and "better" usually means catching more failures. Here is what that buys at a 1% failure rate:

| Change | Alerts | Real alerts | Precision |
|---|---|---|---|
| Starting point | 1,080 | 90 | 8.3% |
| Catch every single failure | 1,090 | 100 | 9.2% |
| Cut the false alarm rate from 10% to 5% | 585 | 90 | 15.4% |
| Cut it to 1% | 189 | 90 | 47.6% |
| Cut it to 0.1% | 100 | 90 | 90% |

Perfect recall barely moves precision. The false alarms come from the healthy group, so that is where the work is. For a rare event, a false alarm rate that sounds excellent (1%) still means just over half the alerts are wrong.

---

## What False Alarms Cost

Hospitals have measured this.

In 2013 the Joint Commission, which accredits US hospitals, published a [Sentinel Event Alert on medical device alarms](https://digitalassets.jointcommission.org/api/public/content/f65e5c9df2b94000a99445e0a7877007). Its database held 98 alarm-related events reported between January 2009 and June 2012, and 80 of them ended in death. The most common contributing factor was **alarm fatigue**: staff hear so many alarms that they stop responding to them. The alert estimated that 85% to 99% of alarm signals need no clinical intervention. (Reporting is voluntary, so the 98 events show that the problem is real, not how often it happens.)

A [2014 study of intensive care units at UCSF](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0110274) checked 12,671 heart-rhythm alarms by hand and found that 88.8% were false. That is about eight in nine, not far from the hypothetical fleet above.

Those clinicians weren't careless. When almost every alarm turns out to be nothing, ignoring alarms is what the job teaches.

The stakes are lower in a data team, but the mechanism is the same. Suppose a warehouse runs 400 data quality checks a night, and each has a 1% chance of failing for no good reason. That is four false alarms on an average night. If the checks fail independently, about 98% of nights have at least one. Sooner or later someone mutes the channel, and the real failure arrives in a muted channel.

<!-- TODO(michael): EXPERIENCE — An alert or model output that people stopped trusting because too many were wrong (device telemetry, pipeline checks, anything). Roughly what share were real, how did you find out people had stopped looking, and what changed? -->

## First, the Strongest Objection: Misses Can Cost More

The case for shipping the 8.3% model is simple. If a missed failure is expensive and a check is cheap, eleven wasted checks are a bargain.

That is correct, and the break-even is easy to find. At one real alert in twelve, acting on every alert pays off when **preventing one failure is worth more than twelve checks**. Say a remote check costs $50, and finding a real fault prevents a $5,000 outage. Twelve checks cost $600 and save $5,000. Ship it.

So low precision doesn't disqualify a model. But that calculation makes two assumptions, and both tend to fail:

1. **The twelfth check is as careful as the first.** The hospital evidence says otherwise. Attention wears out, and the arithmetic has no line for that.
2. **Someone has time for all of them.** 1,080 alerts means 1,080 checks. A team that can do 100 a week will skip 980, and it will choose which ones without the model's help.

The useful question is therefore not "is this model accurate enough?" It is: **how many alerts can this team act on, and which ones should they be?**

---

## Six Fixes, Roughly Cheapest First

### 1. Do the arithmetic before launch

Four inputs, one minute:

```python
def alert_math(n, base_rate, recall, false_alarm_rate):
    """What an alert looks like from the receiving end."""
    real = n * base_rate * recall
    false = n * (1 - base_rate) * false_alarm_rate
    return {
        "alerts": round(real + false),
        "real": round(real),
        "precision": round(real / (real + false), 3),
    }

print(alert_math(n=10_000, base_rate=0.01, recall=0.90, false_alarm_rate=0.10))
# {'alerts': 1080, 'real': 90, 'precision': 0.083}
```

The base rate is the input people skip, and it is the one that matters most. Maintenance records or last year's incident count will usually give a rough figure, and rough is enough to tell 10% from 1%.

### 2. Set the cutoff by capacity

Most models produce a score, and someone picks the cutoff that turns the score into an alert. A default such as 0.5 knows nothing about the team on the other end. Rank by score instead, and see what each possible alert count buys:

```python
import pandas as pd

def alert_budget(scored, sizes=(1080, 500, 200, 100, 50)):
    """scored: one row per device, with a model `score` and whether it `failed` (0 or 1)."""
    ranked = scored.sort_values("score", ascending=False)["failed"]
    return pd.DataFrame([
        {
            "alerts": k,
            "real": ranked.head(k).sum(),
            "precision": ranked.head(k).mean(),
            "recall": ranked.head(k).sum() / ranked.sum(),
        }
        for k in sizes
    ])
```

Here is the result on simulated scores, built so that one cutoff reproduces the 90/90 model above and averaged over 2,000 runs:

| Alerts sent | Real alerts | Precision | Failures caught |
|---|---|---|---|
| 1,080 | 90 | 8% | 90% |
| 500 | 80 | 16% | 80% |
| 200 | 64 | 32% | 64% |
| 100 | 50 | 50% | 50% |
| 50 | 35 | 69% | 35% |

The model is the same in every row. Only the cutoff moved, and one alert in twelve became one in two.

It isn't free. At 100 alerts, half the failures arrive with no warning. Say that out loud, in writing, before launch. Fifty failures caught by people who trust the alert is usually better than ninety buried in a list nobody finishes, but the owner of the operation should make that trade, not the person who trained the model.

### 3. Ask only when trouble is already suspected

The table of base rates works in both directions. If rarity ruins precision, ask the question where the problem isn't rare.

The [device downtime system at Becton Dickinson](/article/bd-mpar-aws-device-downtime/) is a good example of the shape. Its diagnosis starts when a technician is assigned to a work order, not when a model scans the fleet and raises its hand. The case study doesn't describe this as a precision decision, but it has that effect: a device with an open work order is far more likely to have something wrong with it than one picked at random.

The same move works elsewhere. Score the transactions that already broke a rule. Score the customers who already called to complain.

### 4. Make a wrong alert cheaper

A false alarm that sends a truck is expensive. The same false alarm as one extra line on a visit that was happening anyway costs a few minutes.

The BD system's second function fits this shape. It lists preventive work the technician can do while already on site. If one of those suggestions turns out to be unnecessary, nobody made a trip for it.

Match the channel to the precision. Interrupt people for alerts that are usually right. Put the rest in a daily list.

### 5. Require a second, different signal

If two independent checks each perform at 90/90 and an alert needs both, the fleet above gets 180 alerts, 81 of them real. Precision goes from 8.3% to 45%, and recall drops from 90% to 81%.

The word doing the work is *independent*. Two readings from the same faulty sensor will agree with each other and both be wrong. A temperature reading and an error log are closer to two opinions. Expect less than 45% in practice, because real signals usually overlap.

### 6. Record what happened to every alert

Precision at launch is an estimate. Precision in production is a fact, but only if someone writes it down:

```sql
CREATE TABLE alert_log (
    alert_id   INTEGER PRIMARY KEY,
    device_id  TEXT,
    raised_at  TIMESTAMP,
    score      DOUBLE,
    outcome    TEXT   -- 'real', 'false', or NULL if nobody checked
);

SELECT
    date_trunc('week', raised_at) AS week,
    COUNT(*)                      AS alerts,
    COUNT(outcome)                AS checked,
    AVG(CASE outcome WHEN 'real' THEN 1.0 WHEN 'false' THEN 0.0 END) AS precision
FROM alert_log
GROUP BY 1
ORDER BY 1;
```

Precision is the obvious column to watch. `checked` is the more important one. If alerts hold steady while `checked` falls, people have stopped looking, and you have found out from a query instead of from an outage.

One caution: if people only check the alerts that look serious, the measured precision will be too high. Check a small random sample of the ignored ones as well.

---

## The Low Hanging Fruit

Pick one alert your team already receives, and answer three questions about last month:

1. How many times did it fire?
2. How many of those were real?
3. How many did somebody look at?

If nobody can answer the second question, start there. If the third number is much smaller than the first, the alert has already failed, whatever its accuracy says.

And the next time a slide says a model is 90% accurate, ask how rare the event is. That one number decides whether the alerts will be worth reading.

## Related Articles

- **[Dashboards Are Waiting Rooms](/article/dashboards-are-waiting-rooms/)**: The case for replacing dashboards with alerts and automation. This article is the check to run before you do.
- **[The Gas Gauge Is the Hardest Chart to Build](/article/gas-gauges-and-kpi-mastery/)**: How to agree on where red starts, which is the same problem as choosing a cutoff.
- **[How BD Used AWS to Stop Guessing When Medical Devices Would Fail](/article/bd-mpar-aws-device-downtime/)**: The system behind fixes 3 and 4.
- **[Call Your Shot](/article/call-your-shot-feedback-loops/)**: Writing down the precision you expect before launch, so there is something to compare the log against.
