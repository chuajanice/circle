import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { isFriend, newId, q, run, ts, tx } from "@/lib/db";
import { saveAll } from "@/lib/upload";

export async function GET(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json([], { status: 401 });
  const peer = new URL(req.url).searchParams.get("with");
  if (!peer || !(await isFriend(me.id, peer))) return NextResponse.json([]); // friends only

  const rows = await q<{ id: string; from: string; to: string; text: string; read: number; at: number }>(
    `SELECT m.id, m.sender_id AS \`from\`, m.recipient_id AS \`to\`, m.body AS text, m.is_read AS \`read\`, ${ts("m.created_at")} AS at
     FROM messages m WHERE (m.sender_id = ? AND m.recipient_id = ?) OR (m.sender_id = ? AND m.recipient_id = ?)
     ORDER BY m.created_at DESC, m.id LIMIT 300`,
    [me.id, peer, peer, me.id]
  );
  rows.reverse();
  await run("UPDATE messages SET is_read = 1 WHERE sender_id = ? AND recipient_id = ? AND is_read = 0", [peer, me.id]); // opening the chat marks it as read
  if (!rows.length) return NextResponse.json([]);

  const files = await q<{ messageId: string; storedName: string; name: string; type: string }>(
    "SELECT mf.message_id AS messageId, f.stored_name AS storedName, f.original_name AS name, f.mime_type AS type FROM message_files mf JOIN files f ON f.id = mf.file_id WHERE mf.message_id IN (?)",
    [rows.map((r) => r.id)]
  );
  return NextResponse.json(
    rows.map((r) => ({ ...r, read: !!r.read, files: files.filter((f) => f.messageId === r.id).map((f) => ({ url: `/api/files/${f.storedName}`, name: f.name, type: f.type })) }))
  );
}

export async function POST(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const f = await req.formData();
    const to = String(f.get("to") ?? "");
    const text = String(f.get("text") ?? "").trim().slice(0, 1000);
    if (!(await isFriend(me.id, to))) return NextResponse.json({ error: "You can only message your friends." }, { status: 403 });

    const files = await saveAll(f.getAll("files"), me.id);
    if (!text && files.length === 0) return NextResponse.json({ error: "Please enter a message or attach a file." }, { status: 400 });

    const id = newId();
    await tx(async (c) => {
      await c.query("INSERT INTO messages (id, sender_id, recipient_id, body) VALUES (?, ?, ?, ?)", [id, me.id, to, text]);
      if (files.length) await c.query("INSERT INTO message_files (message_id, file_id) VALUES ?", [files.map((x) => [id, x.id])]);
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Message error:", error);
    return NextResponse.json({ error: "Failed to send. Please try again." }, { status: 500 });
  }
}
