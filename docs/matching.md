# Matching policy v1

The server calculates a 0–100 **match score** for each eligible clinician. It expresses relative fit under a chosen policy. The numbers below are illustrative product choices. A score of 81 does not predict an 81% chance of improvement.

## 1. Decide who can appear

Capture one UTC instant `t` per request. Validate the intake, deduplicate lists and discard clinical needs for medication. Retain only active, non-suppressed clinicians with an active license for the requested state, the requested service and the selected language. An administrative exclusion always wins. An override cannot waive a license. Return an empty list if none qualify.

Load current slots and utilization for eligible clinicians in one batch. Require complete, fresh data for the selected service. A successful empty slot list and a failed schedule read are different outcomes. See [failure handling](architecture.md).

## 2. Calculate six signals

| Signal | Flexible | Immediate | Value from 0 to 1 |
| --- | ---: | ---: | --- |
| Plan | 30 | 20 | 1 if the plan is listed for the requested state and service, else 0 |
| Access | 30 | 40 | Time to the earliest open appointment, from the table below |
| Focus | 20 | 20 | Number of distinct requested needs covered divided by number requested |
| Window | 10 | 10 | 1 if any open slot starts in a preferred window, else 0 |
| Gender | 5 | 5 | 1 for the requested gender, else 0 |
| Capacity | 5 | 5 | 1 − booked sessions / total session capacity over the 14-day horizon |

| Earliest future start relative to t | Access |
| --- | ---: |
| Up to and including 1 hour | 1.00 |
| Over 1 hour through 24 hours | 0.80 |
| Over 24 hours through 72 hours | 0.40 |
| Over 72 hours through 14 × 24 hours | 0.10 |
| No open slot in the horizon | 0.00 |

Ignore closed, past and exactly-now slots. Restrict to the requested service. Use elapsed UTC duration for thresholds. For window membership convert each start to the patient's zone, then use local ranges [06:00, 12:00), [12:00, 17:00), [17:00, 22:00). Other starts qualify for access only. Return sorted, deduplicated `open_slots`, the earliest start and the earliest preferred start when relevant. Never imply the earliest slot fits a preference unless it does.

**Active weights.** Omit focus for medication or empty needs, window for empty preferences and gender for no preference. Keep plan, access and capacity active. Use zero capacity signal if total capacity is zero. Treat negative counts, overbooking or a zero-capacity profile with open slots as a source error in this simulator.

```text
raw = 100 × sum(active weight × signal) / sum(active weight)
score = floor(raw + 0.5)
order = available descending, score descending, next slot ascending (null last), clinician ID ascending
```

Round only at the end using exact decimal or rational arithmetic. A confirmed opening always beats a profile with none. Include unavailable profiles with a clear label. Return all eligible profiles for the small demo directory. The score can be higher in the unavailable group. The UI marks profiles without openings and disables their scheduling control.

**Why these weights?** Plan and speed share 60 points. Urgency moves ten points from plan to speed. Capacity can break a close contest without outweighing a full plan match on its own. Using session utilization avoids rewarding a large caseload simply because a clinician has a larger schedule. Reading a result never consumes capacity. Equally loaded, identical profiles will sort consistently by ID, so monitor exposure skew before scaling.

**Configuration.** Select a validated, versioned server policy by urgency. Require positive finite weights totaling 100 per mode, descending access values in [0,1], increasing cutoffs and unique suppression IDs. Reject malformed releases before serving. Record the selected version and keep earlier versions immutable.

## 3. Worked example

In the [three-profile test fixture](examples/reference.json) at `2027-01-12T14:00:00Z`, a New York patient requests English therapy, Aetna, anxiety and trauma, mornings, and a woman. Both eligible clinicians cover both needs, have 2 of 10 sessions booked and offer morning slots in America/New_York. Iris offers the same fit and Aetna in 15 minutes but is licensed only in Florida.

| Profile | Plan | Next slot (UTC) | Flexible calculation | Immediate calculation |
| --- | --- | --- | --- | --- |
| Maya Chen · c01 | Aetna | Jan 14 14:00 | 30 + 12 + 20 + 10 + 5 + 4 = **81** | 20 + 16 + 20 + 10 + 5 + 4 = **75** |
| Nora Ellis · c02 | Other | Jan 12 14:45 | 0 + 30 + 20 + 10 + 5 + 4 = **69** | 0 + 40 + 20 + 10 + 5 + 4 = **79** |
| Iris Park · c03 | Aetna | Jan 12 14:15 | Excluded | Excluded |

Without gender, window or needs, Maya scores `round(100 × 46 / 65) = 71` in flexible mode. Removing optional criteria does not count as a mismatch. Scores from different intakes use different denominators.

## 4. Explain the outcome

Build public attributes and sentences from the same facts used above. List only true overlaps. Include requested needs that are missing in a separate field. State the plan status even for a mismatch. Do not expose capacity, weights, administrative flags or other clinicians' data.

> **Nora Ellis · 79/100**
>
> Available today. Offers therapy in English and works with anxiety and trauma. Aetna is not listed.

Only use “today” when the date agrees in the patient’s zone. The [explanation route](architecture.md#reading-an-explanation-later) retrieves the original top explanation without rerunning the schedule.
