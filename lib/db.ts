import { createPool, type Pool, type PoolConnection, type ResultSetHeader } from "mysql2/promise";
import { randomUUID } from "node:crypto";

// Connection settings come from .env.local (see .env.local.example)
const g = globalThis as unknown as { __pool?: Pool };
export const pool = (g.__pool ??= createPool({
  host: process.env.DB_HOST ?? "localhost",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD ?? "",
  database: process.env.DB_NAME ?? "circle",
  charset: "utf8mb4",
  connectionLimit: 10,
}));

export const newId = () => randomUUID();
export const ts = (col: string) => `CAST(UNIX_TIMESTAMP(${col}) * 1000 AS UNSIGNED)`; // DATETIME -> milliseconds
export const avatarUrl = (alias: string) => `IF(${alias}.id IS NULL, NULL, CONCAT('/api/files/', ${alias}.stored_name))`;

export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = []) {
  const [rows] = await pool.query(sql, params);
  return rows as unknown as T[];
}
export const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await q<T>(sql, params))[0];
export async function run(sql: string, params: unknown[] = []) {
  const [res] = await pool.query(sql, params);
  return res as unknown as ResultSetHeader;
}
export async function tx<T>(fn: (c: PoolConnection) => Promise<T>) {
  const c = await pool.getConnection();
  try {
    await c.beginTransaction();
    const r = await fn(c);
    await c.commit();
    return r;
  } catch (e) {
    await c.rollback();
    throw e;
  } finally {
    c.release();
  }
}

export const isFriend = async (a: string, b: string) => !!(await one("SELECT 1 FROM friendships WHERE user_id = ? AND friend_id = ?", [a, b]));

// Posts a viewer may see. Needs the viewer id three times, and the posts table aliased as `p`.
export const VISIBLE = `(p.user_id = ? OR p.visibility = 'public'
  OR (p.visibility = 'friends' AND EXISTS (SELECT 1 FROM friendships fr WHERE fr.user_id = p.user_id AND fr.friend_id = ?))
  OR (p.visibility = 'selected' AND EXISTS (SELECT 1 FROM post_audience pa WHERE pa.post_id = p.id AND pa.user_id = ?)))`;

export async function notifyMany(to: string[], from: string, kind: string, postId: string | null = null) {
  if (!to.length) return;
  await pool.query("INSERT INTO notifications (id, user_id, actor_id, kind, post_id) VALUES ?", [to.map((u) => [newId(), u, from, kind, postId])]);
}
export const notify = (to: string, from: string, kind: string, postId: string | null = null) => notifyMany([to], from, kind, postId);
