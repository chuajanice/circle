import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { notifyMany, q, run } from "@/lib/db";
import { parseVis, publishPost } from "@/lib/posts";
import { saveFile } from "@/lib/upload";

export async function PATCH(req: Request) {
  const me = await getUser();
  if (!me) return NextResponse.json(null, { status: 401 });
  const f = await req.formData();
  const name = String(f.get("name") ?? "").trim().slice(0, 40) || me.name;
  const bio = typeof f.get("bio") === "string" ? String(f.get("bio")).slice(0, 160) : me.bio;
  await run("UPDATE users SET name = ?, bio = ? WHERE id = ?", [name, bio, me.id]);

  const pic = f.get("avatar");
  if (pic instanceof File && pic.size && pic.type.startsWith("image/")) {
    const att = await saveFile(pic, me.id);
    await run("UPDATE users SET avatar_file_id = ? WHERE id = ?", [att.id, me.id]);
    // the new picture is also posted, with the audience the user chose
    await publishPost(me.id, "Updated their profile picture", [att.id], parseVis(String(f.get("vis")), "friends"), f.getAll("allowed").map(String), "avatar");
  }
  if (name !== me.name || bio !== me.bio) {
    const friends = await q<{ id: string }>("SELECT friend_id AS id FROM friendships WHERE user_id = ?", [me.id]);
    await notifyMany(friends.map((r) => r.id), me.id, "profile");
  }
  return NextResponse.json({ ok: true });
}
