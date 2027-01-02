"use client";
import { useEffect, useRef, useState } from "react";
import { makeGuard, LEVELS, Alert, Result } from "../lib/guard";
import { sayText } from "../lib/voice";

const WHAT = { strike: "কাউকে আঘাত করা হচ্ছে মনে হয়", push: "ধাক্কাধাক্কি হচ্ছে মনে হয়", fall: "কেউ পড়ে গেছে মনে হয়", fight: "মারামারি হচ্ছে মনে হয়", attack: "কেউ খুব কাছে হাত-পা চালাচ্ছে", rush: "কেউ দ্রুত আপনার দিকে আসছে", shove: "ধাক্কা লেগেছে" };
const WHERE = { left: "বাঁ দিকে", front: "সামনে", right: "ডান দিকে" };

let audio: AudioContext | null = null;
export function unlockSound() { audio ??= new AudioContext(); audio.resume(); }
let tones: OscillatorNode[] = [];
function beep(times: number, high: number, volume: number) {
  unlockSound();
  for (let i = 0; i < times; i++) {
    const o = audio!.createOscillator(), g = audio!.createGain(), t = audio!.currentTime + i * .25;
    o.type = "square"; o.frequency.value = i % 2 ? high * .7 : high; g.gain.value = volume;
    o.connect(g).connect(audio!.destination); o.start(t); o.stop(t + .2);
    tones.push(o); o.onended = () => { tones = tones.filter((x) => x !== o); };
  }
}
function hush() {
  tones.forEach((o) => { try { o.stop(); } catch {} });
  tones = []; speechSynthesis.cancel(); navigator.vibrate?.(0);
}

export default function Guard() {
  const video = useRef<HTMLVideoElement>(null);
  const stopRef = useRef<() => void>(() => {});
  const level = useRef(1);
  const [on, setOn] = useState<"off" | "starting" | "on">("off");
  const [sense, setSense] = useState(1);
  const [status, setStatus] = useState("পাহারা বন্ধ আছে।");
  const [danger, setDanger] = useState("");

  const canvas = useRef<HTMLCanvasElement>(null);
  const meter = useRef<HTMLSpanElement>(null);
  const timers = useRef<any[]>([]);
  const what = useRef<Alert | null>(null);
  const muted = useRef(0);
  const buzzing = useRef(0); // our own vibration must not count as a shove
  const [log, setLog] = useState<string[]>([]);

  const tell = (m: string) => { setStatus(m); sayText(m); };
  const silence = () => { timers.current.forEach(clearTimeout); timers.current = []; hush(); };

  // repeats until the trouble ends or the wearer silences it
  function ring() {
    const a = what.current;
    if (!a) return;
    const wait = muted.current - performance.now();
    if (wait > 0) { timers.current = [setTimeout(ring, wait)]; return; }
    const message = `সাবধান! ${WHERE[a.side]}, ${WHAT[a.kind]}।`;
    setDanger(message); beep(6, 1100, .5);
    buzzing.current = performance.now() + 2000; navigator.vibrate?.([400, 100, 400, 100, 400]);
    timers.current = [setTimeout(() => sayText(message), 1600), setTimeout(ring, 6000)];
  }
  function begin(a: Alert) {
    silence(); what.current = a; ring();
    setLog((l) => [`${new Date().toLocaleTimeString("bn-BD")}: ${WHERE[a.side]}, ${WHAT[a.kind]}`, ...l].slice(0, 10));
  }
  function end(how: "calm" | "lost") {
    silence(); what.current = null; setDanger("");
    tell(how === "calm" ? "এখন শান্ত মনে হচ্ছে।" : "ঘটনাটা আর ক্যামেরায় দেখা যাচ্ছে না। সাবধানে থাকুন।");
  }
  function mute() {
    silence(); muted.current = performance.now() + 30000; setDanger("");
    tell("অ্যালার্ম ৩০ সেকেন্ডের জন্য থামানো হলো।");
    timers.current = [setTimeout(ring, 30000)];
  }
  function draw(r: Result) {
    const c = canvas.current, v = video.current;
    if (!c || !v) return;
    c.width = v.videoWidth; c.height = v.videoHeight;
    const g = c.getContext("2d")!;
    const color = r.state === "danger" ? "#ff3344" : r.state === "watch" ? "#ffc21a" : "#22c55e";
    g.lineWidth = c.width / 120; g.strokeStyle = color;
    r.boxes.forEach(([x, y, x2, y2]) => g.strokeRect(x * c.width, y * c.height, (x2 - x) * c.width, (y2 - y) * c.height));
    if (meter.current) { meter.current.style.width = `${Math.min(1, r.score) * 100}%`; meter.current.style.background = color; }
  }

  useEffect(() => () => { stopRef.current(); timers.current.forEach(clearTimeout); hush(); }, []);

  // with a file, a recorded clip is checked instead of the camera (for testing)
  async function start(file?: File) {
    stopRef.current(); silence(); what.current = null; muted.current = 0; setDanger("");
    unlockSound(); setOn("starting"); tell("পাহারা চালু হচ্ছে। অপেক্ষা করুন।");
    let jolt = 0, alive = true, timer: any, stream: MediaStream | undefined, model: any, lock: any;
    const url = file ? URL.createObjectURL(file) : "";
    const motion = (e: DeviceMotionEvent) => { const a = e.acceleration; if (a) jolt = Math.max(jolt, Math.hypot(a.x ?? 0, a.y ?? 0, a.z ?? 0)); };
    const wake = async () => { try { lock = await (navigator as any).wakeLock?.request("screen"); } catch {} };
    const hidden = () => { if (document.hidden) { beep(3, 400, .4); sayText("সাবধান, স্ক্রিন বন্ধ বা অন্য অ্যাপ খোলা। পাহারা থেমে আছে।"); } else wake(); };
    stopRef.current = () => {
      alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); model?.close(); lock?.release(); if (url) URL.revokeObjectURL(url);
      removeEventListener("devicemotion", motion); document.removeEventListener("visibilitychange", hidden);
    };
    try {
      await (DeviceMotionEvent as any).requestPermission?.().catch(() => {}); // iPhone asks first
      if (!file) stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 640 } } });
      const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
      // the larger model is more accurate; weaker phones fall back to the small one
      const load = (size: string, delegate: "GPU" | "CPU") => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${size}/float16/1/pose_landmarker_${size}.task`, delegate }, runningMode: "VIDEO", numPoses: 4 });
      model = await load("full", "GPU").catch(() => load("lite", "CPU"));
      if (!alive || !video.current) { stopRef.current(); return; }
      video.current.srcObject = stream ?? null;
      if (url) video.current.src = url; else video.current.removeAttribute("src");
      await video.current.play();
    } catch { stopRef.current(); setOn("off"); return tell("ক্যামেরা চালু করা যায়নি। অনুমতি ও ইন্টারনেট দেখুন।"); }

    addEventListener("devicemotion", motion); document.addEventListener("visibilitychange", hidden); wake();
    const guard = makeGuard();
    let frameAt = -1, frameSeen = performance.now(), ticked = performance.now();
    const loop = () => {
      if (!alive) return;
      const v = video.current!, now = performance.now();
      if (file && v.ended) { stopRef.current(); silence(); what.current = null; setOn("off"); setDanger(""); return tell("পরীক্ষার ভিডিও শেষ।"); }
      try {
        if (v.currentTime !== frameAt && v.videoWidth) {
          frameAt = v.currentTime; frameSeen = now;
          const r = guard(model.detectForVideo(v, now).landmarks, v.videoWidth / v.videoHeight, now, now < buzzing.current ? 0 : jolt, level.current);
          jolt = 0; draw(r);
          if (r.started) begin(r.started);
          else if (r.ended) end(r.ended);
          else if (r.alert) what.current = r.alert;
        }
      } catch { frameSeen = 0; }
      if (now - frameSeen > 4000) { stopRef.current(); silence(); what.current = null; setOn("off"); beep(3, 400, .5); return tell("সাবধান, ক্যামেরা থেমে গেছে। পাহারা বন্ধ।"); }
      // a soft tick so the wearer knows it is still watching
      if (now - ticked > 30000) { ticked = now; beep(1, 600, .08); }
      timer = setTimeout(loop, 90);
    };
    setOn("on"); tell("পাহারা চালু। ফোনের পেছনের ক্যামেরা সামনের দিকে রেখে বুকে রাখুন।"); loop();
  }

  function stop() { stopRef.current(); silence(); what.current = null; setOn("off"); setDanger(""); tell("পাহারা বন্ধ করা হয়েছে।"); }

  return (<div>
    <button className={on === "on" ? "guard" : "guard primary"} disabled={on === "starting"} onClick={() => (on === "on" ? stop() : start())}>
      {on === "on" ? "পাহারা বন্ধ করুন" : on === "starting" ? "চালু হচ্ছে…" : "পাহারা চালু করুন"}
    </button>
    {danger && <div className="flash" aria-hidden="true" />}
    <p role="alert" className="danger">{danger}</p>
    {danger && <button className="guard mute" onClick={mute}>অ্যালার্ম থামান</button>}
    <p role="status" className="status">{status}</p>
    <div className="chips" role="group" aria-label="সংবেদনশীলতা">{LEVELS.map((l, i) => <button key={l.name} aria-pressed={sense === i} onClick={() => { level.current = i; setSense(i); sayText(`সংবেদনশীলতা ${l.name}`); }}>{l.name}</button>)}
      <button onClick={() => { muted.current = 0; begin({ kind: "fight", side: "front" }); timers.current.push(setTimeout(() => end("calm"), 5500)); }}>অ্যালার্ম শুনে দেখুন</button></div>
    <div className="progressline meter" aria-hidden="true"><span ref={meter} /></div>
    <div className={on === "on" ? "lens live" : "lens"} aria-hidden="true"><video ref={video} muted playsInline /><canvas ref={canvas} /></div>
    <label className="soft">রেকর্ড করা ভিডিও দিয়ে পরীক্ষা<input type="file" accept="video/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) start(f); e.target.value = ""; }} /></label>
    {log.length > 0 && <ul className="activity">{log.map((l, i) => <li key={log.length - i}>{l}</li>)}</ul>}
    <p className="soft">এটি সহায়ক সতর্কতা, নিরাপত্তার নিশ্চয়তা নয়। কিছু ঘটনা ধরতে না-ও পারে, আবার ভুল অ্যালার্মও দিতে পারে। সাদা ছড়ি বা সঙ্গীর বিকল্প নয়। ছবি ফোনেই যাচাই হয়, কোথাও পাঠানো বা সেভ হয় না।</p>
  </div>);
}
