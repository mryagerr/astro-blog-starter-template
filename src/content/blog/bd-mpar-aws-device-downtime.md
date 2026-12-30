---
title: 'How BD Used AWS to Stop Guessing When Medical Devices Would Fail'
description: 'The short version of a case study Michael Petrillo wrote as Lead Data Scientist at Becton Dickinson, published by AWS in 2022: a system that emails technicians a diagnosis before they arrive on site.'
pubDate: 'Mar 25 2026'
updatedDate: 'Dec 23 2026'
heroImage: '/blog-aws-iot.png'
tags: ['projects', 'analysis']
---

In May 2022, the AWS for Industries blog published [Reducing Device Downtime Using Actionable Intelligence on AWS](https://aws.amazon.com/blogs/industries/reducing-device-downtime-using-actionable-intelligence-on-aws/), a case study Michael Petrillo wrote as Lead Data Scientist at Becton Dickinson (BD). It describes a system that emails field technicians a diagnosis of a medical device before they arrive to fix it.

This is the short version, plus what other data teams can take from it.

---

## The Problem

BD makes medication management devices used in hospitals, the kind of equipment nurses depend on to deliver care. Like all physical devices, they need maintenance. Unlike a laptop you can swap out, a medication management system that goes offline mid-shift creates a real patient care problem.

The tension is obvious: devices need maintenance, maintenance requires downtime, and downtime is unacceptable. BD's field service technicians were being dispatched reactively. They would show up, diagnose the problem, then fix it, all while the device sat offline. The diagnosis step was the waste.

The hypothesis was straightforward: **if you know what's wrong before you arrive, you spend less time figuring it out and more time fixing it.** That isn't a radical idea. It's good operations. The hard part is building the data pipeline to support it.

---

## The Solution: MPAR

BD's DataOps team built the **Machine Performance Assessment Report (MPAR)**, which writes plain-language reports for field technicians before they arrive on site.

The workflow is a good example of combining managed AWS services instead of building from scratch:

1. **Amazon AppFlow** watches Salesforce for new work orders. When a technician is assigned, it starts the process.
2. **AWS Lambda** (first function) pulls the device's telemetry, runs it through pre-built machine learning models, and turns the output into a readable summary. That summary arrives as an *email* the technician can read on the way.
3. **AWS Lambda** (second function) lists proactive maintenance: things the technician can fix while already there, before they become the next work order.
4. **Amazon Athena and QuickSight** provide the view across all devices. Athena queries the telemetry, and QuickSight dashboards let the DataOps and Global Support teams follow trends and spot usability issues nobody has reported.
5. **Amazon CloudWatch** monitors the reporting pipeline itself.

When the case study was published, the system was sending hundreds of emails a day to field service teams.

---

## What It Achieved

Twelve months after the dashboards launched, the case study reported substantial adoption by field service teams. It also reported faster maintenance, more device uptime, and material savings for BD and its customers.

It doesn't publish figures for any of these, so read them as direction, not size.

---

## What Other Data Teams Can Take From It

**Technicians get an email, not a login.** A technician heading to a customer site doesn't open a BI tool. They open their phone. The dashboards serve the teams at a desk, and the diagnosis goes out as a plain-language email. That is the kind of call that separates projects that get used from projects that get demoed once and abandoned.

**The models inform people. They don't replace them.** MPAR doesn't schedule maintenance or dispatch technicians on its own. It gives people better information before they decide. That is a defensible choice for medical devices, where you want a person in the loop, and it's also a more achievable first version. Automating the decision can come later, once the insights have proven reliable.

**Two functions, two jobs.** One handles diagnosis: what's wrong with this device, on this work order. The other handles prevention: what else to fix while you're there. Keeping them apart means each can be improved without breaking the other.

**Adoption counted as a result.** This is the right thing to measure. A model with 90% accuracy that nobody uses is worth less than one with 80% accuracy that changes how technicians work every day.

---

## Build Only What's Yours

> "We only code the parts that aren't already done for us (by AWS) and that saves us so much time... It's like Legos and you can build great things for pennies on the dollar — that's the beauty — do it quickly, at a low cost, so we can focus on delivering a better customer experience."
>
> — Warren Hall, Software Engineering Manager at BD

This is the low-hanging-fruit argument applied to infrastructure. Don't rebuild the event trigger, the workflow integration, the query engine, or the visualization layer. Those are solved problems. Code the part that's uniquely yours: the model that understands your devices, and the logic that turns its output into something a technician can act on.

---

## The Broader Pattern

MPAR follows a pattern that comes up repeatedly in successful data work:

1. **Start with the human workflow.** BD began by working with field technicians and customers to learn what they needed, not what data science could theoretically provide.
2. **Use the data you already have.** The devices were already sending telemetry. The solution needed no new sensors and no new collection infrastructure.
3. **Ship something people will actually use.** An email that shows up when a work order is assigned.
4. **Measure the operation, not the model.** Device uptime and technician time, not AUC.

Petrillo's closing line puts the bar where it belongs:

> "When our field service technicians demand to know when they can start using the tool, we'll know we've got it right."

Not whether the model is statistically significant. Whether the people who need it are asking for it.

---

**Further reading:**
- The original: [Reducing Device Downtime Using Actionable Intelligence on AWS](https://aws.amazon.com/blogs/industries/reducing-device-downtime-using-actionable-intelligence-on-aws/), AWS for Industries blog, May 12, 2022. Guest-authored by Michael Petrillo, with Stephanie Dattoli and Brian McCallion.
- [The Data Landscape Has Expanded — And So Has Its Audience](/article/data-landscape-facilitating-all-stakeholders/): why one connected device's data now has to serve technicians, customers and regulators at once.
- [Can Reddit Predict Stock Moves?](/article/stock-trader-project-writeup/): another project by the same author, what went wrong with it, and how to test the idea properly.
