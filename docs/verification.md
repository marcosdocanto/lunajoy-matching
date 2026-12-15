# Verification

Local checks on December 15, 2026 used Node.js 26.3.0 on Apple silicon and policy [v1](../config/policy.v1.json). All fixtures are synthetic. Follow the [setup instructions](../README.md#run-locally) before reproducing the checks.

## Automated checks

| Command | What it exercises | Observed result |
| --- | --- | --- |
| `npm run check` | ESLint, Next.js route types, TypeScript, [Vitest](../tests) | Passed, 32 tests across 9 files |
| `npm run e2e` | [Playwright](../e2e) against a separate local database and fixed test clock | 9 scenarios passed at each of 1366 × 850 and 360 × 800 in Chromium |
| `npm run build` | Production compilation and static page generation | Passed |
| `npm run check:coverage` | Seeded production server running on port 3481 | 918 searches passed |
| `npm run benchmark` | Isolated production server on port 3473 with 100 eligible clinicians | 50 successful requests, zero failures |

The browser tests use port 3472. They cover keyboard input, browser language, optional answers, medication, reranking, stale requests, slot selection, time zone changes, reset, error recovery and a fully closed schedule. A fresh response drops a selected time that has disappeared.

The [coverage script](../scripts/check-coverage.mjs) crosses 50 states plus DC, three languages, two services and three insurance plans. It varies the other preferences across requests. Every search returned three to six clinicians with openings, including at least one listing the requested plan. The script checks eligible IDs, unique names and the order and bounds of returned times. This measures the supplied directory and schedule. The algorithm never adds an ineligible clinician to reach a minimum.

The benchmark sends three warmups followed by 50 sequential loopback requests. Median latency was 10.58 ms and p95 was 12.51 ms on an Apple M5. The measurements include the simulated schedule read, audit write and client JSON parsing. Concurrent traffic and remote services require separate measurement.

## Reproduce a ranking change

Use the [New York walkthrough](../README.md#try-the-ranking) with America/New_York. The [small fixed fixture](examples/reference.json) isolates the calculation for two eligible people and a third who lacks the required license.

1. Confirm Maya leads with 81 in flexible mode and Nora leads with 79 in immediate mode.
2. Keep the explanation token from the immediate request. Run `npm run seed -- c02 therapy` to close Nora’s schedule, then repeat the immediate search. Maya leads with 75. Nora remains eligible with no openings.
3. Retrieve the earlier explanation using its token. It still describes Nora. Restore the fixtures with `npm run seed`.

## Additional local checks

- Verified that the eight-field request defaults to UTC and that the invalid-state and missing-schedule cases return 422 and 503 respectively. Compared the decision IDs, order and scores against SQLite.
- Built the Docker image and started an empty container. The seeded directory returned 23 profiles and the reference query ranked Maya first with 81.
- Inspected the intake, preferences, timing, results and schedule dialog in Chromium at 1280 × 840 and WebKit at 390 × 844. Automated axe checks reported no violations on those screens. Manual assistive technology testing remains a separate task.

[Mobile intake](images/mobile-intake.png) · [Mobile results](images/mobile-matches.png) · [Desktop intake](images/intake.png) · [Desktop results](images/matches.png)
