"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileText, Film, Globe, Heart, Image as ImageIcon, Lock, MoreHorizontal, Paperclip, Pencil, Send, Trash2, UserCheck, Users, X } from "lucide-react";
import Link from "next/link";
import { createPortal } from "react-dom";
import Avatar from "./Avatar";
import VisPicker from "./VisPicker";
import type { Att, Post } from "@/lib/store";

type FeedPost = Post & { author: { id: string; name: string; avatar?: string } };
type Me = { id: string; name: string; avatar?: string };

const ago = (t: number) => {
  const s = (Date.now() - t) / 1000;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)}m ago` : s < 86400 ? `${Math.floor(s / 3600)}h ago` : new Date(t).toLocaleDateString();
};

const visIcon = { public: Globe, friends: Users, selected: UserCheck, me: Lock } as const;
const vlabels = { public: "Public", friends: "Friends", selected: "Selected friends", me: "Only me" } as const;

function Composer({ me, onPosted }: { me: Me; onPosted: () => void }) {
  const [text, setText] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const [vis, setVis] = useState("public");
  const [allowed, setAllowed] = useState<string[]>([]);
  const [friends, setFriends] = useState<{ id: string; name: string }[]>([]);
  useEffect(() => {
    fetch("/api/users").then((r) => r.json()).then((u: { id: string; name: string; status: string }[]) => setFriends(u.filter((x) => x.status === "friends")));
  }, []);

  const choose = (accept: string) => {
    if (!picker.current) return;
    picker.current.accept = accept;
    picker.current.click();
  };
  const submit = async () => {
    setBusy(true);
    const fd = new FormData();
    fd.append("text", text);
    fd.append("vis", vis);
    allowed.forEach((a) => fd.append("allowed", a));
    files.forEach((f) => fd.append("files", f));
    await fetch("/api/posts", { method: "POST", body: fd });
    setText("");
    setFiles([]);
    setBusy(false);
    onPosted();
  };

  return (
    <div className="card p-4">
      <div className="flex gap-3">
        <Avatar name={me.name} src={me.avatar} />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="What's on your mind?"
          className="input resize-none border-0 bg-stone-50"
        />
      </div>
      {files.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {files.map((f, i) => (
            <span key={i} className="inline-flex animate-up items-center gap-1.5 rounded-full bg-teal-50 py-1 pl-3 pr-1.5 text-xs text-teal-800">
              {f.name.length > 26 ? f.name.slice(0, 24) + "…" : f.name}
              <button aria-label={`Remove ${f.name}`} onClick={() => setFiles(files.filter((_, j) => j !== i))} className="rounded-full p-0.5 hover:bg-teal-100">
                <X size={14} />
              </button>
            </span>
          ))}
        </div>
      )}
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          setFiles([...files, ...Array.from(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      {vis === "selected" && (
        <div className="mt-3 flex animate-up flex-wrap gap-2">
          {friends.length === 0 ? (
            <p className="text-xs text-stone-400">Add friends first, then choose who can see this post.</p>
          ) : (
            friends.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setAllowed(allowed.includes(f.id) ? allowed.filter((x) => x !== f.id) : [...allowed, f.id])}
                className={`rounded-full border px-3 py-1 text-xs transition active:scale-95 ${allowed.includes(f.id) ? "border-teal-600 bg-teal-600 text-white" : "border-stone-200 text-stone-600 hover:bg-stone-50"}`}
              >
                {f.name}
              </button>
            ))
          )}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 text-stone-500">
          {(
            [
              ["image/*", ImageIcon, "Add photo"],
              ["video/*", Film, "Add video"],
              ["", Paperclip, "Add file"],
            ] as const
          ).map(([accept, Icon, label]) => (
            <button key={label} onClick={() => choose(accept)} aria-label={label} title={label} className="rounded-xl p-2 transition hover:-translate-y-0.5 hover:bg-teal-50 hover:text-teal-700 active:scale-90">
              <Icon size={20} />
            </button>
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
        <select aria-label="Who can see this post" value={vis} onChange={(e) => setVis(e.target.value)} className="input w-auto py-2 pr-8">
          {Object.entries(vlabels).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <button className="btn" disabled={busy || (!text.trim() && !files.length) || (vis === "selected" && !allowed.length)} onClick={submit}>
          <Send size={16} />
          {busy ? "Posting…" : "Post"}
        </button>
        </div>
      </div>
    </div>
  );
}

function Lightbox({ f, onClose }: { f: Att; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={f.name} onClick={onClose} className="fixed inset-0 z-[70] flex animate-up flex-col bg-black/90">
      <div onClick={(e) => e.stopPropagation()} className="flex items-center justify-between gap-3 p-4 text-white">
        <p className="truncate text-sm">{f.name}</p>
        <div className="flex shrink-0 gap-2">
          <a href={`${f.url}?download=1`} download={f.name} className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-sm font-medium transition hover:bg-white/25 active:scale-95">
            <Download size={18} />
            Download
          </a>
          <button onClick={onClose} aria-label="Close full screen" className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25 active:scale-90">
            <X size={20} />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 items-center justify-center p-4 pt-0">
        <img src={f.url} alt={f.name} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full rounded-lg object-contain" />
      </div>
    </div>,
    document.body
  );
}

export function Media({ f }: { f: Att }) {
  const [open, setOpen] = useState(false);
  if (f.type.startsWith("image/"))
    return (
      <>
        <button type="button" onClick={() => setOpen(true)} aria-label={`View ${f.name} full screen`} className="block w-full cursor-zoom-in overflow-hidden rounded-xl">
          <img src={f.url} alt={f.name} className="max-h-96 w-full rounded-xl object-cover transition hover:opacity-90" />
        </button>
        {open && <Lightbox f={f} onClose={() => setOpen(false)} />}
      </>
    );
  if (f.type.startsWith("video/")) return <video src={f.url} controls className="max-h-96 w-full rounded-xl bg-black" />;
  return (
    <a href={`${f.url}?download=1`} download={f.name} className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-800 transition hover:bg-stone-50">
      <FileText size={20} className="shrink-0 text-teal-600" />
      <span className="truncate">{f.name}</span>
    </a>
  );
}

const menuItem = "flex w-full items-center gap-2.5 px-4 py-2.5 text-left transition hover:bg-stone-50";

function PostCard({ p, meId, index, reload }: { p: FeedPost; meId: string; index: number; reload: () => void }) {
  const liked = p.likes.includes(meId);
  const VIcon = visIcon[p.vis];
  const mine = p.author.id === meId;
  const [menu, setMenu] = useState(false);
  const [mode, setMode] = useState<"edit" | "privacy" | null>(null);
  const [text, setText] = useState(p.text);
  const [vis, setVis] = useState<string>(p.vis);
  const [allowed, setAllowed] = useState<string[]>(p.allowed);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const like = async () => {
    await fetch("/api/posts", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id }) });
    reload();
  };
  const send = async (method: string, body: object) => {
    setBusy(true);
    setErr("");
    const r = await fetch("/api/posts", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: p.id, ...body }) });
    setBusy(false);
    if (!r.ok) setErr((await r.json().catch(() => null))?.error ?? "Something went wrong. Please try again.");
    return r.ok;
  };
  const open = (m: "edit" | "privacy") => {
    setText(p.text);
    setVis(p.vis);
    setAllowed(p.allowed);
    setErr("");
    setMode(m);
    setMenu(false);
  };
  const save = async () => {
    if (await send("PATCH", mode === "edit" ? { text } : { vis, allowed })) {
      setMode(null);
      reload();
    }
  };
  const remove = async () => {
    setMenu(false);
    if (confirm("Delete this post? This cannot be undone.") && (await send("DELETE", {}))) reload();
  };

  const actions = (
    <div className="flex items-center justify-end gap-2">
      {err && <p role="alert" className="mr-auto text-xs text-rose-600">{err}</p>}
      <button type="button" onClick={() => setMode(null)} className="rounded-xl px-3 py-2 text-sm font-medium text-stone-500 transition hover:bg-stone-100">
        Cancel
      </button>
      <button type="button" onClick={save} disabled={busy || (mode === "privacy" && vis === "selected" && !allowed.length)} className="btn">
        {busy ? "Saving…" : "Save"}
      </button>
    </div>
  );

  return (
    <article style={{ animationDelay: `${Math.min(index, 5) * 60}ms` }} className="card animate-up p-4 transition hover:shadow-md">
      <header className="flex items-center gap-3">
        <Link href={`/u/${p.author.id}`} aria-label={`View ${p.author.name}'s profile`}>
          <Avatar name={p.author.name} src={p.author.avatar} />
        </Link>
        <div>
          <p className="text-sm font-semibold">
            <Link href={`/u/${p.author.id}`} className="hover:underline">{p.author.name}</Link>
          </p>
          <p title={vlabels[p.vis]} className="flex items-center gap-1.5 text-xs text-stone-400">{ago(p.at)}<VIcon size={12} /></p>
        </div>
        {mine && (
          <div className="relative ml-auto self-start">
            <button onClick={() => setMenu(!menu)} aria-label="Post options" aria-expanded={menu} className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700 active:scale-90">
              <MoreHorizontal size={20} />
            </button>
            {menu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
                <div role="menu" className="absolute right-0 top-10 z-20 w-48 animate-up overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-lg">
                  <button role="menuitem" onClick={() => open("edit")} className={menuItem}><Pencil size={16} />Edit post</button>
                  <button role="menuitem" onClick={() => open("privacy")} className={menuItem}><Lock size={16} />Change privacy</button>
                  <button role="menuitem" onClick={remove} className={`${menuItem} text-rose-600 hover:bg-rose-50`}><Trash2 size={16} />Delete post</button>
                </div>
              </>
            )}
          </div>
        )}
      </header>

      {mode === "privacy" && (
        <div className="mt-3 animate-up space-y-3 rounded-xl bg-stone-50 p-3">
          <p className="text-xs font-medium text-stone-500">Who can see this post?</p>
          <VisPicker vis={vis} setVis={setVis} allowed={allowed} setAllowed={setAllowed} />
          {actions}
        </div>
      )}

      {mode === "edit" ? (
        <div className="mt-3 animate-up space-y-2">
          <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={5000} aria-label="Edit post text" className="input resize-none" />
          {actions}
        </div>
      ) : (
        p.text && <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed">{p.text}</p>
      )}

      {p.files.length > 0 && (
        <div className="mt-3 grid gap-2">
          {p.files.map((f) => (
            <Media key={f.url} f={f} />
          ))}
        </div>
      )}
      <button
        onClick={like}
        aria-label={liked ? "Unlike" : "Like"}
        className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition active:scale-90 ${liked ? "bg-rose-50 text-rose-600" : "text-stone-500 hover:bg-stone-100"}`}
      >
        <Heart key={p.likes.length} size={18} className={liked ? "animate-pop fill-current" : ""} />
        {p.likes.length}
      </button>
      {mode === null && err && <p role="alert" className="mt-2 text-xs text-rose-600">{err}</p>}
    </article>
  );
}

export default function Feed({ me, user }: { me: Me; user?: string }) {
  const [posts, setPosts] = useState<FeedPost[] | null>(null);
  const load = useCallback(async () => {
    const r = await fetch(`/api/posts${user ? `?user=${user}` : ""}`);
    if (r.ok) setPosts(await r.json());
  }, [user]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000); // refresh timeline every 8s
    return () => clearInterval(t);
  }, [load]);

  return (
    <div className="space-y-4">
      {!user && <Composer me={me} onPosted={load} />}
      {posts === null ? (
        <div className="card h-28 animate-pulse" />
      ) : posts.length === 0 ? (
        <p className="py-10 text-center text-sm text-stone-400">Nothing to show here yet.</p>
      ) : (
        posts.map((p, i) => <PostCard key={p.id} p={p} meId={me.id} index={i} reload={load} />)
      )}
    </div>
  );
}
