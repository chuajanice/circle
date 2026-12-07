import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { newId, run } from "./db";
import type { Att } from "./store";

export type Saved = Att & { id: string };

// Saves the file in /uploads and records it in the `files` table
export async function saveFile(f: File, ownerId: string): Promise<Saved> {
  const dir = path.join(process.cwd(), "uploads");
  await mkdir(dir, { recursive: true });
  const id = newId();
  const stored = `${id}-${f.name.replace(/[^\w.-]/g, "_").slice(-100)}`;
  const type = f.type || "application/octet-stream";
  await writeFile(path.join(dir, stored), Buffer.from(await f.arrayBuffer()));
  await run("INSERT INTO files (id, owner_id, stored_name, original_name, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?, ?)", [id, ownerId, stored, f.name.slice(0, 255), type, f.size]);
  return { id, url: `/api/files/${stored}`, name: f.name, type };
}

export async function saveAll(list: FormDataEntryValue[], ownerId: string) {
  const out: Saved[] = [];
  for (const f of list) if (f instanceof File && f.size) out.push(await saveFile(f, ownerId));
  return out;
}
