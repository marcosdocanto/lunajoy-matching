import { type Intake, languages, label, states, stateNames } from "./catalog";

export type Draft = Partial<Intake> & { time_zone: string };
export const featured: Intake["state"][] = ["NY", "CA", "FL", "TX", "MA"];
export function stateName(code: Intake["state"]) {
  return stateNames[states.indexOf(code)];
}
export function preferredLanguage() {
  for (const locale of [...navigator.languages, navigator.language]) {
    const code = locale.toLowerCase().split(/[-_]/)[0];
    const language = languages.find((item) => item === code);
    if (language) return language;
  }
}
export const localZone = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
export const list = new Intl.ListFormat("en");

// Only describe completed steps. Explicitly declined preferences have no value.
export function recap(step: number, answer: Draft) {
  if (!step || !answer.state || !answer.language)
    return "We’ll look for clinicians licensed in the state where you live.";
  const state = stateName(answer.state);
  const language = label(answer.language);
  const therapy = answer.appointment_type === "therapy";
  const role = therapy ? "therapist" : "prescriber";
  const article = language === "English" ? "an" : "a";
  if (step === 1 || !answer.insurance_provider)
    return `Let’s find you ${article} ${language}-speaking ${role} in ${state}.`;
  const plan = label(answer.insurance_provider);
  const gender =
    answer.gender_preference &&
    { woman: "female", man: "male", nonbinary: "nonbinary" }[
      answer.gender_preference
    ];
  const clinician = gender ? `${gender} ${role}` : role;
  const needs = therapy ? (answer.clinical_needs ?? []) : [];
  const topics = needs
    .filter((n) => n !== "perinatal" && n !== "couples")
    .map((n) => label(n).toLowerCase());
  const care = needs
    .filter((n) => n === "perinatal" || n === "couples")
    .map((n) => label(n).toLowerCase());
  const search = `We’ll look for ${article} ${language}-speaking ${clinician} in ${state} who takes ${plan}.`;
  if (!needs.length) return search;
  if (care.length) {
    if (topics.length) care.push("support with " + list.format(topics));
    return `You’d like ${list.format(care)}. ${search}`;
  }
  return `You’d like to talk about ${list.format(topics)} in ${language}. We’ll look for a ${clinician} in ${state} who takes ${plan}.`;
}
