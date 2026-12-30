"use client";
import { useEffect, useRef, useState } from "react";

export type SignData = { signId: string; videoUrl?: string; samples?: number[][] };

// wrist-relative and scale-free, so distance from camera does not matter
function normalize(p: { x: number; y: number; z: number }[]) {
  const v = p.map((q) => [q.x - p[0].x, q.y - p[0].y, q.z - p[0].z]);
  const size = Math.max(...v.map((a) => Math.hypot(...a))) || 1;
  return v.flat().map((n) => n / size);
}
const distance = (a: number[], b: number[]) => Math.sqrt(a.reduce((t, n, i) => t + (n - b[i]) ** 2, 0) / 21);

export default function Practice({ signs, names, admin, reload, onRecognize }: { onRecognize: (word: string) => void; signs: SignData[]; names: Record<string, string>; admin: boolean; reload: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const model = useRef<any>(null);
  const [on, setOn] = useState(false);
  const [target, setTarget] = useState("come");
  const [msg, setMsg] = useState("");

  useEffect(() => () => {
    (video.current?.srcObject as MediaStream | null)?.getTracks().forEach((t) => t.stop());
    model.current?.close();
  }, []);

  async function start() {
    setMsg("ক্যামেরা চালু হচ্ছে…");
    try {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
      model.current ??= await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" },
        runningMode: "VIDEO", numHands: 1,
      });
      video.current!.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
      await video.current!.play();
      setOn(true); setMsg("");
    } catch { setMsg("ক্যামেরা চালু করা যায়নি। অনুমতি দিন।"); }
  }

  const capture = () => {
    const hand = model.current?.detectForVideo(video.current, performance.now()).landmarks[0];
    if (!hand) setMsg("হাত দেখা যাচ্ছে না।");
    return hand ? normalize(hand) : null;
  };
  const post = (url: string, body: object) => fetch(url, { method: "POST", body: JSON.stringify(body) });

  function recognize() {
    const now = capture();
    if (!now) return;
    const ranked = signs.flatMap((s) => (s.samples ?? []).map((x) => ({ id: s.signId, d: distance(now, x) }))).sort((a, b) => a.d - b.d);
    if (!ranked.length) return setMsg("এখনো কোনো sample যোগ হয়নি।");
    const own = ranked.find((r) => r.id === target);
    const score = own ? Math.max(0, Math.round((1 - own.d * 2) * 100)) : null;
    if (score !== null) post("/api/progress", { signId: target, score });
    const best = ranked[0].d < 0.25 ? names[ranked[0].id] : "";
    setMsg(`${best ? "চেনা গেছে: " + best : "চেনা যায়নি"}${score !== null ? `। স্কোর ${score}` : ""}`);
    if (best) { onRecognize(best); const u = new SpeechSynthesisUtterance(best); u.lang = "bn-BD"; speechSynthesis.speak(u); }
  }

  async function record() {
    const sample = capture();
    if (!sample) return;
    const r = await post("/api/signs", { signId: target, sample });
    setMsg(r.ok ? "Sample সেভ হয়েছে।" : "সেভ হয়নি।");
    reload();
  }

  return (<section>
    <h2>ইশারা অনুশীলন</h2>
    <select aria-label="ইশারা" value={target} onChange={(e) => setTarget(e.target.value)}>
      {Object.entries(names).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
    </select>
    <video ref={video} muted playsInline width="100%" style={{ transform: "scaleX(-1)" }} />
    {!on ? <button onClick={start}>ক্যামেরা চালু করুন</button> : <button onClick={recognize}>ইশারা যাচাই করুন</button>}
    {on && admin && <button onClick={record}>Admin: এই ইশারার sample সেভ</button>}
    <p role="status">{msg}</p>
  </section>);
}
