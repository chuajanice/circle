"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check, Pencil } from "lucide-react";
import Avatar from "./Avatar";
import VisPicker from "./VisPicker";

export default function ProfileEditor({ name, email, bio, avatar, readOnly }: { name: string; email: string; bio: string; avatar?: string; readOnly?: boolean }) {
  const router = useRouter();
  const pick = useRef<HTMLInputElement>(null);
  const [edit, setEdit] = useState(false);
  const [n, setN] = useState(name);
  const [b, setB] = useState(bio);
  const [pic, setPic] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>();
  const [vis, setVis] = useState("friends");
  const [allowed, setAllowed] = useState<string[]>([]);

  const save = async () => {
    const fd = new FormData();
    fd.append("name", n);
    fd.append("bio", b);
    if (pic) {
      fd.append("avatar", pic);
      fd.append("vis", vis);
      allowed.forEach((a) => fd.append("allowed", a));
    }
    await fetch("/api/me", { method: "PATCH", body: fd });
    setEdit(false);
    setPic(null);
    setPreview(undefined);
    router.refresh();
  };

  return (
    <section className="card overflow-hidden">
      <div className="h-28 bg-gradient-to-r from-teal-500 via-emerald-400 to-amber-300 sm:h-36" />
      <div className="px-5 pb-5">
        <div className="-mt-11 flex items-end justify-between">
          <div className="relative rounded-full ring-4 ring-white">
            <Avatar name={name} src={preview ?? avatar} size={88} />
            {edit && (
              <button type="button" onClick={() => pick.current?.click()} aria-label="Change profile picture" className="absolute inset-0 grid place-items-center rounded-full bg-black/40 text-white transition hover:bg-black/55">
                <Camera size={22} />
              </button>
            )}
          </div>
          <input
            ref={pick}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setPic(f);
                setPreview(URL.createObjectURL(f));
              }
            }}
          />
          <button className={readOnly ? "hidden" : "btn"} onClick={() => (edit ? save() : setEdit(true))}>
            {edit ? <Check size={16} /> : <Pencil size={16} />}
            {edit ? "Save changes" : "Edit profile"}
          </button>
        </div>
        {edit ? (
          <div className="mt-4 space-y-3">
            <input className="input" value={n} maxLength={40} onChange={(e) => setN(e.target.value)} aria-label="Display name" />
            <textarea className="input resize-none" rows={3} maxLength={160} value={b} onChange={(e) => setB(e.target.value)} placeholder="Tell your friends about yourself" aria-label="Bio" />
            {pic && (
              <div className="animate-up space-y-2 rounded-xl bg-stone-50 p-3">
                <p className="text-xs text-stone-500">Your new picture will also be posted. Who can see that post?</p>
                <VisPicker vis={vis} setVis={setVis} allowed={allowed} setAllowed={setAllowed} />
              </div>
            )}
          </div>
        ) : (
          <div className="mt-3">
            <h1 className="text-xl font-bold tracking-tight">{name}</h1>
            {!readOnly && <p className="text-sm text-stone-400">{email}</p>}
            <p className="mt-2 text-sm">{bio || "No bio yet. Add one with Edit profile."}</p>
          </div>
        )}
      </div>
    </section>
  );
}
