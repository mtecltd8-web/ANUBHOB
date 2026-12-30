"use client";
import { useEffect, useRef, useState } from "react";
import { hear, styled, findNumber, STYLES } from "../lib/voice";

const split = (t: string) => t.match(/[^।.?!\n]*(?:[।?!\n]|\.(?!\d))+|[^।.?!\n]+/g)?.filter((x) => x.trim()) ?? [];
let style = 0; // chosen voice, remembered on this device
const speak = (t: string) => {
  speechSynthesis.cancel();
  for (const part of split(t)) speechSynthesis.speak(styled(part, style));
};

async function ocr(image: File | HTMLCanvasElement) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ben", "eng"]);
  try { return (await worker.recognize(image)).data.text.trim(); }
  finally { await worker.terminate(); }
}

const COMMANDS = "দুই নম্বর পেজ থেকে পড়ো, তিন নম্বর লাইন থেকে পড়ো, কণ্ঠ বদলাও, পড়ুন, থামুন, বিরতি, চালিয়ে যান, পরের অংশ, আগের অংশ, পরের পৃষ্ঠা, আগের পৃষ্ঠা, বুঝিয়ে দিন, সারাংশ, ক্যামেরা, ফাইল খুলুন, সাহায্য, লগআউট";

export default function Reader() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("ছবি তুলুন, অথবা ছবি বা PDF বেছে নিন।");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [lang, setLang] = useState("bn-BD");
  const [listening, setListening] = useState(false);
  const [at, setAt] = useState(-1);
  const pdf = useRef<any>(null);
  const doc = useRef("");
  const job = useRef(0); // ignore results from an older request
  const pos = useRef(0);
  const camera = useRef<HTMLInputElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const parts = split(text);
  const playing = useRef(0); // a newer playback or a stop ends the automatic page turn
  const [voice, setVoice] = useState(0);

  useEffect(() => {
    try { style = Number(localStorage.getItem("voice")) % STYLES.length || 0; setVoice(style); } catch {}
  }, []);
  function pickVoice(n: number) {
    style = n; setVoice(n);
    try { localStorage.setItem("voice", String(n)); } catch {}
    say(`${STYLES[n].name}। আমি এভাবে পড়ব।`);
  }

  useEffect(() => () => speechSynthesis.cancel(), []);

  const say = (m: string) => { setStatus(m); speak(m); };
  const halt = () => { playing.current++; speechSynthesis.cancel(); };

  function playFrom(i: number, list = parts, at_page = page) {
    if (!list.length) return say("পড়ার মতো কিছু নেই।");
    halt();
    const start = Math.min(Math.max(i, 0), list.length - 1);
    pos.current = start; setAt(start);
    const run = playing.current;
    list.slice(start).forEach((p, k) => {
      const u = styled(p, style);
      // at the end of a PDF page, carry on with the next one
      if (start + k === list.length - 1) u.onend = () => { if (run === playing.current && pdf.current && at_page < pdf.current.numPages) readPage(at_page + 1); };
      u.onstart = () => { pos.current = start + k; setAt(start + k); };
      speechSynthesis.speak(u);
    });
  }

  const show = (t: string, at_page = page) => {
    setText(t); setAt(-1); pos.current = 0;
    if (!t) return say("লেখা পাওয়া যায়নি।");
    setStatus("পড়ে শোনাচ্ছি।"); playFrom(0, split(t), at_page);
  };

  async function readPage(n: number) {
    const d = pdf.current;
    if (!d) return say("আগে একটি PDF খুলুন।");
    if (n < 1 || n > d.numPages) return say("আর কোনো পৃষ্ঠা নেই।");
    const id = ++job.current;
    halt();
    setPage(n); setText(""); say(`পৃষ্ঠা ${n} লোড হচ্ছে`);
    try {
      const pg = await d.getPage(n);
      let t: string = (await pg.getTextContent()).items.map((i: any) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join("").trim();
      if (!t) { // scanned page
        const viewport = pg.getViewport({ scale: 2 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width; canvas.height = viewport.height;
        await pg.render({ canvasContext: canvas.getContext("2d")!, viewport }).promise;
        t = await ocr(canvas);
      }
      if (id !== job.current) return;
      show(t, n);
      fetch("/api/history", { method: "POST", body: JSON.stringify({ doc: doc.current, page: n }) }).catch(() => {});
    } catch { if (id === job.current) say("পৃষ্ঠাটি পড়া যায়নি।"); }
  }

  async function open(f?: File) {
    if (!f) return;
    const id = ++job.current;
    pdf.current = null; setPages(0); setText(""); say("ফাইল খোলা হচ্ছে");
    try {
      if (f.type !== "application/pdf") {
        const t = await ocr(f);
        if (id === job.current) show(t);
        return;
      }
      const lib = await import("pdfjs-dist");
      lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      pdf.current = await lib.getDocument({ data: await f.arrayBuffer() }).promise;
      setPages(pdf.current.numPages);
      doc.current = `${f.name}:${f.size}`.slice(-200);
      const r = await fetch(`/api/history?doc=${encodeURIComponent(doc.current)}`).catch(() => null);
      await readPage(r?.ok ? (await r.json()).page : 1);
    } catch { if (id === job.current) say("ফাইলটি পড়া যায়নি।"); }
  }

  async function ask(task: "explain" | "summary") {
    if (!text) return say("আগে কিছু পড়ুন।");
    const id = ++job.current;
    say("একটু অপেক্ষা করুন");
    try {
      const r = await fetch("/api/explain", { method: "POST", body: JSON.stringify({ text: text.slice(0, 8000), task }) });
      const d = await r.json();
      if (id === job.current) say(d.result ?? d.error);
    } catch { if (id === job.current) say("সংযোগ পাওয়া যাচ্ছে না।"); }
  }

  async function logout() {
    await fetch("/api/auth", { method: "DELETE" });
    location.assign("/");
  }

  function command(c: string) {
    // both sides are normalized, or য় and ড় never match
    const has = (...w: string[]) => w.some((x) => c.includes(x.normalize("NFC")));
    const n = findNumber(c);
    if (n !== null && has("page", "পেজ", "পৃষ্ঠা", "পাতা")) return void readPage(n);
    if (n !== null && has("line", "part", "paragraph", "লাইন", "অংশ", "বাক্য")) return playFrom(n - 1);
    // "<some words> থেকে পড়ো": start at the sentence containing those words
    const from = c.match(/^(.+?)\s*(?:লেখা\s*)?থেকে\s*পড়/)?.[1]?.replace(/(এখান|সেখান)$/, "").trim();
    if (from) { const i = parts.findIndex((p) => p.toLowerCase().normalize("NFC").includes(from)); return i < 0 ? say("এই কথাটা এই পৃষ্ঠায় পাইনি।") : playFrom(i); }
    if (has("voice", "কণ্ঠ", "গলা")) pickVoice((style + 1) % STYLES.length);
    else if (has("এখান থেকে", "from here")) playFrom(pos.current);
    else if (has("next part", "next paragraph", "পরের অংশ")) playFrom(pos.current + 1);
    else if (has("previous part", "previous paragraph", "আগের অংশ")) playFrom(pos.current - 1);
    else if (has("next", "পরের", "পরবর্তী")) readPage(page + 1);
    else if (has("previous", "আগের")) readPage(page - 1);
    else if (has("pause", "বিরতি")) halt();
    else if (has("resume", "continue", "চালিয়ে")) playFrom(pos.current);
    else if (has("stop", "থাম")) { halt(); pos.current = 0; setAt(-1); }
    else if (has("explain", "বুঝিয়ে")) ask("explain");
    else if (has("summar", "সারাংশ")) ask("summary");
    else if (has("log out", "logout", "লগআউট", "লগ আউট")) logout();
    else if (has("help", "সাহায্য")) say(`আপনি বলতে পারেন: ${COMMANDS}`);
    else if (has("camera", "ক্যামেরা")) { camera.current?.focus(); speak("ক্যামেরা খুলতে এন্টার চাপুন বা বোতামে ট্যাপ করুন"); }
    else if (has("open", "খোল")) { picker.current?.focus(); speak("ফাইল খুলতে এন্টার চাপুন বা বোতামে ট্যাপ করুন"); }
    else if (has("repeat", "আবার")) playFrom(pos.current);
    else if (has("read", "পড়")) playFrom(0);
    else say("বুঝতে পারিনি। সাহায্য বলুন।");
  }

  function listen() {
    setListening(true);
    hear(lang, setStatus, (t, error) => { setListening(false); if (t) command(t.toLowerCase().normalize("NFC")); else say(error); });
  }

  return (<>
    <h1 className="status">রিডিং অ্যাসিস্ট্যান্ট</h1>
    <div className="mic">
      <button className={listening ? "primary live" : "primary"} disabled={listening} onClick={listen}>{listening ? "শুনছি" : "বলুন"}</button>
      <div className="chips" role="group" aria-label="কমান্ডের ভাষা">
        <button aria-pressed={lang === "bn-BD"} onClick={() => setLang("bn-BD")}>বাংলা</button>
        <button aria-pressed={lang === "en-US"} onClick={() => setLang("en-US")}>English</button>
        <button onClick={() => command("help")}>কী কী বলা যায়</button>
      </div>
    </div>
    <div className="chips" role="group" aria-label="কণ্ঠ">{STYLES.map((v, i) => <button key={v.name} aria-pressed={voice === i} onClick={() => pickVoice(i)}>{v.name}</button>)}</div>
    <div className="pick">
      <label>ছবি তুলুন<input ref={camera} type="file" accept="image/*" capture="environment" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} /></label>
      <label>ফাইল বেছে নিন<input ref={picker} type="file" accept="image/*,application/pdf" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} /></label>
    </div>
    <p role="status" className="status">{status}</p>
    {pages > 0 && <div className="row">
      <button onClick={() => readPage(page - 1)}>আগের পৃষ্ঠা</button>
      <label className="grow">পৃষ্ঠা {page} / {pages}<input type="number" min={1} max={pages} key={page} defaultValue={page}
        onKeyDown={(e) => e.key === "Enter" && readPage(Number(e.currentTarget.value))} /></label>
      <button onClick={() => readPage(page + 1)}>পরের পৃষ্ঠা</button>
    </div>}
    {text && <>
      <div className="row">
        <button onClick={() => ask("explain")}>সহজ করে বুঝিয়ে দিন</button>
        <button onClick={() => ask("summary")}>সারাংশ বলুন</button>
      </div>
      <p className="text">{parts.map((p, i) => <span key={i} className={i === at ? "on" : ""} onClick={() => playFrom(i)}>{p}</span>)}</p>
      <div className="player"><div className="row">
        <button aria-label="আগের অংশ" onClick={() => playFrom(pos.current - 1)}>আগেরটা</button>
        <button className="primary" onClick={() => playFrom(pos.current)}>পড়ুন</button>
        <button onClick={halt}>বিরতি</button>
        <button aria-label="পরের অংশ" onClick={() => playFrom(pos.current + 1)}>পরেরটা</button>
      </div></div>
    </>}
  </>);
}
