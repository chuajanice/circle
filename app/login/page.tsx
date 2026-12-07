"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, X } from "lucide-react";
import { passwordRules } from "@/lib/rules";

export default function Login() {
  const router = useRouter();
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (signup && !passwordRules.every((r) => r.ok(f.password))) return setErr("Your password does not meet all the requirements below.");
    setBusy(true);
    setErr("");
    const r = await fetch("/api/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mode: signup ? "signup" : "login", ...f }) });
    if (r.ok) {
      router.replace("/");
      router.refresh();
    } else {
      setErr((await r.json()).error ?? "Something went wrong.");
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-teal-100 via-stone-50 to-amber-100 p-4">
      <div className="w-full max-w-sm animate-up">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-2xl font-bold tracking-tight">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-600 text-white">C</span>Circle
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
          <div>
            <h1 className="text-xl font-bold tracking-tight">{signup ? "Join the circle" : "Welcome back"}</h1>
            <p className="text-sm text-stone-500">{signup ? "Create your account in a few seconds." : "Sign in to see what your friends posted."}</p>
          </div>
          {signup && <input className="input" placeholder="Display name" value={f.name} onChange={set("name")} required />}
          <input className="input" type="email" placeholder="Email address" value={f.email} onChange={set("email")} required />
          <input className="input" type="password" placeholder="Password" value={f.password} onChange={set("password")} required autoComplete={signup ? "new-password" : "current-password"} />
          {signup && (
            <ul aria-label="Password requirements" className="space-y-1 text-xs">
              {passwordRules.map((r) => {
                const ok = r.ok(f.password);
                return (
                  <li key={r.label} className={`flex items-center gap-1.5 transition ${ok ? "text-emerald-600" : "text-stone-400"}`}>
                    {ok ? <Check size={14} /> : <X size={14} />}
                    {r.label}
                  </li>
                );
              })}
            </ul>
          )}
          {err && (
            <p role="alert" className="animate-up rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-600">
              {err}
            </p>
          )}
          <button className="btn w-full" disabled={busy}>
            {signup ? "Create account" : "Sign in"}
            <ArrowRight size={16} />
          </button>
          <p className="text-center text-sm text-stone-500">
            {signup ? "Already have an account?" : "New here?"}{" "}
            <button type="button" onClick={() => { setSignup(!signup); setErr(""); }} className="font-semibold text-teal-700 hover:underline">
              {signup ? "Sign in" : "Create an account"}
            </button>
          </p>
        </form>
      </div>
    </div>
  );
}
