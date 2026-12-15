import { z } from "zod";
import release from "../../config/policy.v1.json";
import Fraction from "fraction.js";
const weight = z.number().positive();
const weights = z
  .strictObject({
    plan: weight,
    access: weight,
    focus: weight,
    window: weight,
    gender: weight,
    capacity: weight,
  })
  .refine((w) =>
    Object.values(w)
      .reduce((sum, n) => sum.add(n), new Fraction(0))
      .equals(100),
  );
const schema = z.strictObject({
  version: z.string().min(1),
  flexible: weights,
  immediate: weights,
  access: z
    .array(z.tuple([weight, z.number().min(0).max(1)]))
    .min(1)
    .refine(
      (a) =>
        a.at(-1)?.[0] === 336 &&
        a.every(([h, v], i) => !i || (h > a[i - 1][0] && v < a[i - 1][1])),
    ),
  suppressed: z
    .array(z.string().min(1))
    .refine((ids) => new Set(ids).size === ids.length),
});
export const parsePolicy = (value: unknown) => schema.parse(value);
export const policy = parsePolicy(release);
export type Policy = typeof policy;
