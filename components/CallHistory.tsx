"use client";
import { useEffect, useState } from "react";
import { PhoneIncoming, PhoneMissed, PhoneOutgoing } from "lucide-react";
import Avatar from "./Avatar";
import { day, duration, hm } from "@/lib/time";

type Entry = {
  id: string;
  dir: "incoming" | "outgoing";
  video: boolean;
  status: "completed" | "missed" | "rejected" | "cancelled" | "failed";
  startedAt: number;
  answeredAt?: number;
  endedAt: number;
  peer: { id: string; name: string; avatar?: string };
};

const tone: Record<Entry["status"], string> = {
  completed: "bg-emerald-50 text-emerald-700",
  missed: "bg-rose-50 text-rose-600",
  rejected: "bg-amber-50 text-amber-700",
  cancelled: "bg-stone-100 text-stone-600",
  failed: "bg-rose-50 text-rose-600",
};

export default function CallHistory() {
  const [list, setList] = useState<Entry[] | null>(null);

  useEffect(() => {
    const load = async () => {
      const r = await fetch("/api/calls");
      if (r.ok) setList(await r.json());
    };
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);

  if (list === null) return <li className="mx-3 h-20 animate-pulse rounded-xl bg-stone-100" />;
  if (list.length === 0) return <li className="px-4 py-6 text-center text-sm text-stone-400">No calls yet. Start one from a chat.</li>;

  return (
    <>
      {list.map((c) => {
        const Icon = c.status === "missed" && c.dir === "incoming" ? PhoneMissed : c.dir === "incoming" ? PhoneIncoming : PhoneOutgoing;
        return (
          <li key={c.id} className="flex animate-up gap-3 px-4 py-3">
            <Avatar name={c.peer.name} src={c.peer.avatar} />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold">{c.peer.name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${tone[c.status]}`}>{c.status}</span>
              </div>
              <p className="flex items-center gap-1.5 text-xs text-stone-500">
                <Icon size={14} />
                <span className="capitalize">{c.dir}</span> {c.video ? "video" : "audio"} call
              </p>
              <p className="text-xs text-stone-400">
                {day(c.startedAt)}. Start {hm(c.startedAt)}. End {hm(c.endedAt)}. Duration {c.answeredAt ? duration(c.endedAt - c.answeredAt) : "none"}.
              </p>
            </div>
          </li>
        );
      })}
    </>
  );
}
