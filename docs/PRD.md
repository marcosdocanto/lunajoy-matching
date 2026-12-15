# Finding a clinician

A patient wants to compare plan participation, availability and personal fit without repeating the same intake. The main decision is whether to wait for a closer match or see someone sooner.

## Patient journey

| Step | Decision | Behavior |
| --- | --- | --- |
| Care | Therapy or medication, state of residence, language | Shrink the care cards and show residence and language after service selection. Allow manual choices even if the browser suggests defaults. |
| Preferences | Optional needs, clinician gender preference and insurance plan | Changing to medication clears and hides clinical needs. Declining a preference removes it from scoring. |
| Timing | Flexible or immediate, optional time windows | Allow multiple windows. Use the device’s time zone and expose an editable time zone in results. |
| Results | Compare eligible clinicians | Open the first explanation by default. Every explanation can be collapsed. Switching urgency reranks the same preferences. A short comparison appears on desktop when there is a trade-off between timing and insurance. Error and availability notices remain visible on all screens. |
| Schedule preview | Inspect open times | Display starts in the chosen time zone, grouped by day. A selection remains in the current page only. Starting over clears it. |

## What success looks like

- Every result is active, allowed by policy, licensed in the stated residence and offers the requested service and language.
- The patient can see why a recommendation fits, what it misses, and how soon an appointment is available. Insurance listing is a ranking preference. Confirm coverage independently.
- A medication search contains no therapy needs. Declining an optional preference leaves the denominator smaller, without a penalty.
- The same intake, policy, evaluation time and directory and schedule snapshots produce the same order. Each decision can be checked against an audit ID.
- The seeded directory offers at least three available choices for each supported state, language, plan and service combination. This is a property of the mock data. The engine may return fewer or none when the data changes.
- A failed search can be retried. Changing the search invalidates earlier responses. A valid search with no eligible profiles never widens the licensing boundary.

## Limits

The synthetic account label is decorative. The app has no identity service or longitudinal patient record. Insurance, professional credentials and utilization are simulated. Urgency changes ranking only. Feedback-gated switching, care-team escalation and predictive clinical compatibility remain outside this exercise.

See the [API schema](openapi.yaml), [decision policy](matching.md) and [verification cases](verification.md).
