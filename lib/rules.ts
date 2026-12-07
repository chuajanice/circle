// Password rules, shared by the sign-up form (live checklist) and the server (final check)
export const passwordRules = [
  { label: "At least 8 characters", need: "at least 8 characters", ok: (p: string) => p.length >= 8 },
  { label: "One capital letter", need: "one capital letter", ok: (p: string) => /[A-Z]/.test(p) },
  { label: "One number", need: "one number", ok: (p: string) => /\d/.test(p) },
  { label: "One symbol, such as ! @ # $", need: "one symbol", ok: (p: string) => /[^A-Za-z0-9\s]/.test(p) },
];
export const passwordProblems = (p: string) => passwordRules.filter((r) => !r.ok(p)).map((r) => r.need);
