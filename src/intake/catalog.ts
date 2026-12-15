export const states = [
  "AL",
  "AK",
  "AZ",
  "AR",
  "CA",
  "CO",
  "CT",
  "DE",
  "DC",
  "FL",
  "GA",
  "HI",
  "ID",
  "IL",
  "IN",
  "IA",
  "KS",
  "KY",
  "LA",
  "ME",
  "MD",
  "MA",
  "MI",
  "MN",
  "MS",
  "MO",
  "MT",
  "NE",
  "NV",
  "NH",
  "NJ",
  "NM",
  "NY",
  "NC",
  "ND",
  "OH",
  "OK",
  "OR",
  "PA",
  "RI",
  "SC",
  "SD",
  "TN",
  "TX",
  "UT",
  "VT",
  "VA",
  "WA",
  "WV",
  "WI",
  "WY",
] as const;
export const stateNames =
  "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming".split(
    "|",
  );
export const languages = ["en", "es", "pt"] as const;
export const genders = ["woman", "man", "nonbinary"] as const;
export const plans = ["aetna", "cigna", "united"] as const;
export const services = ["therapy", "medication"] as const;
export const needs = [
  "anxiety",
  "depression",
  "trauma",
  "perinatal",
  "couples",
] as const;
export const windows = ["morning", "afternoon", "evening"] as const;
export const urgencies = ["flexible", "immediate"] as const;
export const labels: Record<string, string> = {
  en: "English",
  pt: "Portuguese",
  es: "Spanish",
  united: "UnitedHealthcare",
  aetna: "Aetna",
  cigna: "Cigna",
  nonbinary: "Nonbinary",
  perinatal: "Perinatal care",
  couples: "Couples counseling",
};
export const label = (s: string) =>
  Object.hasOwn(labels, s) ? labels[s] : s.charAt(0).toUpperCase() + s.slice(1);
export type Intake = {
  state: (typeof states)[number];
  language: (typeof languages)[number];
  gender_preference?: (typeof genders)[number];
  insurance_provider: (typeof plans)[number];
  appointment_type: (typeof services)[number];
  clinical_needs: (typeof needs)[number][];
  preferred_time_slots: (typeof windows)[number][];
  urgency_level: (typeof urgencies)[number];
  time_zone: string;
};
export function validZone(zone: string) {
  if (!zone || zone.length > 100 || /^[+-]/.test(zone)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}
