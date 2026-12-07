"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Check, Clock, MessageCircle, UserMinus, UserPlus, X } from "lucide-react";
import Avatar from "./Avatar";

type P = { id: string; name: string; bio: string; avatar?: string; status: "none" | "sent" | "received" | "friends" };
const ghost = "inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-sm font-medium text-stone-600 transition active:scale-95";

export default function People({ mode }: { mode: "find" | "requests" | "friends" }) {
  const [list, setList] = useState<P[] | null>(null);
  const [q, setQ] = useState("");
  const load = useCallback(async () => {
    const r = await fetch("/api/users");
    if (r.ok) setList(await r.json());
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]);
  const act = async (id: string, action: string) => {
    await fetch("/api/users", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    load();
  };
  const path = usePathname();
  const count = (s: string) => (list ?? []).filter((u) => u.status === s).length;
  const tabs: [string, string, number][] = [["/friends", "Find people", 0], ["/requests", "Requests", count("received")], ["/friends/list", "My friends", count("friends")]];
  const shown = (list ?? []).filter((u) => (mode === "find" ? u.status !== "friends" : mode === "requests" ? u.status === "received" : u.status === "friends") && u.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{mode === "find" ? "Find friends" : mode === "requests" ? "Friend requests" : "My friends"}</h1>
      <nav aria-label="Friends sections" className="flex min-w-0 gap-1 overflow-x-auto rounded-2xl bg-stone-100 p-1 text-xs font-medium sm:text-sm">
        {tabs.map(([href, label, n]) => (
          <Link key={href} href={href} className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 transition ${path === href ? "bg-white text-teal-700 shadow-sm" : "text-stone-500 hover:text-stone-800"}`}>
            {label}
            {n > 0 && <span className={`rounded-full px-1.5 text-xs ${href === "/requests" ? "bg-rose-500 text-white" : "bg-stone-200 text-stone-600"}`}>{n}</span>}
          </Link>
        ))}
      </nav>
      {mode !== "requests" && <input className="input" placeholder="Search people" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search people" />}
      {list === null ? (
        <div className="card h-20 animate-pulse" />
      ) : shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-400">{mode === "requests" ? "No pending requests." : q ? "No one matches that name." : mode === "friends" ? "No friends yet. Open Find people to add some." : "No one new to add right now. Share the link with your friends."}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {shown.map((u) => (
            <li key={u.id} className="card flex min-w-0 flex-wrap animate-up items-center gap-3 p-4 sm:flex-nowrap">
              <Link href={`/u/${u.id}`} aria-label={`View ${u.name}'s profile`}>
                <Avatar name={u.name} src={u.avatar} size={48} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={`/u/${u.id}`} className="block truncate text-sm font-semibold hover:underline">{u.name}</Link>
                <p className="truncate text-xs text-stone-400">{u.bio || "No bio yet"}</p>
              </div>
              {u.status === "received" ? (
                <div className="flex shrink-0 items-center gap-2">
                  <button className="btn" onClick={() => act(u.id, "accept")}><Check size={16} />Confirm</button>
                  <button className={`${ghost} hover:border-rose-300 hover:text-rose-600`} aria-label="Decline request" onClick={() => act(u.id, "decline")}><X size={16} /></button>
                </div>
              ) : u.status === "friends" ? (
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/messages?with=${u.id}`} className="btn"><MessageCircle size={16} />Message</Link>
                  <button className={`${ghost} hover:border-rose-300 hover:text-rose-600`} aria-label={`Remove ${u.name} from friends`} onClick={() => confirm(`Remove ${u.name} from your friends?`) && act(u.id, "remove")}><UserMinus size={16} /></button>
                </div>
              ) : u.status === "sent" ? (
                <button className={`${ghost} hover:border-stone-400`} onClick={() => act(u.id, "cancel")}><Clock size={16} />Requested</button>
              ) : (
                <button className="btn" onClick={() => act(u.id, "add")}><UserPlus size={16} />Add friend</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
