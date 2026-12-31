"use client";
import { useEffect, useRef, useState } from "react";
import { gesture, GESTURES } from "../lib/recognize";

export type SignData = { signId: string; videoUrl?: string; samples?: number[][] };

// wrist-relative and scale-free, so distance from camera does not matter
function normalize(p: { x: number; y: number; z: number }[]) {
  const v = p.map((q) => [q.x - p[0].x, q.y - p[0].y, q.z - p[0].z]);
  const size = Math.max(...v.map((a) => Math.hypot(...a))) || 1;
  return v.flat().map((n) => n / size);
}
const distance = (a: number[], b: number[]) => Math.sqrt(a.reduce((t, n, i) => t + (n - b[i]) ** 2, 0) / 21);

// with a target this is practice (scored); without one it only reads a reply
export default function Practice({ signs, names, target, admin, reload, onRecognize }: {
  signs: SignData[]; names: Record<string, string>; target?: string; admin?: boolean; reload: () => void; onRecognize?: (word: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const model = useRef<any>(null);
  const stream = useRef<MediaStream | null>(null);
  const gone = useRef(false);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; stream.current?.getTracks().forEach((t) => t.stop()); model.current?.close(); model.current = null; };
  }, []);
  useEffect(() => setMsg(""), [target]);

  async function start() {
    setMsg("ক্যামেরা চালু হচ্ছে…");
    try {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
      model.current ??= await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" },
        runningMode: "VIDEO", numHands: 1,
      });
      const media = await navigator.mediaDevices.getUserMedia({ video: true });
      // the person may have left this screen while permission was pending
      if (gone.current || !video.current) return media.getTracks().forEach((t) => t.stop());
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      setOn(true); setMsg("এক হাত ক্যামেরার সামনে ধরুন।");
    } catch { setMsg("ক্যামেরা চালু করা যায়নি। ব্রাউজারে অনুমতি দিন।"); }
  }

  const capture = () => {
    const hand = model.current?.detectForVideo(video.current, performance.now()).landmarks[0];
    if (!hand) setMsg("হাত দেখা যাচ্ছে না।");
    return hand ? normalize(hand) : null;
  };
  const post = (url: string, body: object) => fetch(url, { method: "POST", body: JSON.stringify(body) });

  async function recognize() {
    const now = capture();
    if (!now) return;
    // gestures work without any recorded sample
    const ranked = signs.flatMap((s) => (s.samples ?? []).map((x) => ({ id: s.signId, d: distance(now, x) }))).sort((a, b) => a.d - b.d);
    if (!ranked.length) {
      const key = gesture(model.current.detectForVideo(video.current, performance.now()).landmarks[0] ?? []);
      return setMsg(key ? `চেনা গেছে: ${GESTURES[key][1]}` : "ভঙ্গি চেনা যায়নি। এই ইশারার স্কোর দিতে অ্যাডমিনের নমুনা লাগবে।");
    }
    const own = target ? ranked.find((r) => r.id === target) : undefined;
    const score = own ? Math.max(0, Math.round((1 - own.d * 2) * 100)) : null;
    const best = ranked[0].d < 0.25 ? names[ranked[0].id] : "";
    setMsg(`${best ? "চেনা গেছে: " + best : "চেনা যায়নি"}${score !== null ? `। স্কোর ${score}` : target ? "। এই ইশারার নমুনা নেই।" : ""}`);
    if (best && onRecognize) { onRecognize(best); const u = new SpeechSynthesisUtterance(best); u.lang = "bn-BD"; speechSynthesis.speak(u); }
    if (score !== null) { await post("/api/progress", { signId: target, score }).catch(() => {}); reload(); }
  }

  async function record() {
    const sample = capture();
    if (!sample) return;
    const r = await post("/api/signs", { signId: target, sample });
    setMsg(r.ok ? "নমুনা সেভ হয়েছে।" : "সেভ হয়নি।");
    reload();
  }

  return (<div>
    <video ref={video} muted playsInline className="camera" hidden={!on} />
    <div className="row">
      {!on ? <button onClick={start}>ক্যামেরা চালু করুন</button> : <button className="primary" onClick={recognize}>ইশারা যাচাই করুন</button>}
      {on && admin && target && <button onClick={record}>নমুনা সেভ করুন (admin)</button>}
    </div>
    <p role="status">{msg}</p>
  </div>);
}
