"use client";
import { useEffect, useRef, useState } from "react";
import { hear, styled, findNumber, STYLES } from "../lib/voice";

const HOLD = 3000;
const GUIDE = "স্ক্রিনের যেকোনো জায়গায় তিন সেকেন্ড চেপে ধরুন, কাঁপলে কমান্ড বলুন। উপরে বাঁ কোণে মেনু।";
const COMMANDS = "ক্যামেরা অন করো, ছবি তোলো, পড়ো, থামো, সহজে বুঝিয়ে বলো, সারাংশ বলো, সেভ করো নাম, নাম খোলো, ডিলিট নাম, ফাইলের তালিকা, কণ্ঠ বদলাও, পাহারা, বাংলা মোড, ইংলিশ মোড";
const split = (t: string) => t.match(/[^।.?!\n]*(?:[।?!\n]|\.(?!\d))+|[^।.?!\n]+/g)?.filter((x) => x.trim()) ?? [];
const files = (): Record<string, string> => { try { return JSON.parse(localStorage.getItem("files") ?? "{}"); } catch { return {}; } };

// one hold-anywhere button, camera only: no menus to find and no files to pick
export default function Reader() {
  const [status, setStatus] = useState(GUIDE);
  const [text, setText] = useState("");
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), timer = useRef<any>(null);
  const lang = useRef("bn-BD"), style = useRef(0), doc = useRef(""), held = useRef(false), alive = useRef(true);

  const speak = (t: string) => { speechSynthesis.cancel(); for (const p of split(t)) speechSynthesis.speak(styled(p, style.current)); };
  const say = (m: string) => { setStatus(m); speak(m); };
  const show = (t: string) => { doc.current = t; setText(t); if (t) speak(t); else say("লেখা পাওয়া যায়নি। কাগজটা সোজা করে আবার ছবি তোলো বলুন।"); };
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; speechSynthesis.cancel(); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  async function camera() {
    try {
      if (!stream.current) {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 } } });
        if (!alive.current || !video.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s; video.current.srcObject = s; await video.current.play();
      }
      say("ক্যামেরা চালু। কাগজের সামনে ধরে বলুন, ছবি তোলো।");
    } catch { say("ক্যামেরা চালু করা যায়নি। অনুমতি দিন।"); }
  }
  async function photo() {
    const v = video.current;
    if (!stream.current || !v?.videoWidth) return say("আগে বলুন, ক্যামেরা অন করো।");
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth; canvas.height = v.videoHeight; canvas.getContext("2d")!.drawImage(v, 0, 0);
    say("ছবি তোলা হয়েছে। লেখা পড়ছি, একটু অপেক্ষা করুন।");
    try {
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(["ben", "eng"]);
      try { show((await worker.recognize(canvas)).data.text.trim()); } finally { await worker.terminate(); }
    } catch { say("লেখা পড়া যায়নি। ইন্টারনেট দেখুন।"); }
  }
  async function ask(task: "explain" | "summary") {
    if (!doc.current) return say("আগে ছবি তুলুন।");
    say("একটু অপেক্ষা করুন");
    try { const d = await (await fetch("/api/explain", { method: "POST", body: JSON.stringify({ text: doc.current.slice(0, 8000), task }) })).json(); say(d.result ?? d.error); }
    catch { say("সংযোগ পাওয়া যাচ্ছে না।"); }
  }

  function command(raw: string) {
    const c = raw.toLowerCase().normalize("NFC").replace(/[।.?!]/g, "").trim();
    const has = (...w: string[]) => w.some((x) => c.includes(x.normalize("NFC")));
    const all = files();
    const name = c.replace(/(সেভ করো|সেভ কর|save|ডিলিট করো|ডিলিট|delete|মুছে দাও|মুছো|খোলো|খুলুন|খোল|open|ফাইলটা|ফাইল|নামে)/g, "").trim();
    if (has("বাংলা মোড", "bangla mode")) { lang.current = "bn-BD"; say("বাংলা মোড চালু"); }
    else if (has("ইংলিশ মোড", "english mode")) { lang.current = "en-US"; say("English mode on"); }
    else if (has("তালিকা", "list")) say(Object.keys(all).join(", ") || "কোনো ফাইল সেভ করা নেই।");
    else if (has("সেভ", "save")) {
      if (!doc.current || !name) return say("আগে ছবি তুলুন, তারপর বলুন সেভ করো আর ফাইলের নাম।");
      try { localStorage.setItem("files", JSON.stringify({ ...all, [name]: doc.current })); say(`${name} নামে সেভ হয়েছে।`); } catch { say("সেভ হয়নি।"); }
    } else if (has("ডিলিট", "delete", "মুছ")) {
      if (!all[name]) return say("এই নামে ফাইল নেই।");
      delete all[name]; localStorage.setItem("files", JSON.stringify(all)); say(`${name} মুছে ফেলা হয়েছে।`);
    } else if (has("খোল", "খুল", "open") && !has("ক্যামেরা", "camera")) { if (all[name]) show(all[name]); else say("এই নামে ফাইল নেই।"); }
    else if (has("ছবি", "photo", "picture")) photo();
    else if (has("ক্যামেরা", "camera")) camera();
    else if (has("বুঝিয়ে", "explain")) ask("explain");
    else if (has("সারাংশ", "summar")) ask("summary");
    else if (has("থাম", "stop")) speechSynthesis.cancel();
    else if (has("পাহারা", "guard")) { dispatchEvent(new Event("open-guard")); speak("পাহারা খোলা হলো। বড় বোতাম চেপে চালু করুন।"); }
    else if (has("কণ্ঠ", "voice")) { style.current = (style.current + 1) % STYLES.length; say(`${STYLES[style.current].name}। আমি এভাবে পড়ব।`); }
    else if (has("সাহায্য", "help")) say(`আপনি বলতে পারেন: ${COMMANDS}`);
    else if (has("পড়", "read")) { const n = findNumber(c); if (doc.current) speak(split(doc.current).slice((n ?? 1) - 1).join(" ")); else say("আগে ছবি তুলুন।"); }
    else say("বুঝতে পারিনি। সাহায্য বলুন।");
  }

  const down = () => {
    held.current = false;
    timer.current = setTimeout(() => {
      held.current = true; speechSynthesis.cancel(); navigator.vibrate?.(200); setStatus("শুনছি, বলুন…");
      hear(lang.current, setStatus, (t, error) => (t ? command(t) : say(error)));
    }, HOLD);
  };
  const up = () => { clearTimeout(timer.current); if (!held.current) say(GUIDE); };

  return (<div className="hold" role="button" tabIndex={0} aria-label={GUIDE} onContextMenu={(e) => e.preventDefault()}
    onPointerDown={down} onPointerUp={up} onPointerCancel={() => clearTimeout(timer.current)}
    onKeyDown={(e) => e.key === " " && !e.repeat && down()} onKeyUp={(e) => e.key === " " && up()}>
    <div className="orb">চেপে ধরুন</div>
    <p role="status" className="status">{status}</p>
    <video ref={video} muted playsInline />
    {text && <p className="text">{text}</p>}
  </div>);
}
