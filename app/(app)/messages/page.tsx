import Chat from "@/components/Chat";
import { getUser } from "@/lib/auth";
import { avatarUrl, q } from "@/lib/db";

export default async function Messages({ searchParams }: { searchParams: Promise<{ with?: string }> }) {
  const me = (await getUser())!;
  const { with: w } = await searchParams;
  const rows = await q<{ id: string; name: string; avatar: string | null }>(
    `SELECT u.id, u.name, ${avatarUrl("f")} AS avatar FROM friendships fr JOIN users u ON u.id = fr.friend_id LEFT JOIN files f ON f.id = u.avatar_file_id WHERE fr.user_id = ? ORDER BY u.name`,
    [me.id]
  );
  const people = rows.map((r) => ({ ...r, avatar: r.avatar ?? undefined }));
  return <Chat meId={me.id} people={people} initial={people.some((p) => p.id === w) ? w : undefined} />;
}
