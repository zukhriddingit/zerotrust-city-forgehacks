import { expect, it } from "vitest";
import { cases, comparison } from "@/components/hud/cases";

it("offers different everyday decisions with one least-access answer each", () => {
  for (const exercise of Object.values(cases)) {
    expect(exercise.options.filter(c => c.correct)).toHaveLength(1);
    expect(exercise.options.every(c => c.why.length > 0)).toBe(true);
  }
  expect(cases.before.options.find(c => c.correct)!.label).toContain("remove export access");
  expect(cases.after.options.find(c => c.correct)!.label).toContain("refund requests to staff");
});

it("compares only answered cases without inferring improvement from the pair", () => {
  const before = cases.before.options[0]!;
  const after = cases.after.options[2]!;
  expect(comparison()).toBeNull();
  expect(comparison(undefined, after)).toBeNull();
  expect(comparison(before)).toBeNull();
  expect(comparison(before, after)).toBe("Before · missed   /   After · correct");
  expect(comparison(cases.before.options[1], cases.after.options[1])).toBe("Before · correct   /   After · missed");
});
