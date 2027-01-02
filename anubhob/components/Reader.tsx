"use client";
import { useEffect, useRef, useState } from "react";
import { Mic, Camera, ScanText, BookOpen, Upload, Square, Download, Trash2 } from "lucide-react";
import { hear, findNumber } from "../lib/voice";
import { talk, hushSpeech, unlockSpeech } from "../lib/speak";
import { scan } from "../lib/scan";
import { Book, books, saveBook, removeBook, jpegToPdf } from "../lib/library";

const GUIDE = "যেকোনো জায়গায় এক সেকেন্ড চেপে ধরে কমান্ড বলুন, অথবা নিচের বড় কথা বলুন বোতাম চাপুন।";
const COMMANDS = "বইয়ের তালিকা, এক নম্বর খোলো, পাঁচ নম্বর পেজ, পরের পেজ, আগের পেজ, পড়ো, থামো, ক্যামেরা অন করো, ছবি তোলো, বুঝিয়ে বলো, সারাংশ, নাম রাখো, ডিলিট করো, ধীরে, দ্রুত, পাহারা";

export default function Reader() {
  const [status, setStatus] = useState("বই খুলুন, অথবা কাগজ স্ক্যান করুন।");
  const [text, setText] = useState("");
  const [list, setList] = useState<Book[]>([]);
  const [now, setNow] = useState("");
  const [busy, setBusy] = useState(false);
  const video = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), picker = useRef<HTMLInputElement>(null);
  const open = useRef<{ book: Book; pdf: any } | null>(null), doc = useRef(""), rate = useRef(.9), lang = useRef("bn-BD");
  const timer = useRef<any>(null), alive = useRef(true), job = useRef(0);

  const say = (m: string, en = "") => { setStatus(m); talk(m, en, rate.current); };
  const refresh = async () => { const all = await books(); setList(all); return all; };
  useEffect(() => {
    alive.current = true; refresh().catch(() => {});
    // a tap on empty space explains the screen
    const tap = (e: Event) => { if (!(e.target as HTMLElement).closest("button,a,summary,input,label,aside,header")) say(GUIDE, "Hold anywhere for one second and speak, or press the large talk button."); };
    addEventListener("click", tap);
    return () => { removeEventListener("click", tap); alive.current = false; job.current++; hushSpeech(); stream.current?.getTracks().forEach((t) => t.stop()); };
  }, []);

  function read(t: string, after?: () => void) { doc.current = t; setText(t); talk(t, "", rate.current, after); }
  async function page(n: number) {
    const o = open.current;
    if (!o) return say("আগে একটি বই খুলুন।");
    if (!o.pdf) return read(o.book.text ?? "");
    if (n < 1 || n > o.pdf.numPages) return say("এই পৃষ্ঠা নেই।");
    const id = ++job.current;
    hushSpeech(); setStatus(`পৃষ্ঠা ${n} / ${o.pdf.numPages}`);
    const pg = await o.pdf.getPage(n);
    let t: string = (await pg.getTextContent()).items.map((i: any) => (i.str ?? "") + (i.hasEOL ? "\n" : "")).join("").trim();
    if (!t) { // a scanned page: recognize the picture
      say(`পৃষ্ঠা ${n} পড়ার জন্য তৈরি করছি।`);
      const view = pg.getViewport({ scale: 2 }), c = document.createElement("canvas");
      c.width = view.width; c.height = view.height;
      await pg.render({ canvasContext: c.getContext("2d")!, viewport: view }).promise;
      const { createWorker } = await import("tesseract.js");
      const worker = await createWorker(["ben", "eng"]);
      try { t = (await worker.recognize(c)).data.text.trim(); } finally { await worker.terminate(); }
    }
    if (id !== job.current || !alive.current) return;
    o.book.page = n; await saveBook(o.book);
    if (!t) return say("এই পৃষ্ঠায় লেখা পাওয়া যায়নি।");
    read(t, () => { if (id === job.current && n < o.pdf.numPages) page(n + 1); });
  }

  async function openBook(book: Book) {
    job.current++; setNow(book.name);
    try {
      if (book.text !== undefined) { open.current = { book, pdf: null }; setStatus(book.name); return read(book.text); }
      say(`${book.name} খুলছি।`);
      const lib = await import("pdfjs-dist");
      lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      open.current = { book, pdf: await lib.getDocument({ data: await book.file.arrayBuffer() }).promise };
      await page(book.page);
    } catch { say("বইটি খোলা যায়নি।"); }
  }
  async function upload(f?: File) {
    if (!f) return;
    if (f.type !== "application/pdf") return say("শুধু পিডিএফ ফাইল দিন।");
    const book = { id: Date.now(), name: f.name.replace(/\.pdf$/i, ""), file: f, page: 1 };
    try { await saveBook(book); await refresh(); await openBook(book); } catch { say("বইটি সেভ করা যায়নি। ফোনে জায়গা আছে কি দেখুন।"); }
  }

  async function camera() {
    try {
      if (!stream.current) {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 } } });
        if (!alive.current || !video.current) return s.getTracks().forEach((t) => t.stop());
        stream.current = s; video.current.srcObject = s; await video.current.play();
      }
      say("ক্যামেরা চালু। কাগজ সামনে ধরে বলুন, ছবি তোলো।", "Camera is on.");
    } catch { say("ক্যামেরা চালু করা যায়নি। অনুমতি দিন।"); }
  }
  async function photo() {
    if (!stream.current) await camera();
    const v = video.current;
    if (!v?.videoWidth || busy) return;
    setBusy(true); navigator.vibrate?.(150); say("ছবি তোলা হয়েছে। দেখছি, অপেক্ষা করুন।", "Photo taken. Please wait.");
    try {
      const found = await scan(v);
      const img = new Image(); img.src = found.image; await img.decode();
      const pdf = jpegToPdf(Uint8Array.from(atob(found.image.split(",")[1]), (c) => c.charCodeAt(0)), img.width, img.height);
      const book = { id: Date.now(), name: `${found.type === "document" ? "স্ক্যান" : "ছবি"} ${(await books()).length + 1}`, file: pdf, text: found.text, page: 1 };
      await saveBook(book); await refresh();
      open.current = { book, pdf: null }; setNow(book.name); doc.current = found.text; setText(found.text);
      say(`${found.type === "document" ? "ডকুমেন্ট" : "এটি একটি বস্তু। ছবি"} পিডিএফ হিসেবে ${book.name} নামে সেভ হয়েছে। ${found.text}`, "Saved as PDF.");
    } catch { say("ছবিটা পড়া বা সেভ করা যায়নি। আবার চেষ্টা করুন।"); }
    setBusy(false);
  }
  async function ask(task: "explain" | "summary") {
    if (!doc.current) return say("আগে কিছু খুলুন বা স্ক্যান করুন।");
    say("একটু অপেক্ষা করুন।");
    try { const d = await (await fetch("/api/explain", { method: "POST", body: JSON.stringify({ text: doc.current.slice(0, 8000), task }) })).json(); say(d.result ?? d.error); }
    catch { say("সংযোগ পাওয়া যাচ্ছে না।"); }
  }

  async function command(raw: string) {
    const c = raw.toLowerCase().normalize("NFC").replace(/[।.?!]/g, "").trim();
    const has = (...w: string[]) => w.some((x) => c.includes(x.normalize("NFC")));
    const all = await books().catch(() => [] as Book[]), n = findNumber(c), cur = open.current;
    const named = all.find((b) => c.includes(b.name.toLowerCase().normalize("NFC")));
    if (has("থাম", "stop")) { job.current++; hushSpeech(); setStatus("থেমেছি।"); }
    else if (n !== null && has("page", "পেজ", "পৃষ্ঠা", "পাতা")) page(n);
    else if (has("পরের", "next")) page((cur?.book.page ?? 0) + 1);
    else if (has("আগের", "previous")) page((cur?.book.page ?? 2) - 1);
    else if (has("ছবি", "স্ক্যান", "photo", "scan")) photo();
    else if (has("ক্যামেরা", "camera")) camera();
    else if (has("ডিলিট", "delete", "মুছ")) {
      const b = named ?? (n ? all[n - 1] : cur?.book);
      if (!b) return say("কোনটা মুছব? নাম বা নম্বর বলুন।");
      await removeBook(b.id); await refresh(); say(`${b.name} মুছে ফেলা হয়েছে।`);
    } else if (has("নাম রাখ", "সেভ", "save")) {
      const name = c.replace(/(নাম রাখো|নাম রাখ|সেভ করো|সেভ|save as|save)/g, "").trim();
      if (!cur || !name) return say("বলুন, নাম রাখো, তারপর নামটা।");
      cur.book.name = name; await saveBook(cur.book); await refresh(); setNow(name); say(`${name} নামে সেভ হয়েছে।`);
    } else if (has("তালিকা", "বই", "পিডিএফ", "list", "book") && !has("খোল", "খুল", "open")) say(all.length ? all.map((b, i) => `${i + 1} নম্বর, ${b.name}`).join("। ") + "। কোনটা খুলব?" : "কোনো বই নেই। বই যোগ করুন বোতাম চাপুন।");
    else if (named || (n && all[n - 1]) || has("খোল", "খুল", "open")) {
      const b = named ?? (n ? all[n - 1] : all.length === 1 ? all[0] : undefined);
      if (b) openBook(b); else say("কোন বই? তালিকা বলুন।");
    } else if (has("বুঝিয়ে", "explain")) ask("explain");
    else if (has("সারাংশ", "summar")) ask("summary");
    else if (has("পড়", "read", "আবার")) { if (cur?.pdf) page(cur.book.page); else if (doc.current) read(doc.current); else say("আগে কিছু খুলুন।"); }
    else if (has("ধীরে", "slow")) { rate.current = .65; say("এখন ধীরে পড়ব।"); }
    else if (has("দ্রুত", "fast")) { rate.current = 1.15; say("এখন দ্রুত পড়ব।"); }
    else if (has("পাহারা", "guard")) { dispatchEvent(new Event("open-guard")); talk("পাহারা খোলা হলো।"); }
    else if (has("ইংলিশ", "english")) { lang.current = "en-US"; say("English mode on"); }
    else if (has("বাংলা", "bangla")) { lang.current = "bn-BD"; say("বাংলা মোড চালু।"); }
    else if (has("সাহায্য", "help")) say(`আপনি বলতে পারেন: ${COMMANDS}`);
    else say("বুঝতে পারিনি। সাহায্য বলুন।");
  }

  function listen() {
    unlockSpeech(); job.current++; hushSpeech(); navigator.vibrate?.(200); setStatus("শুনছি, বলুন…");
    hear(lang.current, setStatus, (t, error) => (t ? command(t) : say(error)));
  }
  const hold = { onPointerDown: (e: React.PointerEvent) => { if (!(e.target as HTMLElement).closest("button,a,label,input")) timer.current = setTimeout(listen, 1000); },
    onPointerUp: () => clearTimeout(timer.current), onPointerCancel: () => clearTimeout(timer.current), onPointerLeave: () => clearTimeout(timer.current), onContextMenu: (e: React.MouseEvent) => e.preventDefault() };

  return (<div className="reading" {...hold}>
    <div className="now-card"><small>{now || "কোনো বই খোলা নেই"}</small><p role="status">{status}</p>{text && <div className="page-text">{text}</div>}</div>
    <video ref={video} muted playsInline className="lens-view" />
    <div className="actions">
      <button onClick={camera}><Camera />ক্যামেরা</button>
      <button onClick={photo} disabled={busy}><ScanText />স্ক্যান</button>
      <button onClick={() => picker.current?.click()}><Upload />বই যোগ করুন</button>
      <button onClick={() => { job.current++; hushSpeech(); }}><Square />থামুন</button>
    </div>
    <input ref={picker} type="file" accept="application/pdf" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ""; }} />
    <h3><BookOpen size={20} /> আমার বই ও স্ক্যান</h3>
    {!list.length && <p className="soft">এখনো কিছু নেই।</p>}
    <ul className="shelf">{list.map((b, i) => <li key={b.id}>
      <button onClick={() => { unlockSpeech(); openBook(b); }}><b>{i + 1}</b>{b.name}</button>
      <button aria-label={`${b.name} ডাউনলোড`} onClick={() => { const a = document.createElement("a"); a.href = URL.createObjectURL(b.file); a.download = `${b.name}.pdf`; a.click(); }}><Download size={18} /></button>
      <button aria-label={`${b.name} মুছুন`} onClick={async () => { await removeBook(b.id); refresh(); }}><Trash2 size={18} /></button>
    </li>)}</ul>
    <button className="talk primary" onClick={listen}><Mic size={26} />কথা বলুন</button>
  </div>);
}
