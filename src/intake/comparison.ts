import type { MatchResult } from "../matching/explain";
type Option = Pick<MatchResult, "full_name" | "insurance_listed" | "next_slot">;

export function shortWait(slot: string, evaluatedAt: string) {
  const minutes = (Date.parse(slot) - Date.parse(evaluatedAt)) / 60000;
  if (!(minutes > 0 && minutes < 60)) return null;
  return minutes < 1 ? "in <1 min" : "in " + Math.ceil(minutes) + " min";
}

function duration(ms: number) {
  const minutes = ms / 60000;
  if (minutes < 1) return "less than a minute";
  const [amount, unit] =
    minutes >= 36 * 60
      ? ([minutes / 1440, "day"] as const)
      : minutes >= 120
        ? ([minutes / 60, "hour"] as const)
        : ([minutes, "minute"] as const);
  const rounded = Math.round(amount);
  const qualifier =
    amount === rounded
      ? ""
      : rounded > amount && rounded - amount <= 0.15
        ? "nearly "
        : "about ";
  return qualifier + rounded + " " + unit + (rounded === 1 ? "" : "s");
}
export function comparison(rows: Option[], plan: string) {
  const [a, b] = rows;
  if (
    !a?.next_slot ||
    !b?.next_slot ||
    a.insurance_listed === b.insurance_listed
  )
    return null;
  const [listed, sooner] = a.insurance_listed ? [a, b] : [b, a];
  const start = (r: Option) =>
    r.next_slot ? Date.parse(r.next_slot) : Infinity;
  const gap = start(listed) - start(sooner);
  if (!(gap > 0)) return null;
  const name = (r: Option) => {
    const first = r.full_name.split(" ")[0];
    return rows.some(
      (other) => other !== r && other.full_name.split(" ")[0] === first,
    )
      ? r.full_name
      : first;
  };
  if (
    a === sooner &&
    rows.every((r) => r === sooner || start(r) > start(sooner))
  ) {
    return (
      name(sooner) + " has the earliest opening, but " + plan + " isn’t listed."
    );
  }
  return (
    name(listed) +
    " lists " +
    plan +
    ". " +
    name(sooner) +
    " has an opening " +
    duration(gap) +
    " sooner."
  );
}
