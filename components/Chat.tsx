
"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Camera,
  FileText,
  ImagePlus,
  Paperclip,
  Phone,
  Send,
  Video,
  X,
  Loader2,
} from "lucide-react";

import Avatar from "./Avatar";
import { Media } from "./Feed";
import CallHistory from "./CallHistory";
import CallEvent, { type CallEntry } from "./CallEvent";
import { GAP_MS, hm, stamp } from "@/lib/time";
import type { Msg } from "@/lib/store";

type Person = {
  id: string;
  name: string;
  avatar?: string;
};

export default function Chat({
  meId,
  people,
  initial,
}: {
  meId: string;
  people: Person[];
  initial?: string;
}) {
  const [peer, setPeer] = useState<string | null>(initial ?? null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [calls, setCalls] = useState<CallEntry[]>([]);
  const [unread, setUnread] = useState<Record<string, number>>({});
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"chats" | "calls">("chats");

  const end = useRef<HTMLDivElement>(null);
  const cameraPick = useRef<HTMLInputElement>(null);
  const filePick = useRef<HTMLInputElement>(null);

  const who = people.find((p) => p.id === peer);

  // Messages and calls in one timeline, oldest first
  type Item = { kind: "msg"; at: number; m: Msg } | { kind: "call"; at: number; c: CallEntry };
  const items: Item[] = [
    ...msgs.map((m): Item => ({ kind: "msg", at: m.at, m })),
    ...calls.map((c): Item => ({ kind: "call", at: c.startedAt, c })),
  ].sort((a, b) => a.at - b.at);

  const load = useCallback(async () => {
    if (peer) {
      const r = await fetch(`/api/messages?with=${peer}`);
      if (r.ok) setMsgs(await r.json());

      const cr = await fetch("/api/calls");
      if (cr.ok) setCalls(((await cr.json()) as CallEntry[]).filter((c) => c.peer.id === peer));
    }

    const n = await fetch("/api/notifs");
    if (n.ok) setUnread((await n.json()).chats);
  }, [peer]);

  useEffect(() => {
    setMsgs([]);
    setCalls([]);
    load();

    const t = setInterval(load, 2000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs.length, calls.length]);

  const startCall = (video: boolean) => {
    if (!who) return;

    window.dispatchEvent(
      new CustomEvent("start-call", {
        detail: {
          peer: {
            id: who.id,
            name: who.name,
            avatar: who.avatar,
          },
          video,
        },
      })
    );
  };

  // Add selected files
  const addFiles = (selected: FileList | null) => {
    if (!selected) return;

    const incoming = Array.from(selected);

    setFiles((previous) => [...previous, ...incoming]);
    setError("");
  };

  // Remove attachment
  const removeFile = (index: number) => {
    setFiles((previous) =>
      previous.filter((_, i) => i !== index)
    );
  };

  // Send message and attachments
  const send = async (e: React.FormEvent) => {
    e.preventDefault();

    if ((!text.trim() && !files.length) || !peer || busy) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      const fd = new FormData();

      fd.append("to", peer);
      fd.append("text", text);

      files.forEach((file) => {
        fd.append("files", file);
      });

      const response = await fetch("/api/messages", {
        method: "POST",
        body: fd,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Unable to send message.");
      }

      // Clear only after successful upload
      setText("");
      setFiles([]);

      await load();

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while sending."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card flex h-[calc(100dvh-10rem)] min-h-[400px] overflow-hidden md:h-[calc(100dvh-4rem)]">

      {/* FRIEND LIST */}
      <ul
        className={`${
          peer ? "hidden md:block" : ""
        } w-full shrink-0 overflow-y-auto border-r border-stone-100 md:w-64`}
      >
        <li className="flex gap-1 px-3 py-3">
          {(["chats", "calls"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 rounded-xl px-3 py-2 text-sm font-semibold capitalize transition ${
                tab === t ? "bg-teal-50 text-teal-700" : "text-stone-500 hover:bg-stone-100"
              }`}
            >
              {t}
            </button>
          ))}
        </li>

        <li className={`px-3 pb-2 ${tab === "calls" ? "hidden" : ""}`}>
          <input
            className="input py-2"
            placeholder="Search friends"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search friends"
          />
        </li>

        {tab === "calls" && <CallHistory />}

        {tab === "chats" && people.length === 0 && (
          <li className="px-4 text-sm text-stone-400">
            Only friends can message each other.
          </li>
        )}

        {people
          .filter((p) =>
            tab === "chats" && p.name.toLowerCase().includes(q.toLowerCase())
          )
          .map((p) => {
            const n = unread[p.id] ?? 0;

            return (
              <li key={p.id}>
                <button
                  onClick={() => setPeer(p.id)}
                  className={`flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-stone-50 ${
                    p.id === peer ? "bg-teal-50" : ""
                  }`}
                >
                  <Avatar name={p.name} src={p.avatar} />

                  <span className="flex-1 truncate text-sm font-medium">
                    {p.name}
                  </span>

                  {n > 0 && (
                    <span className="grid min-w-5 place-items-center rounded-full bg-rose-500 px-1.5 text-xs text-white">
                      {n}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
      </ul>

      {/* CHAT WINDOW */}
      <section
        className={`${
          peer ? "flex" : "hidden md:flex"
        } min-w-0 flex-1 flex-col`}
      >
        {who ? (
          <>
            {/* HEADER */}
            <header className="flex shrink-0 items-center gap-3 border-b border-stone-100 px-4 py-3">

              <button
                type="button"
                onClick={() => setPeer(null)}
                aria-label="Back"
                className="rounded-lg p-1 hover:bg-stone-100 md:hidden"
              >
                <ArrowLeft size={20} />
              </button>

              <Avatar
                name={who.name}
                src={who.avatar}
                size={32}
              />

              <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                {who.name}
              </span>

              <button
                type="button"
                onClick={() => startCall(false)}
                aria-label="Start audio call"
                className="rounded-xl p-2 text-stone-500 hover:bg-teal-50 hover:text-teal-700"
              >
                <Phone size={20} />
              </button>

              <button
                type="button"
                onClick={() => startCall(true)}
                aria-label="Start video call"
                className="rounded-xl p-2 text-stone-500 hover:bg-teal-50 hover:text-teal-700"
              >
                <Video size={20} />
              </button>
            </header>

            {/* MESSAGES */}
            <div className="flex-1 space-y-2 overflow-y-auto bg-stone-50 p-4">

              {items.length === 0 && (
                <p className="pt-8 text-center text-sm text-stone-400">
                  No messages yet. Say hi.
                </p>
              )}

              {items.map((it, i) => {
                const gap = i === 0 || it.at - items[i - 1].at > GAP_MS;
                const mine = it.kind === "msg" && it.m.from === meId;

                return (
                  <Fragment key={it.kind === "msg" ? it.m.id : it.c.id}>
                    {gap && (
                      <p className="py-2 text-center text-xs font-medium text-stone-400">
                        {stamp(it.at)}
                      </p>
                    )}

                    {it.kind === "call" ? (
                      <CallEvent c={it.c} />
                    ) : (
                      <div className={`flex animate-up ${mine ? "justify-end" : ""}`}>
                        <div
                          className={`max-w-[85%] min-w-0 space-y-2 overflow-hidden rounded-2xl p-2.5 text-sm ${
                            mine
                              ? "rounded-br-md bg-teal-600 text-white"
                              : "rounded-bl-md bg-white shadow-sm"
                          }`}
                        >
                          {it.m.text && (
                            <p className="break-words px-1.5">
                              {it.m.text}
                            </p>
                          )}

                          {it.m.files.map((f) => (
                            <Media key={f.url} f={f} />
                          ))}

                          <p className={`px-1.5 text-right text-[11px] ${mine ? "text-teal-100" : "text-stone-400"}`}>
                            {hm(it.m.at)}
                          </p>
                        </div>
                      </div>
                    )}
                  </Fragment>
                );
              })}

              <div ref={end} />
            </div>

            {/* SELECTED ATTACHMENTS */}
            {files.length > 0 && (
              <div className="flex shrink-0 flex-wrap gap-2 border-t border-stone-100 px-3 pt-2">

                {files.map((f, i) => (
                  <span
                    key={`${f.name}-${i}`}
                    className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-teal-50 py-1 pl-3 pr-1.5 text-xs text-teal-800"
                  >
                    {f.type.startsWith("image/") ? (
                      <ImagePlus size={14} />
                    ) : f.type.startsWith("video/") ? (
                      <Video size={14} />
                    ) : (
                      <FileText size={14} />
                    )}

                    <span className="max-w-36 truncate">
                      {f.name}
                    </span>

                    <button
                      type="button"
                      aria-label={`Remove ${f.name}`}
                      onClick={() => removeFile(i)}
                      className="rounded-full p-1 hover:bg-teal-100"
                    >
                      <X size={14} />
                    </button>
                  </span>
                ))}

              </div>
            )}

            {/* ERROR */}
            {error && (
              <p className="px-3 pt-2 text-xs text-red-600" role="alert">
                {error}
              </p>
            )}

            {/* FILE INPUTS */}
            <input
              ref={cameraPick}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />

            <input
              ref={filePick}
              type="file"
              multiple
              accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip"
              hidden
              onChange={(e) => {
                addFiles(e.target.files);
                e.target.value = "";
              }}
            />

            {/* MESSAGE COMPOSER */}
            <form
              onSubmit={send}
              className="flex w-full min-w-0 shrink-0 items-center gap-1.5 border-t border-stone-100 bg-white p-2 sm:gap-2 sm:p-3"
            >

              {/* CAMERA */}
              <button
                type="button"
                onClick={() => cameraPick.current?.click()}
                aria-label="Open camera"
                title="Take a photo"
                className="shrink-0 rounded-xl p-2.5 text-stone-500 transition hover:bg-teal-50 hover:text-teal-700 active:scale-90"
              >
                <Camera size={21} />
              </button>

              {/* ATTACHMENT */}
              <button
                type="button"
                onClick={() => filePick.current?.click()}
                aria-label="Attach photos, videos or files"
                title="Attach files"
                className="shrink-0 rounded-xl p-2.5 text-stone-500 transition hover:bg-teal-50 hover:text-teal-700 active:scale-90"
              >
                <Paperclip size={21} />
              </button>

              {/* MESSAGE INPUT */}
              <input
                className="input min-w-0 flex-1 px-3"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message..."
                aria-label="Message"
              />

              {/* SEND */}
              <button
                type="submit"
                className="btn shrink-0 px-3"
                aria-label="Send message"
                disabled={busy || (!text.trim() && !files.length)}
              >
                {busy ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Send size={18} />
                )}
              </button>

            </form>
          </>
        ) : (
          <p className="m-auto text-sm text-stone-400">
            Pick a friend to start chatting.
          </p>
        )}
      </section>
    </div>
  );
}
