import { notFound, redirect } from "next/navigation";
import Feed from "@/components/Feed";
import ProfileEditor from "@/components/ProfileEditor";
import { getUser } from "@/lib/auth";
import { avatarUrl, one } from "@/lib/db";

// Another user's profile. The feed API only returns posts this viewer is allowed to see.
export default async function UserProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = (await getUser())!;
  if (id === me.id) redirect("/profile");
  const u = await one<{ id: string; name: string; bio: string; avatar: string | null }>(
    `SELECT u.id, u.name, u.bio, ${avatarUrl("f")} AS avatar FROM users u LEFT JOIN files f ON f.id = u.avatar_file_id WHERE u.id = ?`,
    [id]
  );
  if (!u) notFound();
  return (
    <div className="space-y-4">
      <ProfileEditor name={u.name} email="" bio={u.bio} avatar={u.avatar ?? undefined} readOnly />
      <h2 className="px-1 pt-2 text-sm font-semibold text-stone-500">Posts by {u.name.split(" ")[0]}</h2>
      <Feed me={{ id: me.id, name: me.name, avatar: me.avatar }} user={u.id} />
    </div>
  );
}
