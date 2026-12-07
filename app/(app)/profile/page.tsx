import Feed from "@/components/Feed";
import ProfileEditor from "@/components/ProfileEditor";
import { getUser } from "@/lib/auth";

export default async function Profile() {
  const me = (await getUser())!;
  return (
    <div className="space-y-4">
      <ProfileEditor name={me.name} email={me.email} bio={me.bio} avatar={me.avatar} />
      <h2 className="px-1 pt-2 text-sm font-semibold text-stone-500">Your posts</h2>
      <Feed me={{ id: me.id, name: me.name, avatar: me.avatar }} user={me.id} />
    </div>
  );
}
