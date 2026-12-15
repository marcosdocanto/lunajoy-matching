"use client";
import { useEffect, useRef, useState } from "react";
import { label, type Intake } from "../intake/catalog";
import { comparison } from "../intake/comparison";
import { IntakeForm } from "../intake/IntakeForm";
import { Results, type Search } from "../intake/Results";
import {
  reconcileSelection,
  type Selection,
  type Result,
} from "../intake/Visit";
import type { Person } from "../intake/Profile";
import { localZone, type Draft } from "../intake/preferences";
import { useMotionPreferences } from "../intake/motion";

function Header({ reset }: { reset: () => void }) {
  return (
    <header>
      <button
        id="home"
        type="button"
        aria-label="LunaJoy, start over"
        onClick={reset}
      >
        <svg viewBox="0 0 36 32" width="34" height="30" aria-hidden="true">
          <path d="M18 1.5A14.7 14.7 0 1 0 18 30.5A15 15 0 0 1 18 1.5Z" />
          <circle cx="22.5" cy="16" r="12.5" />
        </svg>
        LunaJoy
      </button>
      <div className="account">
        <span>
          <span className="sr">Patient account, </span>Sofia Alves
        </span>
        <span className="monogram" aria-hidden="true">
          SA
        </span>
      </div>
    </header>
  );
}

async function fetchJson<T>(url: string, options: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) throw new Error("Unable to load matches");
  return response.json();
}

export default function Page() {
  useMotionPreferences();
  const [answer, setAnswer] = useState<Draft>(() => ({
    time_zone: localZone(),
  }));
  const [search, setSearch] = useState<Search | null>(null);
  const [status, announce] = useState("");
  const [session, setSession] = useState(0);
  const current = useRef<AbortController | null>(null);
  const [chosen, setChosen] = useState<Selection | null>(null);
  useEffect(() => () => current.current?.abort(), []);

  function startOver() {
    if (!answer.appointment_type) return;
    current.current?.abort();
    setSearch(null);
    setChosen(null);
    setAnswer({ time_zone: localZone() });
    announce("");
    setSession((s) => s + 1);
  }
  function edit() {
    current.current?.abort();
    setSearch(null);
    setChosen(null);
    announce("");
  }
  async function refresh(input: Intake, reveal = false) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    const { signal } = controller;
    if (reveal) window.scrollTo(0, 0);
    setAnswer(input);
    announce("Finding your matches…");
    setSearch((previous) => ({
      input,
      busy: true,
      reveal,
      data: reveal ? undefined : previous?.data,
    }));
    try {
      const [{ results: rows, evaluated_at: evaluatedAt }, clinicians] =
        await Promise.all([
          fetchJson<{ results: Result[]; evaluated_at: string }>("/match", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...input,
              clinical_needs:
                input.appointment_type === "therapy" &&
                input.clinical_needs.length
                  ? input.clinical_needs
                  : undefined,
              preferred_time_slots: input.preferred_time_slots.length
                ? input.preferred_time_slots
                : undefined,
            }),
            signal,
          }),
          fetchJson<Person[]>("/clinicians", { signal, cache: "no-store" }),
        ]);
      if (signal.aborted) return;
      const people = new Map(clinicians.map((p) => [p.clinician_id, p]));
      if (
        !Array.isArray(rows) ||
        rows.some((row) => !people.has(row.clinician_id)) ||
        (rows.length > 0 && !Number.isFinite(Date.parse(evaluatedAt)))
      )
        throw Error("Invalid response");
      setChosen((previous) => reconcileSelection(previous, rows));
      const count =
        rows.length === 1
          ? "1 match"
          : rows.length
            ? rows.length + " matches"
            : "No matches";
      const summary =
        rows.length && rows.every((row) => !row.available)
          ? "No openings in the next 14 days. Check back for new times."
          : (comparison(rows, label(input.insurance_provider)) ?? "");
      setSearch({
        input,
        busy: false,
        reveal,
        data: { rows, people, evaluatedAt, count, summary },
      });
      announce(
        count +
          ". " +
          (rows[0] ? rows[0].full_name + " is first. " : "") +
          summary,
      );
    } catch {
      if (signal.aborted) return;
      setSearch({ input, busy: false, reveal, failed: true });
      announce("Unable to update matches");
    }
  }
  return (
    <>
      <Header reset={startOver} />
      <main>
        {search ? (
          <Results
            search={search}
            chosen={chosen}
            setChosen={setChosen}
            refresh={refresh}
            reset={startOver}
            edit={edit}
            announce={announce}
          />
        ) : (
          <IntakeForm
            key={session}
            initial={session === 0 && !answer.appointment_type}
            answer={answer}
            edit={(changes) => setAnswer((prev) => ({ ...prev, ...changes }))}
            submit={(input) => refresh(input, true)}
            announce={announce}
          />
        )}
      </main>
      <div role="status" className="sr" id="status">
        {status}
      </div>
    </>
  );
}
