import { redirect } from "next/navigation";
import Shell from "@/components/Shell";
import { getUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await getUser();
  if (!me) redirect("/login");
  return <Shell name={me.name} avatar={me.avatar}>{children}</Shell>;
}
