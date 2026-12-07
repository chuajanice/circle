import Feed from "@/components/Feed";
import { getUser } from "@/lib/auth";

export default async function Home() {
  const me = (await getUser())!;
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold tracking-tight">Hey {me.name.split(" ")[0]}, what&apos;s new?</h1>
      <Feed me={{ id: me.id, name: me.name, avatar: me.avatar }} />
    </>
  );
}
