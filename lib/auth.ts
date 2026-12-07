import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { avatarUrl, one, run } from "./db";

export type Me = { id: string; name: string; email: string; bio: string; avatar?: string };
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// Login creates a random token: the browser keeps the token, the database keeps only its hash
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  await run("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, NOW() + INTERVAL 7 DAY)", [sha(token), userId]);
  return token;
}

export async function endSession() {
  const token = (await cookies()).get("sid")?.value;
  if (token) await run("DELETE FROM sessions WHERE token_hash = ?", [sha(token)]);
}

export async function getUser(): Promise<Me | null> {
  const token = (await cookies()).get("sid")?.value;
  if (!token) return null;
  const u = await one<Me & { avatar: string | null }>(
    `SELECT u.id, u.name, u.email, u.bio, ${avatarUrl("f")} AS avatar
     FROM sessions s JOIN users u ON u.id = s.user_id LEFT JOIN files f ON f.id = u.avatar_file_id
     WHERE s.token_hash = ? AND s.expires_at > NOW()`,
    [sha(token)]
  );
  return u ? { ...u, avatar: u.avatar ?? undefined } : null;
}
