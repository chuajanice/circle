"use client";
import { useEffect, useState } from "react";

const labels = { public: "Public", friends: "Friends", selected: "Selected friends", me: "Only me" };

export default function VisPicker({ vis, setVis, allowed, setAllowed }: { vis: string; setVis: (v: string) => void; allowed: string[]; setAllowed: (a: string[]) => void }) {
  const [friends, setFriends] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    fetch("/api/users").then((r) => r.json()).then((u: { id: string; name: string; status: string }[]) => setFriends(u.filter((x) => x.status === "friends")));
  }, []);
  return (
    <div className="space-y-2">
      <select aria-label="Who can see this post" value={vis} onChange={(e) => setVis(e.target.value)} className="input w-auto py-2 pr-8">
        {Object.entries(labels).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </select>
      {vis === "selected" && (
        <div className="flex flex-wrap gap-2">
          {friends.length === 0 && <p className="text-xs text-stone-400">Add friends first, then choose who can see this.</p>}
          {friends.map((f) => (
            <button key={f.id} type="button" onClick={() => setAllowed(allowed.includes(f.id) ? allowed.filter((x) => x !== f.id) : [...allowed, f.id])} className={`rounded-full border px-3 py-1 text-xs transition active:scale-95 ${allowed.includes(f.id) ? "border-teal-600 bg-teal-600 text-white" : "border-stone-200 text-stone-600 hover:bg-stone-50"}`}>
              {f.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
