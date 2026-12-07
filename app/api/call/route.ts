import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { avatarUrl, isFriend, q } from "@/lib/db";
import { expire, logAnswer, logEnd, logOffer, pushSignal, takeSignals } from "@/lib/calls";

// Signaling only: the browsers exchange offer / answer / ice / end messages here,
// then the audio and video flow directly between the two devices (WebRTC).
// The same messages keep the call history in the `calls` table (lib/calls.ts).
export async function GET() {
  const me = await getUser();
  if (!me) return NextResponse.json([], { status: 401 });
  await expire();
  const mine = takeSignals(me.id);
  if (!mine.length) return NextResponse.json([]);
  const people = await q<{ id: string; name: string; avatar: string | null }>(
    `SELECT u.id, u.name, ${avatarUrl("f")} AS avatar FROM users u LEFT JOIN files f ON f.id = u.avatar_file_id WHERE u.id IN (?)`,
    [[...new Set(mine.map((s) => s.from))]]
  );
  return NextResponse.json(
    mine.map((s) => {
      const u = people.find((p) => p.id === s.from);
      return { ...s, name: u?.name ?? "Friend", avatar: u?.avatar ?? undefined };
    })
  );
}

export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const { to, type, data } = await req.json();
  if (!["offer", "answer", "ice", "end"].includes(type) || !(await isFriend(me.id, String(to)))) return NextResponse.json(null, { status: 400 });

  if (type === "offer") await logOffer(me.id, to, !!data?.video);
  else if (type === "answer") await logAnswer(me.id, to);
  else if (type === "end") await logEnd(me.id, to, data?.reason, data?.video);

  pushSignal(me.id, to, type, data);
  return NextResponse.json({ ok: true });
}
