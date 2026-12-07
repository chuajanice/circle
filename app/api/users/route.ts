import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { avatarUrl, notify, one, q, run } from "@/lib/db";

// Relationship between the signed-in user (3 placeholders) and the user row `u`
const STATUS = `CASE
  WHEN EXISTS (SELECT 1 FROM friendships x WHERE x.user_id = ? AND x.friend_id = u.id) THEN 'friends'
  WHEN EXISTS (SELECT 1 FROM friend_requests x WHERE x.from_user_id = ? AND x.to_user_id = u.id) THEN 'sent'
  WHEN EXISTS (SELECT 1 FROM friend_requests x WHERE x.from_user_id = u.id AND x.to_user_id = ?) THEN 'received'
  ELSE 'none' END`;

export async function GET() {
  const me = await getUser();
  if (!me) return NextResponse.json([], { status: 401 });
  const rows = await q<{ avatar: string | null }>(
    `SELECT u.id, u.name, u.bio, ${avatarUrl("f")} AS avatar, ${STATUS} AS status
     FROM users u LEFT JOIN files f ON f.id = u.avatar_file_id WHERE u.id <> ? ORDER BY u.name`,
    [me.id, me.id, me.id, me.id]
  );
  return NextResponse.json(rows.map((r) => ({ ...r, avatar: r.avatar ?? undefined })));
}

// action: add | cancel | accept | decline | remove
export async function PUT(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const { id, action } = await req.json();
  const row = id === me.id ? undefined : await one<{ status: string }>(`SELECT ${STATUS} AS status FROM users u WHERE u.id = ?`, [me.id, me.id, me.id, id]);
  if (!row) return NextResponse.json(null, { status: 404 });
  const s = row.status;
  const pair = [me.id, id, id, me.id];

  if (action === "add" && s === "none") {
    await run("INSERT INTO friend_requests (from_user_id, to_user_id) VALUES (?, ?)", [me.id, id]);
    await notify(id, me.id, "request");
  } else if (s === "received" && action === "accept") {
    await run("INSERT INTO friendships (user_id, friend_id) VALUES (?, ?), (?, ?)", [me.id, id, id, me.id]);
    await run("DELETE FROM friend_requests WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)", pair);
    await run("DELETE FROM notifications WHERE kind = 'request' AND ((actor_id = ? AND user_id = ?) OR (actor_id = ? AND user_id = ?))", pair);
    await notify(id, me.id, "accepted");
  } else if ((s === "sent" && action === "cancel") || (s === "received" && action === "decline")) {
    await run("DELETE FROM friend_requests WHERE (from_user_id = ? AND to_user_id = ?) OR (from_user_id = ? AND to_user_id = ?)", pair);
    await run("DELETE FROM notifications WHERE kind = 'request' AND ((actor_id = ? AND user_id = ?) OR (actor_id = ? AND user_id = ?))", pair);
  } else if (s === "friends" && action === "remove") {
    await run("DELETE FROM friendships WHERE (user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)", pair);
  }
  return NextResponse.json({ ok: true });
}
