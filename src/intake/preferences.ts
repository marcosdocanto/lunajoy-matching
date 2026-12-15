import { type Intake, languages, states, stateNames } from "./catalog";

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
