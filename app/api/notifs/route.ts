import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { one, q, run, ts } from "@/lib/db";

export async function GET() {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const unread = await q<{ id: string; n: number }>("SELECT sender_id AS id, COUNT(*) AS n FROM messages WHERE recipient_id = ? AND is_read = 0 GROUP BY sender_id", [me.id]);
  const posts = await q<{ id: string; kind: string; from: string; name: string; read: number; at: number; likes: number }>(
    `SELECT n.id, n.kind, n.actor_id AS \`from\`, a.name, n.is_read AS \`read\`, ${ts("n.created_at")} AS at,
       (SELECT COUNT(*) FROM post_likes l WHERE l.post_id = n.post_id AND l.user_id <> n.user_id) AS likes
     FROM notifications n JOIN users a ON a.id = n.actor_id WHERE n.user_id = ? ORDER BY n.created_at DESC LIMIT 20`,
    [me.id]
  );
  const pending = await one<{ n: number }>("SELECT COUNT(*) AS n FROM friend_requests WHERE to_user_id = ?", [me.id]);
  return NextResponse.json({
    chats: Object.fromEntries(unread.map((r) => [r.id, r.n])),
    posts: posts.map((p) => ({ ...p, read: !!p.read })),
    requests: pending?.n ?? 0,
  });
}

export async function POST() {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  await run("UPDATE notifications SET is_read = 1 WHERE user_id = ?", [me.id]);
  return NextResponse.json({ ok: true });
}
