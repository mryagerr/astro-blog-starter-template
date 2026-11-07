---
title: 'Align Data to the Process You Have, Not the One You Wish You Had'
description: 'A new dashboard plus a new meeting is a new process, and new processes have to win attention from work people are already graded on. Putting data inside a process that already has an owner, a cadence, and consequences is cheaper, faster, and far more likely to change a decision. Here is when to align, when a net new process is actually justified, and how to tell the difference.'
pubDate: 'Nov 07 2026'
heroImage: '/blog-align-existing-process.png'
difficulty: 'low'
tags: ['culture']
---

*Illustrative example:* a customer success organization keeps getting surprised by churn. The data team builds a customer health score from product usage, support tickets, and billing history. It is a good model. Back-tested against the last four quarters, the accounts it flagged as high risk churned at several times the rate of the rest.

To roll it out, the team builds a **Customer Health dashboard** and sets up a **weekly Health Review** meeting where customer success managers walk through red accounts. Week one, everyone attends. Week three, half the managers send their regrets because the meeting collides with quarter-end renewals. Week six, the meeting is cancelled "until things calm down." Things never calm down. The dashboard's view count trends to zero. Two quarters later, a VP asks why the company paid for a churn model that didn't reduce churn.

Now replay it differently. The same managers already run a **Monday renewal call**: a spreadsheet of accounts renewing in the next 90 days, sorted by renewal date, walked through line by line. That meeting has never been cancelled, because renewals are how the managers are paid. The data team adds one column to that spreadsheet, the health score, and changes the default sort from renewal date to health score within each month.

No new meeting. No new dashboard. No training. The first Monday, a manager asks why a large account she thought was safe is sitting at the top of the list. The answer is that its daily active users fell by half after a reorg on the customer's side. She calls the customer that afternoon.

Same model, same data, same people. The only difference is where the number lived.

## The Thesis

> **Data that sits inside an existing process inherits that process's owner, cadence, and consequences. Data that requires a new process has to build all three from scratch, while competing with the processes people are already graded on.**

That is the whole argument. Everything below is either a defense of it, a limit on it, or a method for applying it.

## First, the Strongest Objection: "Don't Automate, Obliterate"

The case against this article was made in 1990 by Michael Hammer in the *Harvard Business Review*, in a piece titled "Reengineering Work: Don't Automate, Obliterate." His argument: companies were spending heavily on information technology and getting little back because they used it to speed up processes that should not have existed. Hammer's examples included Ford's accounts payable department, which reportedly employed around 500 people largely to reconcile purchase orders, receiving documents, and invoices that disagreed with each other. The fix was not a faster reconciliation tool. It was eliminating the invoice-matching step by paying on receipt of goods against the purchase order.

Apply that to data and it stings. If you align a churn score to the Monday renewal call, you have made a bad process slightly better and harder to kill. Maybe the right answer is that customer success should not be reviewing accounts by renewal date at all. Maybe the whole rhythm should change. "Align to what exists" can be a polite way of saying "never question anything."

The objection is correct about one thing and wrong about another.

It is correct that **aligning data to a broken process launders the brokenness**. If the existing process is the defect, adding a column to it is lipstick.

It is wrong to conclude that the alternative is a net new process designed by the data team. Hammer's reengineering was led by the people who owned the business outcome, with executive authority to tear down the old process. A data team building a dashboard and a meeting has neither. When a data team "reengineers" by launching a parallel process, the old process does not get obliterated. It keeps running, because it is the one tied to paychecks, and the new one quietly dies.

So the real choice is rarely "align vs. reengineer." It is usually "align vs. build something nobody owns." Reengineering is a legitimate option, but it is a business decision with an executive sponsor, not a data deliverable. More on where that line is below.

## Why Net New Processes Fail

A net new process has to solve five problems that an existing process has already solved. Most fail on at least one.

### 1. Attention is already allocated

Every person you are trying to reach already has a full calendar and a set of recurring obligations. A new process does not slot into empty space. It displaces something. When it collides with something the person is evaluated on (closing the quarter, hitting renewals, shipping the release), the new process loses. Every time.

### 2. Nobody owns it

The data team can build the dashboard, but it cannot own the decision. If the data team runs the review meeting, the business sees it as the data team's meeting, which means it is optional. If nobody from the business owns it, nobody escalates when it gets skipped.

### 3. It has no consequence

Existing processes are load-bearing because something happens when they are skipped. Payroll is late. A customer churns. A regulator asks questions. A new process has no history of consequences. Skipping it for a week costs nothing visible, so it gets skipped.

### 4. It duplicates the real process

The renewal call still happens. The ops review still happens. Now there are two places to look at the same accounts, with two different sort orders and possibly two different numbers. When they disagree, people trust the one they've used for years. The new process becomes a shadow system that the real process ignores.

### 5. Status quo bias is real, and it is not irrational

William Samuelson and Richard Zeckhauser documented status quo bias in 1988 in the *Journal of Risk and Uncertainty*: given a choice, people disproportionately stick with the current option even when an alternative is objectively comparable or better. It is tempting to treat this as a flaw to overcome. In organizations it is often rational. The current process has known failure modes and a known cost. Your new one has neither. People are discounting your promise by the number of past promises that didn't pan out.

You can fight that bias, or you can stop asking people to switch.

## What an Existing Process Gives You for Free

| What a process needs | Net new process | Existing process |
|---|---|---|
| **Owner** | Has to be recruited, usually from someone who is already busy | Already exists, and is already accountable for the outcome |
| **Cadence** | Has to be invented and defended on the calendar | Already on the calendar, already protected |
| **Decision point** | Hypothetical: "people will use this to decide…" | Real: a specific moment where someone already chooses between options |
| **Consequence** | None yet | Already tied to targets, pay, or compliance |
| **Vocabulary** | New terms that need to be explained | Existing terms everyone already uses |
| **Feedback loop** | Has to be designed | Outcomes already get reported back through the same channel |
| **Budget and headcount** | Has to be justified | Already funded |

The column on the right is a pile of organizational capital that someone else spent years building. Aligning data to it lets you borrow that capital. Building a net new process means raising your own, from scratch, with a pitch deck.

This is the same logic behind the HTML design principle the W3C called "Pave the Cowpaths": when people already have a way of doing something, formalize and improve that path instead of inventing a new one. The cowpath shows you where people actually walk. Paving it is cheaper than building a road and hoping they use it.

## Find the Process Where the Decision Already Happens

The method starts by ignoring the data entirely. Start with the decision you want to influence and ask where it is made today.

Five questions, in order:

1. **What decision should this data change?** Name it in one sentence. "Which accounts get a proactive call this week." Not "improve visibility into customer health."
2. **Who makes that decision today?** A role, then a name.
3. **When do they make it?** A meeting, a ticket queue, a morning routine, a monthly close step.
4. **What are they looking at when they make it?** A spreadsheet, a CRM view, a slide in the ops review deck, an email, their own memory.
5. **What happens if they get it wrong?** This tells you whether the process has teeth.

If you can answer all five, you have found the process. If you can't answer questions 2 through 4, there may be no process, and that changes the conversation (see "When Net New Is Justified").

Two warnings.

**Map the process people actually follow, not the documented one.** The standard operating procedure says managers review the CRM pipeline view. In reality, three of them export it to Excel on Sunday night and work from their own copy. If you put the score in the CRM view, the people who most need it will never see it. Ask to watch someone do the work once. Shadowing a single real meeting is worth more than reading the process documentation.

**Look for the spreadsheet.** In most organizations, the real process runs through a spreadsheet somebody maintains by hand. That spreadsheet is the most honest map of the decision you'll find. Its columns are the inputs that matter to the person making the decision. Its sort order is their priority logic. Its manual steps are your [low hanging fruit](/article/low-hanging-fruit-reduces-risk-and-builds-expertise/).

## How to Align: Five Patterns

### 1. Put the number where the eyes already are

Add a field to the record people already open. A column in the existing spreadsheet. A field on the CRM account page. A line in the ops review deck that already gets presented. A tag on the ticket in the queue that already gets worked.

If the decision happens in a CRM, this usually means writing data back from the warehouse into the operational tool. That pattern is often called reverse ETL, and there are vendors built for it, but for one field on one object a scheduled script against the tool's API is often enough. The principle matters more than the tooling: the data goes to the decision, not the other way around.

### 2. Match the process's grain and cadence

The renewal sheet has one row per account per renewal date. If your model outputs one row per account per day, it doesn't fit. Shape the output to the process, not the process to the output.

```sql
-- The process: a Monday renewal call over accounts renewing in the next 90 days.
-- One row per account per upcoming renewal. Score as of the Monday it is reviewed.
SELECT
    r.account_id,
    r.account_name,
    r.renewal_date,
    r.arr,
    h.health_score,
    h.top_risk_driver          -- one plain-language reason, not a feature vector
FROM renewals AS r
LEFT JOIN account_health_daily AS h
    ON  h.account_id = r.account_id
    AND h.score_date = date_trunc('week', current_date)   -- Monday's snapshot
WHERE r.renewal_date BETWEEN current_date AND current_date + INTERVAL 90 DAY
ORDER BY date_trunc('month', r.renewal_date), h.health_score ASC NULLS LAST;
```

Three choices in that query are about the process, not the model. The score is frozen at the Monday snapshot, so the number in the meeting matches the number in the sheet all week. Each row carries a single plain-language risk driver because a manager on a call needs a reason, not a SHAP plot. And the sort keeps the existing month grouping the team is used to, changing only the order within each month.

### 3. Use the process's vocabulary

If the team says "at-risk renewal," don't call it a "churn propensity decile." If finance closes the books on "booked revenue," don't introduce "recognized ARR delta" in their close checklist. Every new term is a small new process: someone has to learn it, explain it, and defend it. Rename your output to fit their language. The model doesn't care what it's called.

### 4. Replace a manual step before adding a new one

The fastest way into an existing process is to remove work from it. If an analyst spends Monday morning copying numbers from three systems into the ops review deck, automate that first. You have now earned a place in the process, the owner has a reason to trust you, and you've proven your data matches what they used to assemble by hand. That's the foundation for adding something new later. This is [crawl, walk, run](/article/crawl-walk-run-building-engagement/) applied to adoption.

### 5. Let the process's existing feedback loop grade your data

Existing processes already report outcomes. Renewals close or they don't. Incidents get resolved or escalated. Use that. If the accounts your score flagged are the ones that actually churned, the renewal team will notice without a model performance dashboard. If they aren't, the team will tell you, quickly and bluntly, in the meeting where the number is shown. That bluntness is a feature: it's free model monitoring, delivered by the people best placed to spot a bad call.

<!-- TODO(michael): EXPERIENCE — A time you put data into an existing process (a meeting, spreadsheet, ticket queue, or CRM field) instead of building something new, or the reverse: a new dashboard or review that died. What was the process, and what happened to adoption? -->

## When Net New Is Justified

Alignment is the default, not a law. A net new process is warranted when at least one of these is true:

| Condition | Why alignment fails | Example |
|---|---|---|
| **No process exists for a decision that must be made** | There is nothing to align to | A company starts selling in a new region and nobody owns regional pricing yet |
| **The existing process is demonstrably the defect** | Aligning to it locks the defect in | Hammer's case: matching invoices was the waste; better matching data would have entrenched it |
| **An external requirement mandates a specific process** | The process shape is not negotiable | A regulator requires a documented, periodic review with a specific sign-off |
| **The existing process runs at the wrong cadence for the decision** | Data arrives too late to matter | A quarterly business review cannot catch fraud that compounds daily |

Note what is not on the list: "the existing process is old," "the existing process uses Excel," and "our dashboard is better." Those are aesthetic preferences, not justifications.

Even when a new process is justified, three rules improve its odds:

1. **Get a business owner before you build.** If no one outside the data team will put their name on it, you are building the waiting room described in [Dashboards Are Waiting Rooms](/article/dashboards-are-waiting-rooms/). Stop.
2. **Retire something.** A new process that adds load without removing any is a tax. Ask what it replaces. If the answer is "nothing," expect attendance to decay at the rate of the owner's next crunch.
3. **Piggyback on an existing cadence.** If the new review can be fifteen minutes at the end of an existing weekly meeting, it inherits the attendance of that meeting. A standalone meeting has to earn its own.

## Common Failure Modes

**The "alignment" that is really a new process in disguise.** The data team adds a link to its dashboard in the agenda of the existing meeting. That is not alignment. The number still lives somewhere else, and the meeting still has to leave its own artifact to see it. Alignment means the number appears in the thing people are already looking at.

**Aligning to the documented process instead of the real one.** Covered above, but it's the most common failure, so it bears repeating. The SOP describes how the process was supposed to work the year it was written.

**Overloading the process.** One column, well chosen, gets used. Twelve columns get hidden. An existing process has a fixed attention budget. Spend it on the one number that changes the decision, and resist adding everything the model can produce.

**Assuming the owner wants your help.** Process owners are accountable for an outcome, and anything that touches their process is a risk to that outcome. Ask before editing their spreadsheet. Ship the column as an optional addition first, side by side with what they had. Let them decide when to change the sort.

**Forgetting that aligned data still decays.** Living inside an existing process protects a number from being ignored. It does not protect it from [drifting](/article/data-product-decay/). A score in a CRM field that nobody maintains will be confidently wrong in front of the people who trust it most. Embedding a number in a process makes it more trusted, which makes it more dangerous when it breaks. Put monitoring on anything you write back into an operational system.

## The Short Version

- Start from the decision, not the data. Find who makes it, when, and what they look at.
- Put the number in that place, at that grain, in that vocabulary.
- Earn your place by removing manual work before adding new information.
- Let the process's existing outcomes grade your data.
- Build a net new process only when there is nothing to align to, the existing process is the defect, an external rule requires it, or the cadence is wrong. Even then, get an owner and retire something.

The most effective data work rarely looks like a launch. It looks like a column that appeared in a spreadsheet one Monday, and a manager who made a phone call she wouldn't have made the week before.
