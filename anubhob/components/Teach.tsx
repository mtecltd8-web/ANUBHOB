"use client";
import { useState } from "react";
import Avatar from "./Avatar";
import { SIGNS, Frame, Hand } from "../lib/signs";

const MODELS = "https://storage.googleapis.com/mediapipe-models";

// turns a video of a person signing into avatar movement
async function read(file: File, progress: (m: string) => void): Promise<Frame[]> {
  const T = await import("three");
  const { FilesetResolver, HandLandmarker, PoseLandmarker } = await import("@mediapipe/tasks-vision");
  const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
  const hands = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task` }, runningMode: "IMAGE", numHands: 2 });
  const body = await PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `${MODELS}/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task` }, runningMode: "IMAGE" });
  const v = document.createElement("video");
  v.muted = true; v.playsInline = true; v.src = URL.createObjectURL(file);
  try {
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    const length = Math.min(v.duration, 6), count = Math.min(30, Math.max(1, Math.round(length / .2)));
    const ms = Math.max(100, Math.round((length * 1000) / count));
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight;
    const aspect = v.videoHeight / v.videoWidth, frames: Frame[] = [], last: number[][] = [[0, 0, 0], [0, 0, 0]];
    for (let n = 0; n < count; n++) {
      progress(`ভিডিও পড়া হচ্ছে ${n + 1}/${count}`);
      await new Promise((ok) => { v.onseeked = ok; v.currentTime = (length * (n + .5)) / count; });
      canvas.getContext("2d")!.drawImage(v, 0, 0);
      const pose = body.detect(canvas).landmarks[0];
      if (!pose) continue;
      const found = hands.detect(canvas);
      const l = pose[11], r = pose[12], width = Math.hypot(l.x - r.x, (l.y - r.y) * aspect) || .3;
      const frame: { r?: Hand; l?: Hand } = {};
      found.landmarks.forEach((p, i) => {
        const gap = (j: number) => Math.hypot(p[0].x - pose[j].x, p[0].y - pose[j].y);
        const s = gap(16) < gap(15) ? -1 : 1, side = s < 0 ? 0 : 1;
        const q = found.worldLandmarks[i].map((k) => new T.Vector3(k.x, -k.y, -k.z));
        const bend = (a: number, b: number, c: number, d: number) => q[b].clone().sub(q[a]).angleTo(q[d].clone().sub(q[c])) * 57.3;
        const thumb = bend(1, 2, 3, 4);
        let shape = String(thumb < 25 ? 0 : thumb < 55 ? 1 : 2);
        for (const m of [5, 9, 13, 17]) { const a = bend(m, m + 1, m + 1, m + 3); shape += a < 35 ? 0 : a < 100 ? 1 : 2; }
        if (q[8].distanceTo(q[20]) > q[0].distanceTo(q[9]) * 1.3) shape += "s";
        const y = q[9].clone().sub(q[0]).normalize(), x = q[5].clone().sub(q[17]).multiplyScalar(-s);
        x.addScaledVector(y, -x.dot(y)).normalize();
        const e = new T.Euler().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)), "ZXY");
        // keep angles continuous so the wrist never spins the long way round
        const angle = [e.x, e.y, e.z].map((a, k) => a + Math.round((last[side][k] - a) / (2 * Math.PI)) * 2 * Math.PI);
        last[side] = angle;
        const round = (a: number) => Math.round(a * 100) / 100;
        const hand: Hand = [round(((p[0].x - (l.x + r.x) / 2) / width) * .44), round(1.3 - (((p[0].y - (l.y + r.y) / 2) * aspect) / width) * .44), .35, shape, round(angle[0]), round(angle[1]), round(angle[2])];
        if (s < 0) frame.r = hand; else frame.l = hand;
      });
      if (frame.r || frame.l) frames.push({ r: frame.r ?? [-.34, .82, .1, "11111", 3.14, 0, 0], l: frame.l, ms });
    }
    return frames;
  } finally { URL.revokeObjectURL(v.src); hands.close(); body.close(); }
}

export default function Teach({ reload }: { reload: () => void }) {
  const [word, setWord] = useState("");
  const [frames, setFrames] = useState<Frame[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setFrames([]);
    try {
      const f = await read(file, setMsg);
      setFrames(f); setMsg(f.length ? "অ্যাভাটার দেখে মিলিয়ে নিন, ঠিক হলে সেভ করুন।" : "হাত বা কাঁধ পাওয়া যায়নি। কোমর থেকে মাথা পর্যন্ত দেখা যায় এমন ভিডিও দিন।");
    } catch { setMsg("ভিডিওটা পড়া যায়নি।"); }
    setBusy(false);
  }
  async function save() {
    const names = word.split(",").map((w) => w.trim()).filter(Boolean);
    if (!names.length) return setMsg("কথাটা লিখুন।");
    // teaching a word the app already knows replaces its movement
    const old = SIGNS.find((s) => s.words.includes(names[0].toLowerCase()) || s.bn === names[0]);
    const r = await fetch("/api/signs", { method: "POST", body: JSON.stringify({ signId: old?.id ?? `u-${Date.now().toString(36)}`, bn: old?.bn ?? names[0], words: [...new Set([...(old?.words ?? []), ...names.map((n) => n.toLowerCase())])], frames }) });
    setMsg(r.ok ? "সেভ হয়েছে। এখন এই কথা বললে অ্যাভাটার এভাবে দেখাবে।" : "সেভ হয়নি।");
    if (r.ok) reload();
  }

  return (<section className="card">
    <h3>ভিডিও দেখিয়ে শেখান</h3>
    <input aria-label="কোন কথা" placeholder="কোন কথা? যেমন: কেমন আছেন, how are you" value={word} onChange={(e) => setWord(e.target.value)} />
    <input aria-label="সাইনের ভিডিও" type="file" accept="video/*" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
    <p role="status">{msg}</p>
    {frames.length > 0 && <><div style={{ maxWidth: "24rem" }}><Avatar frames={frames} loop /></div><button className="primary" onClick={save}>সেভ করুন</button></>}
  </section>);
}
