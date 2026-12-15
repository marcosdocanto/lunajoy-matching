# Architecture and data flow

One Next.js application runs on Node.js with a persistent SQLite database. React and the route handlers share TypeScript types. A pure scoring function has no network, database or wall-clock dependencies. A synthetic HTTP scheduler is the only time-sensitive dependency in the demo.

```mermaid
flowchart LR
  P[Patient intake] -->|POST /match| H[Request handler]
  H --> E[Eligibility]
  D[(Clinician JSON)] --> E
  D --> G[GET /clinicians]
  E -->|Eligible IDs + service| A[Schedule adapter]
  A <-->|One HTTP batch| S[Schedule simulator]
  S --> V[(SQLite schedules)]
  A --> R[Score and explain]
  E -->|Empty set| L[Record outcome]
  W[Versioned policy] --> R
  R --> L
  L --> B[(SQLite audit and explanations)]
  X[GET /match/explain] -->|Token digest| B
  L -->|After commit| P
```

## Technology choices

React manages the intake, results and keyboard-accessible dialogs. Next.js route handlers keep the directory, ranking and audit functions in one TypeScript project. Node provides HTTP, cryptography and SQLite bindings. Zod validates input and schedule snapshots. Rational arithmetic keeps rounding deterministic.

The simulator is an HTTP dependency even in local development. A test can change a source record, interrupt the scheduler or present a stale snapshot while leaving ranking unchanged. The adapter restricts its destination to loopback. A production scheduler would require a new adapter and credentials.

## A request from start to finish

1. Assign a random request ID, capture a UTC instant and validate [the public contract](openapi.yaml) at the server boundary. For a valid match, use this ID as `match_id`. Normalize lists, remove inapplicable needs and select a policy version.
2. Filter the local directory using the [eligibility rules](matching.md). If empty, record an empty outcome and return 200 without calling the scheduler.
3. Call the configured internal scheduler with eligible IDs, appointment type and reference time. Read open slots and booked/total counts together for the same rolling 14-day period. Read on every match with caching disabled. The simulator and adapter can share one deployment. A protected internal route reads seeded SQLite rows. A local seed command can change a slot without exposing a public write endpoint.
4. Evaluate all rows against that one snapshot. Render explanations from match facts and sort. Persist one outcome and its ordered results in a single transaction. Never hold a database write lock while waiting for HTTP.
5. Return the public projection with `Cache-Control: no-store`. The UI replaces results only for the latest submission. A later search fetches a new snapshot. A result is a point-in-time observation and holds no appointment.

## Data ownership

| Record | Fields and invariants |
| --- | --- |
| Patient intake, transient | `state`, `language`, `gender_preference?`, `insurance_provider`, `appointment_type`, `clinical_needs[]`, `preferred_time_slots[]`, `urgency_level`, `time_zone?`. The intake contains no name, coordinates or contact information. The browser suggests a language and can suggest a state locally. Omitted time zones default to UTC. |
| Clinician, versioned JSON | Immutable `clinician_id`, `full_name`, `active`, `gender`, `languages[]`, `specialties[]`, `services[]`, `licensed_states[]` containing current licenses, and `plans[]` keyed by state, service and plan. Expose only active, non-suppressed public profiles. |
| Schedule snapshot, private | `version`, `as_of` and one row per requested ID with `booked`, `capacity` and `slots[{starts_at,open}]` scoped to the service. Times are UTC. Use a consistent read and a revision incremented on each mutation. |
| Policy, versioned JSON | ID, weight sets, thresholds and suppression IDs. Validate at startup. Keep them out of the public response. |
| Audit, SQLite | `match_id` primary key, `evaluated_at`, status, policy and directory versions, optional schedule revision, eligible count, ordered IDs, scores, signal values, active weights and reason codes. Use nulls for unavailable metadata on a failure. Index by evaluation time. |

The recorded signals allow score reconstruction. Replaying eligibility from scratch would also require the original intake and historical source records. Do not claim full replay from the audit alone. Store no raw request, patient identity or free-text intake. Treat derived facts as sensitive. For this synthetic demo, prune records after 24 hours. Keep application logs to request ID, status, timings and error code. Restrict database access to the service.

## Reading an explanation later

For a nonempty response the audit transaction also saves the top explanation, clinician ID, match ID, an expiry and the SHA-256 digest of a random 32-byte token. The caller receives the token in the `X-Explain-Token` header. `GET /match/explain` accepts it as a bearer credential for 15 minutes. The route returns the original result even if the schedule has changed. A missing, expired or unknown token yields 404. No patient preferences go into the URL. Reads and writes prune expired records.

## Failure behavior

| Condition | Decision |
| --- | --- |
| Invalid fields | Record validation failure without field values. Return 422 with field paths. |
| No eligible profiles | 200 with an empty array. Never relax licensure, language or service automatically. |
| Valid empty schedule for a clinician | Keep the clinician in the unavailable group, with null times. |
| Missing row, inconsistent counts, snapshot older than 60 seconds, future snapshot beyond clock tolerance, timeout or source failure | Discard the batch. Record the dependency error and return 503. Use a 1.5 s HTTP deadline, 5 s future clock tolerance and a user-initiated retry. Check freshness at receipt. |
| Directory failure | Record the failure if possible and return 503. |
| Audit write fails | Withhold the ranking, emit a minimal error event with the request ID to the host log and return 503. Reconcile such events separately. |

The scheduler emits a fresh read timestamp even when its row version is unchanged. Fixed fixtures use a test clock. Each search resolves rolling offsets relative to the evaluation instant. Manually supplied UTC times stay fixed until a new update or seed. Reading a result never consumes a session.

## Scaling path and limits

For C profiles, E eligible clinicians, S retrieved slots and at most K starts per clinician, scanning, sorting starts and ranking take O(C + S log(K + 1) + E log(E + 1)) time with bounded attribute sets. A single batch avoids a scheduler request per clinician. The service reads the small directory on each request. SQLite uses a single writer and the current driver runs synchronously. The benchmark measures sequential latency only.

A larger deployment would index the directory by state, service and language, use an authoritative scheduler, move audit writes to a transactional store shared by replicas and test concurrency. Monitor both result quality and clinician exposure. The demo has no patient authentication, access management for staff, or production retention policy. It is unsuitable for real patient data.
