import assert from "node:assert/strict";
import {
  states,
  languages,
  services,
  plans,
  needs,
  genders,
  windows,
} from "../src/intake/catalog.ts";
const origin = process.env.LUNA_ORIGIN || "http://127.0.0.1:3481";
const people = await (await fetch(origin + "/clinicians")).json();
const byId = new Map(people.map((p) => [p.clinician_id, p]));
const stats = {},
  availableCounts = {};
let runs = 0;
for (const state of states)
  for (const appointment_type of services)
    for (const language of languages) {
      const eligible = people.filter(
        (p) =>
          p.licensed_states.includes(state) &&
          p.languages.includes(language) &&
          p.services.includes(appointment_type),
      );
      for (const insurance_provider of plans) {
        const data = {
          state,
          appointment_type,
          language,
          insurance_provider,
          urgency_level: runs % 2 ? "flexible" : "immediate",
          time_zone: "America/Sao_Paulo",
          preferred_time_slots: [windows[runs % 3]],
          gender_preference: genders[runs % 3],
          clinical_needs:
            appointment_type === "therapy" ? [needs[runs % 5]] : [],
        };
        const res = await fetch(origin + "/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        assert.equal(res.status, 200, JSON.stringify(data));
        const { results, evaluated_at } = await res.json();
        assert.deepEqual(
          results.map((p) => p.clinician_id).sort(),
          eligible.map((p) => p.clinician_id).sort(),
        );
        assert.equal(
          new Set(results.map((p) => p.full_name)).size,
          results.length,
        );
        for (const row of results) {
          assert.ok(Array.isArray(row.open_slots));
          assert.deepEqual(row.open_slots, [...new Set(row.open_slots)].sort());
          assert.equal(row.open_slots[0] ?? null, row.next_slot);
          if (row.next_preferred_slot)
            assert.ok(row.open_slots.includes(row.next_preferred_slot));
          for (const time of row.open_slots) {
            const delta = Date.parse(time) - Date.parse(evaluated_at);
            assert.ok(delta > 0 && delta <= 336 * 3600000);
          }
        }
        const slots = results.filter(
          (p) =>
            p.available && Date.parse(p.next_slot) > Date.parse(evaluated_at),
        );
        assert.ok(slots.length >= 3, JSON.stringify(data));
        assert.ok(
          slots.some((p) => p.insurance_listed),
          JSON.stringify(data),
        );
        assert.ok(
          slots.every(
            (p) =>
              byId.get(p.clinician_id).full_name === p.full_name &&
              p.explanation,
          ),
        );
        stats[results.length] = (stats[results.length] || 0) + 1;
        availableCounts[slots.length] =
          (availableCounts[slots.length] || 0) + 1;
        runs++;
      }
    }
console.log({ runs, profiles: people.length, stats, availableCounts });
