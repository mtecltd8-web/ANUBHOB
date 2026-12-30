"use client";
import { useRef, useState } from "react";

const speak = (t: string) => {
  speechSynthesis.cancel();
  for (const part of t.match(/[^।.?!\n]+[।.?!]?/g) ?? []) {
    const u = new SpeechSynthesisUtterance(part);
    u.lang = /[\u0980-\u09FF]/.test(part) ? "bn-BD" : "en-US";
    speechSynthesis.speak(u);
  }
};

async function ocr(image: File | HTMLCanvasElement) {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ben", "eng"]);
  try { return (await worker.recognize(image)).data.text.trim(); }
  finally { await worker.terminate(); }
}

export default function Reader() {
  const [text, setText] = useState("");
  const [status, setStatus] = useState("ছবি বা PDF বেছে নিন।");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [lang, setLang] = useState("bn-BD");
  const pdf = useRef<any>(null);
  const doc = useRef("");
  const job = useRef(0); // ignore results from an older request
  const input = useRef<HTMLInputElement>(null);

  const say = (m: string) => { setStatus(m); speak(m); };
  const show = (t: string) => { setText(t); setStatus(t ? "পড়া শেষ।" : "লেখা পাওয়া যায়নি।"); speak(t || "লেখা পাওয়া যায়নি"); };

  async function readPage(n: number) {
    const d = pdf.current;
    if (!d) return say("আগে একটি PDF খুলুন।");
    if (n < 1 || n > d.numPages) return say("আর কোনো পৃষ্ঠা নেই।");
    const id = ++job.current;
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
      show(t);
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

  function command(c: string) {
    const has = (...w: string[]) => w.some((x) => c.includes(x));
    if (has("next", "পরের", "পরবর্তী")) readPage(page + 1);
    else if (has("previous", "আগের")) readPage(page - 1);
    else if (has("pause", "বিরতি")) speechSynthesis.pause();
    else if (has("resume", "চালিয়ে")) speechSynthesis.resume();
    else if (has("stop", "থাম")) speechSynthesis.cancel();
    else if (has("explain", "বুঝিয়ে")) ask("explain");
    else if (has("summar", "সারাংশ")) ask("summary");
    else if (has("open", "camera", "খোল", "ক্যামেরা")) { input.current?.focus(); speak("ফাইল খুলতে এন্টার চাপুন বা বোতামে ট্যাপ করুন"); }
    else if (has("read", "repeat", "পড়", "আবার")) speak(text || "পড়ার মতো কিছু নেই");
    else speak("বুঝতে পারিনি");
  }

  function listen() {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return say("এই ব্রাউজারে ভয়েস কমান্ড চলে না।");
    speechSynthesis.cancel();
    const r = new SR();
    r.lang = lang;
    r.onresult = (e: any) => command(e.results[0][0].transcript.toLowerCase().normalize("NFC"));
    r.onerror = () => say("শোনা যায়নি। আবার বলুন।");
    r.start();
  }

  return (<section>
    <h2>রিডিং অ্যাসিস্ট্যান্ট</h2>
    <button onClick={listen}>ভয়েস কমান্ড দিন</button>
    <select aria-label="কমান্ডের ভাষা" value={lang} onChange={(e) => setLang(e.target.value)}>
      <option value="bn-BD">বাংলা কমান্ড</option><option value="en-US">English commands</option>
    </select>
    <label>ছবি বা PDF<input ref={input} type="file" accept="image/*,application/pdf" onChange={(e) => open(e.target.files?.[0])} /></label>
    <p role="status">{status}</p>
    {pages > 0 && <>
      <label>পৃষ্ঠা ({pages}টির মধ্যে {page})<input type="number" min={1} max={pages} key={page} defaultValue={page}
        onKeyDown={(e) => e.key === "Enter" && readPage(Number(e.currentTarget.value))} /></label>
      <button onClick={() => readPage(page - 1)}>আগের পৃষ্ঠা</button>
      <button onClick={() => readPage(page + 1)}>পরের পৃষ্ঠা</button>
    </>}
    {text && <>
      <button onClick={() => speak(text)}>পড়ে শোনান</button>
      <button onClick={() => speechSynthesis.pause()}>বিরতি</button>
      <button onClick={() => speechSynthesis.resume()}>চালিয়ে যান</button>
      <button onClick={() => speechSynthesis.cancel()}>থামান</button>
      <button onClick={() => ask("explain")}>সহজ করে বুঝিয়ে দিন</button>
      <button onClick={() => ask("summary")}>সারাংশ বলুন</button>
      <p style={{ whiteSpace: "pre-wrap" }}>{text}</p>
    </>}
  </section>);
}
