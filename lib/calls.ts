import { newId, one, q, run } from "./db";

export const RING_MS = 3 * 60 * 1000; // unanswered calls become "missed" after 3 minutes

// WebRTC set-up messages are short-lived, so they stay in memory. Finished calls are stored in the `calls` table.
type Signal = { id: string; from: string; to: string; type: string; data: unknown; at: number };
const g = globalThis as unknown as { __signals?: Signal[]; __expired?: number };
const signals = (g.__signals ??= []);

export const pushSignal = (from: string, to: string, type: string, data?: unknown) => void signals.push({ id: newId(), from, to, type, data, at: Date.now() });

export function takeSignals(userId: string) {
  const mine: Signal[] = [];
  const keep: Signal[] = [];
  for (const s of signals) if (Date.now() - s.at < RING_MS) (s.to === userId ? mine : keep).push(s);
  signals.splice(0, signals.length, ...keep);
  return mine;
}

const ACTIVE = "status IN ('ringing', 'connected') AND ((caller_id = ? AND callee_id = ?) OR (caller_id = ? AND callee_id = ?))";
const latest = (a: string, b: string) =>
  one<{ id: string; caller: string; answered: number }>(`SELECT id, caller_id AS caller, answered_at IS NOT NULL AS answered FROM calls WHERE ${ACTIVE} ORDER BY started_at DESC LIMIT 1`, [a, b, b, a]);
const finish = (id: string, status: string) => run("UPDATE calls SET status = ?, ended_at = NOW(3) WHERE id = ? AND status IN ('ringing', 'connected')", [status, id]);

export async function logOffer(from: string, to: string, video: boolean) {
  await run(`UPDATE calls SET status = IF(answered_at IS NULL, 'missed', 'completed'), ended_at = NOW(3) WHERE ${ACTIVE}`, [from, to, to, from]); // close leftovers
  await run("INSERT INTO calls (id, caller_id, callee_id, is_video) VALUES (?, ?, ?, ?)", [newId(), from, to, video ? 1 : 0]);
}

export async function logAnswer(from: string, to: string) {
  const c = await latest(from, to);
  if (c && !c.answered) await run("UPDATE calls SET status = 'connected', answered_at = NOW(3) WHERE id = ? AND status = 'ringing'", [c.id]);
}

export async function logEnd(from: string, to: string, reason?: string, video?: boolean) {
  const c = await latest(from, to);
  if (!c) {
    // the caller failed before the call could ring (for example the camera was blocked)
    if (reason === "failed" && typeof video === "boolean") await run("INSERT INTO calls (id, caller_id, callee_id, is_video, status, ended_at) VALUES (?, ?, ?, ?, 'failed', NOW(3))", [newId(), from, to, video ? 1 : 0]);
    return;
  }
  if (reason === "failed") await finish(c.id, "failed");
  else if (c.answered) await finish(c.id, "completed");
  else if (reason === "timeout") await finish(c.id, "missed");
  else await finish(c.id, c.caller === from ? "cancelled" : "rejected");
}

// Safety net (checked every few seconds): ringing for over 3 minutes becomes missed and both screens stop ringing
export async function expire() {
  if (Date.now() - (g.__expired ?? 0) < 5000) return;
  g.__expired = Date.now();
  const stale = await q<{ id: string; caller: string; callee: string }>("SELECT id, caller_id AS caller, callee_id AS callee FROM calls WHERE status = 'ringing' AND started_at < NOW(3) - INTERVAL 180 SECOND");
  for (const c of stale) {
    if (!(await finish(c.id, "missed")).affectedRows) continue;
    pushSignal(c.caller, c.callee, "end", { reason: "timeout" });
    pushSignal(c.callee, c.caller, "end", { reason: "timeout" });
  }
}

