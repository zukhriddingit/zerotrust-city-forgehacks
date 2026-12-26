// Fictional permissions. Nothing in this exercise is an engine command.
export const permissions = [
  { id: "calendar", label: "Read calendar availability", required: true,
    consequence: "Without free times, the helper can double-book a student." },
  { id: "grades", label: "Read grades", required: false,
    consequence: "A fake request could reveal a student’s grades." },
  { id: "email", label: "Send email", required: false,
    consequence: "An impostor could send a fake class cancellation." },
  { id: "courses", label: "Read course schedules", required: true,
    consequence: "Without class times, the helper can’t find a suitable section." },
  { id: "records", label: "Export student records", required: false,
    consequence: "One request could copy many students’ private details." },
  { id: "finance", label: "Change tuition balances", required: false,
    consequence: "A false instruction could change what a student owes." },
] as const;

export type Permission = typeof permissions[number]["id"];

export const minimum = permissions.filter(p => p.required).map(p => p.id);

export function assess(selected: Permission[]) {
  const missing = permissions.filter(p => p.required && !selected.includes(p.id));
  const extra = permissions.filter(p => !p.required && selected.includes(p.id));
  return { missing, extra, ready: !missing.length && !extra.length };
}
