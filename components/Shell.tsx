"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, Home, LogOut, MessageCircle, User, UserPlus, Users } from "lucide-react";
import Avatar from "./Avatar";
import CallLayer from "./CallLayer";

type Kind = "request" | "accepted" | "post" | "avatar" | "profile" | "like";
type Notifs = { chats: Record<string, number>; requests: number; posts: { id: string; kind: Kind; from: string; name: string; likes: number; read: boolean; at: number }[] };

const nav = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/friends", label: "Find friends", Icon: Users },
  { href: "/requests", label: "Requests", Icon: UserPlus },
  { href: "/messages", label: "Messages", Icon: MessageCircle },
  { href: "/profile", label: "Profile", Icon: User },
];

const say: Record<Kind, string> = {
  request: "sent you a friend request",
  accepted: "accepted your friend request",
  post: "shared a new post",
  avatar: "updated their profile picture",
  profile: "updated their profile",
  like: "liked your post",
};

const Badge = ({ n, abs }: { n: number; abs?: boolean }) =>
  n > 0 ? (
    <span key={n} className={`grid min-w-5 animate-pop place-items-center rounded-full bg-rose-500 px-1.5 text-xs font-semibold text-white ${abs ? "absolute -right-2 -top-1.5" : "ml-auto"}`}>
      {n}
    </span>
  ) : null;

export default function Shell({ name, avatar, children }: { name: string; avatar?: string; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [n, setN] = useState<Notifs>({ chats: {}, requests: 0, posts: [] });
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    const r = await fetch("/api/notifs");
    if (r.ok) setN(await r.json());
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 4000);
    return () => clearInterval(t);
  }, [load]);

  const counts: Record<string, number> = { "/requests": n.requests, "/messages": Object.values(n.chats).reduce((a, b) => a + b, 0) };
  const newPosts = n.posts.filter((p) => !p.read).length;
  const toggle = async () => {
    setOpen(!open);
    if (!open && newPosts) await fetch("/api/notifs", { method: "POST" });
  };
  const out = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    router.replace("/login");
  };

  const logo = (
    <div className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-600 text-white">C</span>Circle
    </div>
  );
  const bell = (
    <button onClick={toggle} aria-label="Notifications" className="relative rounded-xl p-2 text-stone-500 transition hover:bg-stone-100 active:scale-90">
      <Bell size={20} />
      <Badge n={newPosts} abs />
    </button>
  );

  return (
    <>
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-stone-200 bg-white/90 px-4 py-2 backdrop-blur md:hidden">
        {logo}
        <div className="flex items-center">
          {bell}
          <button onClick={out} aria-label="Log out" className="rounded-xl p-2 text-stone-500 transition hover:bg-rose-50 hover:text-rose-600 active:scale-90">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <CallLayer />

      {open && (
        <div className="fixed left-3 right-3 top-14 z-30 max-h-96 animate-up overflow-y-auto rounded-2xl border border-stone-200 bg-white p-2 shadow-xl md:left-64 md:right-auto md:top-6 md:w-80">
          <p className="px-3 py-2 text-sm font-semibold">Notifications</p>
          {n.posts.length === 0 && <p className="px-3 pb-3 text-sm text-stone-400">Nothing new. Add friends to see their new posts here.</p>}
          {n.posts.map((p) => (
            <Link key={p.id} href={p.kind === "request" ? "/requests" : p.kind === "post" ? "/" : p.kind === "like" ? "/profile" : `/u/${p.from}`} onClick={() => setOpen(false)} className={`block rounded-xl px-3 py-2 text-sm transition hover:bg-stone-50 ${p.read ? "text-stone-500" : "bg-teal-50 font-semibold text-teal-900"}`}>
              {p.kind === "like" && p.likes > 1 ? `${p.name} and ${p.likes - 1} ${p.likes === 2 ? "other" : "others"} liked your post` : `${p.name} ${say[p.kind]}`}
              <span className="block text-xs font-normal text-stone-400">{new Date(p.at).toLocaleString()}</span>
            </Link>
          ))}
        </div>
      )}

      <div className="app-shell">
        <aside className="app-sidebar hidden flex-col justify-between p-5 md:flex">
          <div>
            <div className="mb-8 flex items-center justify-between">
              {logo}
              {bell}
            </div>
            <nav className="space-y-1">
              {nav.map(({ href, label, Icon }) => (
                <Link key={href} href={href} className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition hover:translate-x-1 ${path === href ? "bg-teal-50 text-teal-700" : "text-stone-500 hover:bg-stone-100"}`}>
                  <Icon size={20} className="transition group-hover:scale-110" />
                  {label}
                  <Badge n={counts[href] ?? 0} />
                </Link>
              ))}
            </nav>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-3 px-3">
              <Avatar name={name} src={avatar} size={32} />
              <span className="truncate text-sm font-medium">{name}</span>
            </div>
            <button onClick={out} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-stone-500 transition hover:bg-rose-50 hover:text-rose-600">
              <LogOut size={20} /> Log out
            </button>
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-3 pb-24 pt-4 md:px-6 md:pb-8">
          <div className="page-content">
            {children}
          </div>
        </main>

        <nav className="mobile-nav md:hidden">
          {nav.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-xs font-medium transition active:scale-90 ${path === href ? "text-teal-700" : "text-stone-400"}`}>
              <span className="relative">
                <Icon size={22} />
                <Badge n={counts[href] ?? 0} abs />
              </span>
              {label.replace("Find friends", "Friends")}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
