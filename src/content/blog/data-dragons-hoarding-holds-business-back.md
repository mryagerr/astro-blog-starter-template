---
title: 'Data Dragons: Why Hoarding Data Holds the Business Back'
description: 'A dragon sleeps on a mountain of gold and never spends a coin. Plenty of data teams run the same way: everything collected, everything guarded, nothing used. A story about what a hoard actually costs, and how to tell guarding apart from hoarding.'
pubDate: 'Dec 14 2026'
heroImage: '/blog-data-dragon.png'
difficulty: 'low'
tags: ['culture']
---

*Illustrative example. The company, people, and numbers below are made up. The pattern is not.*

Brightwater Supply was a regional distributor with a few hundred employees, three warehouses, and one data warehouse. The data warehouse belonged to Gordon.

Gordon had built it himself, eleven years earlier, when nobody else at Brightwater knew what a foreign key was. He had pulled in the ERP, then the warehouse management system, then the CRM, then the telematics feed from the delivery trucks, then the web analytics, then the supplier portal. Every source the company had ever paid for ended up in Gordon's warehouse sooner or later.

Nobody could argue with the collection. It was a real accomplishment. Brightwater had more history on its customers, routes, and suppliers than any competitor its size.

The trouble was that almost nobody else could touch it.

## The Hoard

Gordon did not think of himself as a dragon. He thought of himself as careful.

Access to the warehouse required a request form. The form went to Gordon. Gordon wanted to know what the data was for, who would see it, and whether the requester understood the difference between `ship_date` and `invoice_date`. Most of them did not, which, to be fair, was a reasonable thing to worry about.

So Gordon said "not yet" a lot. He offered to pull the numbers himself instead. He was good at it. He was also one person, and the queue in front of him was eleven weeks long.

Ask any dragon what the gold is for and you will get a confused look. The gold is for *having*. Gordon's warehouse had the same logic. The data was valuable, so it had to be protected; it was protected, so it could not be used; it could not be used, so nobody ever found out what it was worth. The hoard justified itself in a circle.

Here is what the hoard looked like from the outside:

| What Brightwater had | What Brightwater used |
|---|---|
| Eleven years of order history | A monthly revenue report |
| GPS pings from every truck, every 30 seconds | Nothing; the table had never been queried outside of Gordon's load jobs |
| Supplier lead times by SKU | One spreadsheet in purchasing, updated by hand |
| Web session data | A traffic chart in marketing's slide deck |
| Customer service tickets with reason codes | A count of tickets per week |

The left column cost money every month in storage, licensing, and Gordon's salary. The right column was all the business got back.

## The Villagers Build Their Own Hoards

Dragons create a predictable response in the villages around the mountain: people stop asking and start improvising.

The operations manager, Priya, needed to know which routes were consistently late. She filed a request. Eight weeks later she had not heard back, so she asked each driver to log their delivery times in a shared spreadsheet. Compliance was about 60%. The spreadsheet was wrong in ways nobody could measure, and it became the source of truth for routing decisions anyway, because it was the only truth on offer.

Purchasing built its own Access database of supplier performance. Sales exported CRM reports into Excel every Monday and kept a folder of them going back four years. Marketing paid for a separate analytics tool that duplicated half of what was already in the warehouse.

Within two years Brightwater had one large, well-guarded hoard and a dozen small, unguarded ones. This is the part dragons never see coming. **Locking data up does not stop people from needing it. It just guarantees they will get it somewhere worse.** The shadow copies had no access controls, no lineage, and no definitions. A sales export with customer contact details sat on a shared drive that the entire company could open, which was a bigger security problem than anything Gordon's request form had ever prevented.

The guard created the very risk it was meant to prevent.

## The Cost Nobody Booked

None of this showed up on a financial statement. That is what makes data hoarding so durable: the costs are all opportunity costs, and nobody books opportunity costs.

Consider what the hoard was quietly costing Brightwater:

**Decisions made on worse data.** Priya's route changes were based on a spreadsheet with 40% missing entries. The truck telematics table had every stop, every delay, and every idle minute. It answered her question precisely. She did not know it existed.

**Duplicated spend.** Marketing's analytics subscription paid for data Brightwater already owned. Purchasing spent roughly a day a week maintaining a database that could have been a query.

**Slow reactions.** When a competitor started offering guaranteed next-day delivery in Brightwater's densest zip codes, leadership asked whether Brightwater could match it. The answer was sitting in the route history. It took Gordon five weeks to produce it, because he had to fit it in between the monthly close and an audit request. By then the competitor had signed two of Brightwater's largest accounts.

**Talent that left.** Brightwater hired a junior analyst, Marcus, who spent his first four months waiting for warehouse access and building pivot tables out of other people's exports. He left after nine months for a company where he could write SQL on day one. His exit interview said so in plain language. Nobody read it.

None of these costs were dramatic on their own. Together they meant Brightwater was paying for a first-class data asset and getting second-class decisions.

## The Dragon Leaves the Mountain

The story did not end with a hero slaying the dragon. It ended the way these stories usually do in real companies: the dragon left.

Gordon took a job at a larger firm. He gave three weeks' notice and spent them trying to document eleven years of tribal knowledge. He got through maybe a fifth of it.

What Brightwater discovered after he was gone was worse than the access problem. Because only one person had ever used the warehouse, only one person had ever *checked* it. Two of the load jobs had been silently failing for months. A customer dimension had duplicate keys that Gordon had always corrected by hand in his queries, but never in the table. Half the column names were abbreviations nobody else could decode.

A hoard that nobody touches is a hoard that nobody inspects. Data quality problems are found by people using data. Remove the users and you remove the immune system.

This is the final irony of hoarding: Gordon locked the warehouse down to protect its quality, and the lockdown is exactly what let the quality rot. [Trusted datasets are built through use](/article/trusted-datasets-build-engagement/), not through protection.

## First, the Strongest Objection: Some Gold Should Be Guarded

The case for Gordon deserves a fair hearing, because he was not simply wrong.

Some data genuinely should not be widely accessible. Customer personal information, payroll, health data, payment card data, anything covered by regulation or contract. A data breach is a real, expensive, reputation-damaging event, and an analyst who joins the wrong tables and emails the output to a vendor can cause one. Gordon's instinct that open access creates risk was correct.

He was also right that untrained users produce bad numbers. If sales and finance each calculate revenue differently because nobody explained `ship_date` versus `invoice_date`, the company ends up with two revenue figures and a meeting about which one is real. That is a real cost, and it is the cost Gordon was trying to avoid.

So the argument is not "open everything." The argument is that **guarding and hoarding are different things**, and most dragons have convinced themselves they are doing the first while actually doing the second.

| Guarding | Hoarding |
|---|---|
| Restricts the specific columns and rows that are sensitive | Restricts everything because some of it is sensitive |
| Access rules are written down and applied the same way to everyone | Access depends on whether the gatekeeper approves of you |
| Requests have a turnaround time measured in days | Requests sit in a queue measured in months |
| Definitions are published so others can use the data correctly | Definitions live in one person's head |
| Success is measured by how much the data gets used safely | Success is measured by how few incidents occur, which is easiest to achieve by allowing no use at all |
| The guard can go on vacation and nothing stops | The business stalls when the gatekeeper is out |

The last row in that table is the cleanest test. If the business cannot use its data when one person is unavailable, that is not governance. That is a single point of failure with a job title.

## How to Tell If Your Company Has a Dragon

Dragons are rarely villains. They are usually the most competent data person in the building, who was there first and never got help. Look for the symptoms, not the person:

- **The request queue is longer than the decision cycle.** If answers arrive after the decision has been made, the data might as well not exist.
- **Shadow spreadsheets are everywhere.** Every team has its own export, its own Access database, its own copy. Each one is evidence that the official path failed someone.
- **Nobody outside the data team can name the tables.** Not query them, just name them. If people do not know what data the company owns, they cannot ask good questions about it.
- **The bus factor is one.** If one person's departure would leave the warehouse undocumented, you are already carrying the risk; you just haven't paid it yet.
- **Storage grows and usage doesn't.** Data that is collected but never queried is pure cost. Most warehouses can report which tables were read in the last 90 days. Run that report. The result is usually humbling.
- **"Let me pull that for you" is the default answer.** Helpful in the moment. Corrosive over time, because it teaches the organization that data is something you request, not something you use.

## Turning the Hoard Into Currency

A dragon's gold does nothing until it circulates. The same is true of data. Getting there does not require a reorganization or a new platform. It requires a handful of deliberate changes.

**1. Classify, then open by default.** Sort the data into tiers: public inside the company, restricted, and sensitive. Most of it will land in the first tier. Order counts, route times, SKU lead times, and ticket reason codes are not secrets. Open that tier to anyone with a business reason, and spend the guarding effort on the small slice that actually needs it.

**2. Mask instead of blocking.** A route analysis does not need customer names. A churn analysis does not need home addresses. Views that hash or drop sensitive columns let people use the 95% of a table that is harmless without exposing the 5% that isn't.

**3. Publish the definitions.** The real reason Gordon did not trust anyone else with the data was that the meaning of each column lived in his head. Write it down. A short data dictionary, even a shared document, converts tribal knowledge into an asset the company actually owns. (For more on keeping definitions consistent across teams, see [ontology vs. semantic layer](/article/ontology-vs-semantic-layer/).)

**4. Put a clock on access requests.** Set a turnaround target, measured in days, and track it. If it is routinely missed, that is a staffing problem to raise with leadership, not a reason to keep saying "not yet."

**5. Build a few trusted datasets and let people loose on them.** Pick the three or four questions the business asks most often. Build clean, documented tables that answer them. Give the operations, sales, and purchasing teams direct read access. Most of the shadow spreadsheets will die on their own within a quarter, because the official version is now easier than the improvised one.

**6. Measure the guard by usage, not by silence.** A data team that has never had an incident because nobody uses the data has not succeeded. Track how many people query the warehouse, how many decisions cite it, and how many shadow copies have been retired. Those are the numbers that tell you whether the gold is circulating.

**7. Make the dragon a teacher.** The Gordons of the world have something valuable that no tool replaces: they know where every coin is and what it is worth. The best use of that knowledge is not gatekeeping. It is training the next five people to use the data correctly, so the company is no longer depending on one person's memory.

## What Brightwater Did Next

Brightwater's new data lead did not start with a platform migration. She started by running the "which tables were queried in the last 90 days" report, then sat down with Priya and showed her the telematics table.

It took an afternoon to answer the late-routes question that had sat in the queue for eight weeks. The answer was not what the driver spreadsheet had suggested: the delays clustered at two specific loading docks in the morning, not on the routes themselves. The fix was a change to dock scheduling, not to routing.

That one result did more for data culture at Brightwater than any policy memo. People saw that the data existed, that it could answer their questions, and that they did not have to wait three months to find out. Requests went up. Shadow spreadsheets went down. A year later, the warehouse had thirty regular users instead of one, and the data quality problems Gordon had been hand-correcting were all fixed, because thirty people noticed them.

## The Moral

A dragon is rich only on paper. The gold sits in a cave, earns nothing, and attracts thieves. The village around the mountain stays poor, not because the wealth is missing but because it never moves.

Data works the same way. Collecting it is a cost. Guarding it is a cost. The only part that pays is using it, and the business can only use what it can reach. Protect what needs protecting, open everything else, and measure success by how much the data gets used. A hoard nobody touches is not an asset. It is a storage bill with a dragon sitting on it.

**Related reading:**

- [Start With Data Stakeholders Already Trust](/article/trusted-datasets-build-engagement/)
- [Data Can Just Be Data, If the Org Chart Lets It](/article/data-can-just-be-data/)
- [Dashboards Are Waiting Rooms: Interconnectivity Is the Endgame](/article/dashboards-are-waiting-rooms/)
