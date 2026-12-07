import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { avatarUrl, q, ts } from "@/lib/db";
import { expire } from "@/lib/calls";

// Call history for the signed-in user (finished calls only)
export async function GET() {
  const me = await getUser();
  if (!me) return NextResponse.json([], { status: 401 });
  await expire();
  const rows = await q<{ id: string; caller: string; video: number; status: string; startedAt: number; answeredAt: number | null; endedAt: number; peerId: string; peerName: string; peerAvatar: string | null }>(
    `SELECT c.id, c.caller_id AS caller, c.is_video AS video, c.status, ${ts("c.started_at")} AS startedAt, ${ts("c.answered_at")} AS answeredAt, ${ts("c.ended_at")} AS endedAt,
       u.id AS peerId, u.name AS peerName, ${avatarUrl("f")} AS peerAvatar
     FROM calls c JOIN users u ON u.id = IF(c.caller_id = ?, c.callee_id, c.caller_id) LEFT JOIN files f ON f.id = u.avatar_file_id
     WHERE c.ended_at IS NOT NULL AND (c.caller_id = ? OR c.callee_id = ?) ORDER BY c.started_at DESC LIMIT 50`,
    [me.id, me.id, me.id]
  );
  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      dir: r.caller === me.id ? "outgoing" : "incoming",
      video: !!r.video,
      status: r.status,
      startedAt: r.startedAt,
      answeredAt: r.answeredAt ?? undefined,
      endedAt: r.endedAt,
      peer: { id: r.peerId, name: r.peerName, avatar: r.peerAvatar ?? undefined },
    }))
  );
}
