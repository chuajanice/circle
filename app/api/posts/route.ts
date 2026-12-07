import { NextResponse } from "next/server";
import { unlink } from "fs/promises";
import path from "path";
import { getUser } from "@/lib/auth";
import { avatarUrl, newId, one, q, run, ts, tx, VISIBLE } from "@/lib/db";
import { parseVis, publishPost, toClient, toDb } from "@/lib/posts";
import { saveAll } from "@/lib/upload";

type Row = { id: string; userId: string; text: string; vis: string; at: number; aName: string; aAvatar: string | null };

export async function GET(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json([], { status: 401 });
  const only = new URL(req.url).searchParams.get("user");
  const rows = await q<Row>(
    `SELECT p.id, p.user_id AS userId, p.body AS text, p.visibility AS vis, ${ts("p.created_at")} AS at, u.name AS aName, ${avatarUrl("f")} AS aAvatar
     FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN files f ON f.id = u.avatar_file_id
     WHERE ${only ? "p.user_id = ? AND " : ""}${VISIBLE} ORDER BY p.created_at DESC LIMIT 100`,
    [...(only ? [only] : []), me.id, me.id, me.id]
  );
  if (!rows.length) return NextResponse.json([]);
  const ids = rows.map((r) => r.id);
  const files = await q<{ postId: string; storedName: string; name: string; type: string }>(
    "SELECT pf.post_id AS postId, f.stored_name AS storedName, f.original_name AS name, f.mime_type AS type FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id IN (?) ORDER BY pf.position",
    [ids]
  );
  const likes = await q<{ postId: string; userId: string }>("SELECT post_id AS postId, user_id AS userId FROM post_likes WHERE post_id IN (?)", [ids]);
  const audience = await q<{ postId: string; userId: string }>("SELECT post_id AS postId, user_id AS userId FROM post_audience WHERE post_id IN (?)", [ids]);

  return NextResponse.json(
    rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      text: r.text,
      vis: toClient(r.vis),
      at: r.at,
      allowed: r.userId === me.id ? audience.filter((a) => a.postId === r.id).map((a) => a.userId) : [], // only the owner sees the chosen audience
      files: files.filter((f) => f.postId === r.id).map((f) => ({ url: `/api/files/${f.storedName}`, name: f.name, type: f.type })),
      likes: likes.filter((l) => l.postId === r.id).map((l) => l.userId),
      author: { id: r.userId, name: r.aName, avatar: r.aAvatar ?? undefined },
    }))
  );
}

export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const form = await req.formData();
  const text = String(form.get("text") ?? "").trim().slice(0, 5000);
  const files = await saveAll(form.getAll("files"), me.id);
  if (!text && !files.length) return NextResponse.json({ error: "Write something or attach a file." }, { status: 400 });
  await publishPost(me.id, text, files.map((f) => f.id), parseVis(String(form.get("vis")), "public"), form.getAll("allowed").map(String));
  return NextResponse.json({ ok: true });
}

// Like / unlike. The owner gets ONE notification per post, and its number of likes is counted live.
export async function PUT(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const { id } = await req.json();
  const post = await one<{ owner: string }>(`SELECT p.user_id AS owner FROM posts p WHERE p.id = ? AND ${VISIBLE}`, [id, me.id, me.id, me.id]);
  if (!post) return NextResponse.json(null, { status: 404 });

  const liked = await one("SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ?", [id, me.id]);
  if (liked) await run("DELETE FROM post_likes WHERE post_id = ? AND user_id = ?", [id, me.id]);
  else await run("INSERT INTO post_likes (post_id, user_id) VALUES (?, ?)", [id, me.id]);

  if (post.owner !== me.id) {
    const others = (await one<{ n: number }>("SELECT COUNT(*) AS n FROM post_likes WHERE post_id = ? AND user_id <> ?", [id, post.owner]))?.n ?? 0;
    if (others === 0) await run("DELETE FROM notifications WHERE user_id = ? AND kind = 'like' AND post_id = ?", [post.owner, id]);
    else if (!liked)
      await run(
        "INSERT INTO notifications (id, user_id, actor_id, kind, post_id) VALUES (?, ?, ?, 'like', ?) ON DUPLICATE KEY UPDATE actor_id = VALUES(actor_id), is_read = 0, created_at = CURRENT_TIMESTAMP(3)",
        [newId(), post.owner, me.id, id]
      );
  }
  return NextResponse.json({ ok: true });
}

// Edit the text and/or change who can see a post (owner only)
export async function PATCH(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const { id, text, vis, allowed } = await req.json();
  const post = await one<{ files: number }>("SELECT (SELECT COUNT(*) FROM post_files pf WHERE pf.post_id = p.id) AS files FROM posts p WHERE p.id = ? AND p.user_id = ?", [id, me.id]);
  if (!post) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  if (typeof text === "string") {
    const body = text.trim().slice(0, 5000);
    if (!body && !post.files) return NextResponse.json({ error: "A post needs some text or a file." }, { status: 400 });
    await run("UPDATE posts SET body = ? WHERE id = ?", [body, id]);
  }

  if (vis !== undefined) {
    const v = (["public", "friends", "selected", "me"] as const).find((x) => x === vis);
    if (!v) return NextResponse.json({ error: "Choose who can see this post." }, { status: 400 });
    const friends = (await q<{ id: string }>("SELECT friend_id AS id FROM friendships WHERE user_id = ?", [me.id])).map((r) => r.id);
    const chosen = v === "selected" ? (Array.isArray(allowed) ? allowed.map(String) : []).filter((x: string) => friends.includes(x)) : [];
    if (v === "selected" && !chosen.length) return NextResponse.json({ error: "Pick at least one friend." }, { status: 400 });
    await tx(async (c) => {
      await c.query("UPDATE posts SET visibility = ? WHERE id = ?", [toDb[v], id]);
      await c.query("DELETE FROM post_audience WHERE post_id = ?", [id]);
      if (chosen.length) await c.query("INSERT INTO post_audience (post_id, user_id) VALUES ?", [chosen.map((u: string) => [id, u])]);
    });
    // people who can no longer see the post lose its "new post" notification
    await run(`DELETE n FROM notifications n JOIN posts p ON p.id = n.post_id WHERE n.post_id = ? AND n.kind IN ('post', 'avatar') AND NOT ${VISIBLE.replaceAll("?", "n.user_id")}`, [id]);
  }
  return NextResponse.json({ ok: true });
}

// Delete a post (owner only). Its likes, audience, attachment links and notifications are removed by the database.
export async function DELETE(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const { id } = await req.json();
  if (!(await one("SELECT id FROM posts WHERE id = ? AND user_id = ?", [id, me.id]))) return NextResponse.json({ error: "Post not found." }, { status: 404 });

  // attached files are removed too, except a picture that is still someone's profile picture
  const files = await q<{ id: string; storedName: string }>(
    "SELECT f.id, f.stored_name AS storedName FROM post_files pf JOIN files f ON f.id = pf.file_id WHERE pf.post_id = ? AND NOT EXISTS (SELECT 1 FROM users u WHERE u.avatar_file_id = f.id)",
    [id]
  );
  await run("DELETE FROM posts WHERE id = ?", [id]);
  if (files.length) {
    await run("DELETE FROM files WHERE id IN (?)", [files.map((f) => f.id)]);
    await Promise.all(files.map((f) => unlink(path.join(process.cwd(), "uploads", f.storedName)).catch(() => {})));
  }
  return NextResponse.json({ ok: true });
}
