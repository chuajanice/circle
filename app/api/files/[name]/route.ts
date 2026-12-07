import { readFile } from "fs/promises";
import path from "path";
import { getUser } from "@/lib/auth";
import { one } from "@/lib/db";

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  if (!(await getUser())) return new Response("Unauthorized", { status: 401 });
  const name = path.basename((await params).name);
  const meta = await one<{ mime_type: string; original_name: string }>("SELECT mime_type, original_name FROM files WHERE stored_name = ?", [name]);
  if (!meta) return new Response("Not found", { status: 404 });
  try {
    const buf = await readFile(path.join(process.cwd(), "uploads", name));
    // Only safe media is shown inline. Anything else (html, svg, scripts...) is always downloaded.
    const inline = /^(image\/(?!svg)|video\/|audio\/)/.test(meta.mime_type) || meta.mime_type === "application/pdf";
    const headers: Record<string, string> = { "Content-Type": meta.mime_type, "X-Content-Type-Options": "nosniff" };
    if (!inline || new URL(req.url).searchParams.has("download")) headers["Content-Disposition"] = `attachment; filename*=UTF-8''${encodeURIComponent(meta.original_name)}`;
    return new Response(new Uint8Array(buf), { headers });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
