import { PhoneIncoming, PhoneMissed, PhoneOff, PhoneOutgoing } from "lucide-react";
import { duration, hm } from "@/lib/time";

export type CallEntry = {
  id: string;
  dir: "incoming" | "outgoing";
  video: boolean;
  status: "completed" | "missed" | "rejected" | "cancelled" | "failed";
  startedAt: number;
  answeredAt?: number;
  endedAt: number;
  peer: { id: string; name: string; avatar?: string };
};

// A call shown inside the conversation, between the messages
export default function CallEvent({ c }: { c: CallEntry }) {
  const kind = c.video ? "video" : "audio";
  const Kind = c.video ? "Video" : "Audio";
  const inc = c.dir === "incoming";
  const text = {
    completed: `${inc ? "Incoming" : "Outgoing"} ${kind} call`,
    missed: inc ? `Missed ${kind} call` : `No answer to your ${kind} call`,
    rejected: inc ? `You declined a ${kind} call` : `Your ${kind} call was declined`,
    cancelled: inc ? `Cancelled ${kind} call` : `You cancelled a ${kind} call`,
    failed: `${Kind} call failed`,
  }[c.status];
  const Icon = c.status === "failed" ? PhoneOff : c.status === "missed" && inc ? PhoneMissed : inc ? PhoneIncoming : PhoneOutgoing;
  const bad = c.status === "missed" || c.status === "failed";

  return (
    <div className="flex animate-up justify-center">
      <div className="flex max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-0.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-1.5 text-xs shadow-sm">
        <Icon size={14} className={bad ? "text-rose-500" : "text-teal-600"} />
        <span className={`font-medium ${bad ? "text-rose-600" : "text-stone-700"}`}>{text}</span>
        <span className="text-stone-400">
          {hm(c.startedAt)} to {hm(c.endedAt)}
          {c.answeredAt ? `, ${duration(c.endedAt - c.answeredAt)}` : ""}
        </span>
      </div>
    </div>
  );
}
