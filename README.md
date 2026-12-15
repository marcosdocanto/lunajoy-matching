# LunaJoy · Clinician matching

Maya lists the patient’s insurance plan and has an opening in two days. Nora has a slot in 45 minutes, but her profile doesn’t list the plan. Who should appear first?

This three-step intake lets the patient see that trade-off, compare clinicians and inspect the reasons for each match. The server checks eligibility, reads the latest simulated schedule and ranks everyone who qualifies. All profiles and appointment times are fictional. Use synthetic preferences only.

**[Live demo](https://marcosdocanto.com/lunajoy)** · [Architecture](docs/architecture.md) · [Ranking and worked example](docs/matching.md) · [OpenAPI](docs/openapi.yaml) · [Verification](docs/verification.md)

<p align="center">
  <a href="docs/images/mobile-intake.png"><img src="docs/images/mobile-intake.png" width="32%" alt="Step 1 of 3. Choose therapy in New York and English."></a>
  <a href="docs/images/mobile-preferences.png"><img src="docs/images/mobile-preferences.png" width="32%" alt="Step 2 of 3. Choose support needs, clinician gender and insurance."></a>
  <a href="docs/images/mobile-timing.png"><img src="docs/images/mobile-timing.png" width="32%" alt="Step 3 of 3. Choose how soon to start and preferred times."></a>
</p>

## Run locally

Use Node.js 26 with npm. The tested version is pinned in [`.nvmrc`](.nvmrc).

```sh
npm ci
npm run seed
npm run dev
```

Open [http://127.0.0.1:3481](http://127.0.0.1:3481). No credentials or external database are required. To run the optimized build, stop the dev server and run `npm run build` followed by `npm start`.

Alternatively, use Docker. The container seeds its database on first start.

```sh
docker build -t lunajoy-matching .
docker run --rm -p 127.0.0.1:3481:3481 -v lunajoy-data:/app/.local lunajoy-matching
```

## Try the ranking

1. Choose **Therapy**, **New York** and **English**.
2. Choose **Anxiety**, **Trauma**, **Woman** and **Aetna**.
3. Choose **I’m flexible** and **Morning**, then **Find my matches**. If needed, use the time zone control below the list to select **America/New York**.
4. Compare Maya Chen with Nora Ellis. Switch to **I’d like it soon**. Expand **Why** to see the score and matching preferences. **Schedule** previews a time without reserving it.

| Default fixtures, New York time | Flexible | Immediate | First opening | Aetna |
| --- | ---: | ---: | --- | --- |
| Maya Chen | **81** | 75 | In 48 hours | Listed |
| Nora Ellis | 69 | **79** | In 45 minutes | Not listed |

The score measures fit with the search. It cannot predict clinical outcomes or guarantee coverage. The schedule includes an additional morning opening when needed to make this comparison reproducible.

![Ranked matches and the first explanation](docs/images/matches.png)

## Call the API

The [contract](docs/openapi.yaml) lists accepted codes, response fields and errors. The example below uses the eight challenge fields. Add `time_zone` to evaluate morning, afternoon and evening in a particular IANA zone. The browser supplies it automatically. If omitted, the API uses UTC.

```sh
base=http://127.0.0.1:3481
curl -fsS "$base/clinicians"
curl -i "$base/match" -H 'Content-Type: application/json' -d '{
  "state": "NY",
  "language": "en",
  "gender_preference": "woman",
  "insurance_provider": "aetna",
  "appointment_type": "therapy",
  "clinical_needs": ["anxiety", "trauma"],
  "preferred_time_slots": ["morning"],
  "urgency_level": "flexible"
}'
```

| Route | Result |
| --- | --- |
| `GET /clinicians` | Public fields for 23 active, eligible-for-display mock profiles |
| `POST /match` | Ordered results with full name, score, explanation, availability, overlapping attributes and matching slots |
| `GET /match/explain` | Original top match explanation, retrievable for 15 minutes using the token returned by a nonempty search |

To retrieve that explanation, copy the value of the `X-Explain-Token` response header into `TOKEN`. Keep the token private.

```sh
curl -fsS "$base/match/explain" -H "Authorization: Bearer $TOKEN"
```

An empty eligible set returns `200` with no results. Invalid fields return `422`. A failed directory, schedule or audit operation returns `503` instead of a stale ranking. Use the response ID to inspect the [audit record](src/server/audit.ts).

## Change availability without restarting

From a second terminal at the repo root, change Nora’s therapy schedule. Submit a fresh search after each command.

```sh
npm run seed -- c02 therapy
npm run seed -- c02 therapy "$(node -p 'new Date(Date.now()+1800000).toISOString()')"
npm run seed
```

The first command closes all her openings. The second adds one fixed start 30 minutes from now. The last restores rolling demo schedules. Each change increments the schedule version and preserves prior decisions.

## Verify

```sh
npm run check
npx playwright install chromium
npm run e2e
npm run build
npm run benchmark
```

Run `npm run check:coverage` separately with the default seeded app running. It makes 918 local requests across state, language, service and plan combinations. The [verification notes](docs/verification.md) explain the tests and limitations.

## Operating assumptions

- Run a single Node process with writable persistent storage. SQLite stores synthetic schedules and derived audit facts. The simulator uses a private HTTP request to the same process. A separate scheduler can replace that adapter.
- Set any overrides in the shell for both the seed command and the server. See [environment defaults](.env.example). Keep `LUNA_ORIGIN` on loopback and leave the test clock unset. The Docker entry point derives the internal origin from `PORT`.
- This is a technical exercise. The displayed patient identity, clinician photos and times are illustrative. There is no sign-in, live eligibility check, real scheduling integration or clinical assessment.

[Product scope](docs/PRD.md) · [Data and artwork](docs/assets.md)
