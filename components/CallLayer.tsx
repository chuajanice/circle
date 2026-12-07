"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, Phone, PhoneOff, Video, VideoOff } from "lucide-react";
import Avatar from "./Avatar";

type Peer = { id: string; name: string; avatar?: string };
type Call = { peer: Peer; video: boolean; state: "calling" | "ringing" | "connected" };
type Sig = { from: string; type: "offer" | "answer" | "ice" | "end"; data: unknown; name: string; avatar?: string };

const round = "grid h-14 w-14 place-items-center rounded-full transition hover:scale-110 active:scale-90";
const send = (to: string, type: string, data?: unknown) =>
  fetch("/api/call", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ to, type, data }) });

export default function CallLayer() {
  const [call, setCall] = useState<Call | null>(null);
  const [local, setLocal] = useState<MediaStream | null>(null);
  const [remote, setRemote] = useState<MediaStream | null>(null);
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [err, setErr] = useState("");
  const pc = useRef<RTCPeerConnection | null>(null);
  const media = useRef<MediaStream | null>(null);
  const peerId = useRef<string | null>(null);
  const offer = useRef<RTCSessionDescriptionInit | null>(null);
  const queue = useRef<RTCIceCandidateInit[]>([]);
  const remoteEl = useRef<HTMLVideoElement>(null);
  const localEl = useRef<HTMLVideoElement>(null);
  const localIce = useRef<RTCIceCandidateInit[]>([]);
  const signalReady = useRef(false);
  const remoteAudioEl = useRef<HTMLAudioElement>(null);

  const cleanup = useCallback(() => {
    pc.current?.close();
    media.current?.getTracks().forEach((t) => t.stop());
    pc.current = null;
    media.current = null;
    peerId.current = null;
    offer.current = null;
    queue.current = [];
    setCall(null);
    setLocal(null);
    setRemote(null);
    setMic(true);
    setCam(true);
    localIce.current = [];
    signalReady.current = false;
  }, []);

  const fail = useCallback(
    (to: string, video?: boolean) => {
      setErr(window.isSecureContext ? "Could not start the call. Check camera and microphone permission." : "Calls need HTTPS on your network. Start the app with npm run dev:https (see README).");
      send(to, "end", { reason: "failed", video });
      cleanup();
      setTimeout(() => setErr(""), 7000);
    },
    [cleanup]
  );

  const connect = useCallback(
    async (peer: Peer, video: boolean) => {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video });
      media.current = stream;
      setLocal(stream);
      const conn = new RTCPeerConnection({
        iceServers: [
          {
            urls: "stun:stun.l.google.com:19302",
          },
          {
            urls: "stun:stun1.l.google.com:19302",
          },
        ],
      });
      pc.current = conn;
      stream.getTracks().forEach((t) => conn.addTrack(t, stream));
      conn.ontrack = (e) => setRemote(e.streams[0]);
      conn.onicecandidate = (e) => {
        if (!e.candidate) return;

        const candidate = e.candidate.toJSON();

        if (signalReady.current) {
          void send(peer.id, "ice", candidate);
        } else {
          localIce.current.push(candidate);
        }
      };
      conn.onconnectionstatechange = () => {
        if (conn.connectionState === "failed") fail(peer.id);
      };
      return conn;
    },
    [fail]
  );

  const start = useCallback(
    async (peer: Peer, video: boolean) => {
      if (peerId.current) return;
      peerId.current = peer.id;
      setCall({ peer, video, state: "calling" });
      try {
        localIce.current = [];
        signalReady.current = false;
        const conn = await connect(peer, video);
        const o = await conn.createOffer();
        await conn.setLocalDescription(o);
        await send(peer.id, "offer", { sdp: o, video });
        flushLocalIce(peer.id);
      } catch {
        fail(peer.id, video);
      }
    },
    [connect, fail]
  );

  const accept = async () => {
    if (!call || !offer.current) return;
    try {
      localIce.current = [];
      signalReady.current = false;
      const conn = await connect(call.peer, call.video);
      await conn.setRemoteDescription(offer.current);
      for (const c of queue.current) await conn.addIceCandidate(c);
      queue.current = [];
      const a = await conn.createAnswer();
      await conn.setLocalDescription(a);
      await send(call.peer.id, "answer", a);
      flushLocalIce(call.peer.id);
      setCall({ ...call, state: "connected" });
    } catch {
      fail(call.peer.id);
    }
  };

  const hangup = () => {
    if (peerId.current) send(peerId.current, "end");
    cleanup();
  };

  const handle = useCallback(
    async (s: Sig) => {
      const conn = pc.current;
      if (s.type === "offer") {
        if (peerId.current) return void send(s.from, "end"); // already in a call
        const d = s.data as { sdp: RTCSessionDescriptionInit; video: boolean };
        peerId.current = s.from;
        offer.current = d.sdp;
        queue.current = [];
        setCall({ peer: { id: s.from, name: s.name, avatar: s.avatar }, video: d.video, state: "ringing" });
      } else if (s.from !== peerId.current) {
        return;
      } else if (s.type === "answer" && conn) {
        await conn.setRemoteDescription(s.data as RTCSessionDescriptionInit);
        for (const c of queue.current) await conn.addIceCandidate(c);
        queue.current = [];
        setCall((c) => (c ? { ...c, state: "connected" } : c));
      } else if (s.type === "ice") {
        const c = s.data as RTCIceCandidateInit;
        if (conn?.remoteDescription) await conn.addIceCandidate(c).catch(() => {});
        else queue.current.push(c);
      } else if (s.type === "end") {
        cleanup();
      }
    },
    [cleanup]
  );

  // Check for incoming call messages every second
  useEffect(() => {
    let busy = false;
    const t = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const r = await fetch("/api/call");
        if (r.ok) for (const s of (await r.json()) as Sig[]) await handle(s);
      } catch {
      } finally {
        busy = false;
      }
    }, 1000);
    return () => clearInterval(t);
  }, [handle]);

  // The Messages page asks to start a call through this event
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ peer: Peer; video: boolean }>).detail;
      start(d.peer, d.video);
    };
    window.addEventListener("start-call", on);
    return () => window.removeEventListener("start-call", on);
  }, [start]);

  // Unanswered calls end as "missed" after 3 minutes
  const st = call?.state;
  useEffect(() => {
    if (!st || st === "connected") return;
    const t = setTimeout(() => {
      if (peerId.current) send(peerId.current, "end", { reason: "timeout" });
      cleanup();
    }, 180000);
    return () => clearTimeout(t);
  }, [st, cleanup]);

  const live = !!call && call.state !== "ringing";
  useEffect(() => {
    const remoteVideo = remoteEl.current;
    const remoteAudio = remoteAudioEl.current;
    const localVideo = localEl.current;

    if (remoteVideo) {
      const videoStream = call?.video ? remote : null;

      if (remoteVideo.srcObject !== videoStream) {
        remoteVideo.srcObject = videoStream;
      }

      if (videoStream && remoteVideo.paused) {
        remoteVideo.play().catch((error) => {
          if (error.name !== "AbortError" && error.name !== "NotAllowedError") {
            console.error("Remote video playback error:", error);
          }
        });
      }
    }

    if (remoteAudio) {
      const audioStream = call && !call.video ? remote : null;

      if (remoteAudio.srcObject !== audioStream) {
        remoteAudio.srcObject = audioStream;
      }

      if (audioStream && remoteAudio.paused) {
        remoteAudio.play().catch((error) => {
          if (error.name !== "AbortError" && error.name !== "NotAllowedError") {
            console.error("Remote audio playback error:", error);
          }
        });
      }
    }

    if (localVideo && localVideo.srcObject !== local) {
      localVideo.srcObject = local;
    }
  }, [remote, local, call?.video]);

  const toggle = (audio: boolean) => {
    (audio ? media.current?.getAudioTracks() : media.current?.getVideoTracks())?.forEach((t) => (t.enabled = !t.enabled));
    if (audio) setMic(!mic);
    else setCam(!cam);
  };

  const flushLocalIce = (to: string) => {
    signalReady.current = true;

    localIce.current.forEach((candidate) => {
      void send(to, "ice", candidate);
    });

    localIce.current = [];
  };

  return (
    <>
      {err && (
        <div role="alert" className="fixed inset-x-3 bottom-20 z-[60] mx-auto max-w-sm animate-up rounded-xl bg-rose-600 px-4 py-3 text-sm text-white shadow-lg md:bottom-6">
          {err}
        </div>
      )}
      {call && (
        <div className="fixed inset-0 z-50 flex flex-col bg-stone-900 text-white">
          <audio
            ref={remoteAudioEl}
            autoPlay
            playsInline
          />
          <video ref={remoteEl} autoPlay playsInline className={`absolute inset-0 h-full w-full object-cover ${call.video && remote ? "" : "hidden"}`} />
          {live && call.video && <video ref={localEl} muted autoPlay playsInline className="absolute right-4 top-4 z-10 h-36 w-28 rounded-xl border border-white/20 object-cover shadow-lg [transform:scaleX(-1)] sm:h-44 sm:w-36" />}
          {!(call.video && remote) && (
            <div className="relative z-10 m-auto flex flex-col items-center gap-3 px-6 text-center">
              <div className={call.state === "connected" ? "" : "animate-pulse"}>
                <Avatar name={call.peer.name} src={call.peer.avatar} size={112} />
              </div>
              <p className="text-xl font-semibold">{call.peer.name}</p>
              <p className="text-sm text-white/70">{call.state === "calling" ? "Calling…" : call.state === "ringing" ? `Incoming ${call.video ? "video" : "audio"} call` : "Connected"}</p>
            </div>
          )}
          <div className="relative z-10 mt-auto flex items-center justify-center gap-4 p-6 pb-10">
            {call.state === "ringing" ? (
              <>
                <button onClick={hangup} aria-label="Decline call" className={`${round} bg-rose-600`}>
                  <PhoneOff size={24} />
                </button>
                <button onClick={accept} aria-label="Accept call" className={`${round} animate-pop bg-emerald-500`}>
                  {call.video ? <Video size={24} /> : <Phone size={24} />}
                </button>
              </>
            ) : (
              <>
                <button onClick={() => toggle(true)} aria-label={mic ? "Mute microphone" : "Unmute microphone"} className={`${round} ${mic ? "bg-white/15" : "bg-white text-stone-900"}`}>
                  {mic ? <Mic size={22} /> : <MicOff size={22} />}
                </button>
                {call.video && (
                  <button onClick={() => toggle(false)} aria-label={cam ? "Turn camera off" : "Turn camera on"} className={`${round} ${cam ? "bg-white/15" : "bg-white text-stone-900"}`}>
                    {cam ? <Video size={22} /> : <VideoOff size={22} />}
                  </button>
                )}
                <button onClick={hangup} aria-label="End call" className={`${round} bg-rose-600`}>
                  <PhoneOff size={24} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
