import { expect, it } from "vitest";
import { assess, minimum, permissions } from "@/components/review/permissions";

it("supports the student with exactly two read permissions", () => {
  expect(minimum).toEqual(["calendar", "courses"]);
  expect(assess(minimum)).toEqual({ ready: true, missing: [], extra: [] });
  expect(assess(["courses", "grades", "email"])).toMatchObject({
    ready: false, missing: [{ id: "calendar" }], extra: [{ id: "grades" }, { id: "email" }],
  });
});

it("identifies every missing or excessive grant in all 64 configurations", () => {
  expect(permissions).toHaveLength(6);
  for (let mask = 0; mask < 64; mask++) {
    const selected = permissions.filter((_, i) => (mask & (1 << i)) !== 0).map(p => p.id);
    const { missing, extra, ready } = assess(selected);
    expect(missing.map(p => p.id)).toEqual(minimum.filter(id => !selected.includes(id)));
    expect(extra.map(p => p.id)).toEqual(selected.filter(id => id !== "courses" && id !== "calendar"));
    expect(ready).toBe(selected.length === 2 && selected.includes("courses") && selected.includes("calendar"));
    expect([...missing, ...extra].every(p => p.consequence.length > 0)).toBe(true);
  }
});
