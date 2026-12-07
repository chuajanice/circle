import { newId, notifyMany, q, tx } from "./db";
import type { Vis } from "./store";

export const toDb = { public: "public", friends: "friends", selected: "selected", me: "only_me" } as const;
export const toClient = (v: string): Vis => (v === "only_me" ? "me" : (v as Vis));
export const parseVis = (raw: unknown, fallback: Vis): Vis => (["public", "friends", "selected", "me"] as const).find((v) => v === raw) ?? fallback;

// Creates a post with its files and audience in one transaction, then notifies the friends who may see it
export async function publishPost(authorId: string, text: string, fileIds: string[], vis: Vis, allowed: string[], kind: "post" | "avatar" = "post") {
  const friends = (await q<{ id: string }>("SELECT friend_id AS id FROM friendships WHERE user_id = ?", [authorId])).map((r) => r.id);
  const audience = vis === "selected" ? allowed.filter((id) => friends.includes(id)) : [];
  const postId = newId();
  await tx(async (c) => {
    await c.query("INSERT INTO posts (id, user_id, body, visibility) VALUES (?, ?, ?, ?)", [postId, authorId, text, toDb[vis]]);
    if (fileIds.length) await c.query("INSERT INTO post_files (post_id, file_id, position) VALUES ?", [fileIds.map((f, i) => [postId, f, i])]);
    if (audience.length) await c.query("INSERT INTO post_audience (post_id, user_id) VALUES ?", [audience.map((u) => [postId, u])]);
  });
  await notifyMany(vis === "public" || vis === "friends" ? friends : vis === "selected" ? audience : [], authorId, kind, postId);
  return postId;
}
