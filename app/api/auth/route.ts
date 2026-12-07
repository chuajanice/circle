import { NextResponse } from "next/server";
import { createSession, endSession } from "@/lib/auth";
import { newId, one, run } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { passwordProblems } from "@/lib/rules";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const { mode, name, email, password } = await req.json();
  const mail = String(email ?? "").trim().toLowerCase();
  const pw = String(password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || mail.length > 190) return fail("Enter a valid email address.");
  if (pw.length > 128) return fail("Password is too long.");

  let userId: string;
  if (mode === "signup") {
    const problems = passwordProblems(pw);
    if (problems.length) return fail(`Password needs ${problems.join(", ")}.`);
    if (await one("SELECT id FROM users WHERE email = ?", [mail])) return fail("That email already has an account. Sign in instead.", 409);
    userId = newId();
    const label = String(name ?? "").trim().slice(0, 40) || mail.split("@")[0];
    await run("INSERT INTO users (id, name, email, password_hash) VALUES (?, ?, ?, ?)", [userId, label, mail, await hashPassword(pw)]);
  } else {
    const u = await one<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE email = ?", [mail]);
    if (!u || !(await verifyPassword(pw, u.password_hash))) return fail("Wrong email or password.", 401);
    userId = u.id;
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set("sid", await createSession(userId), { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 7 });
  return res;
}

export async function DELETE() {
  await endSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.delete("sid");
  return res;
}
