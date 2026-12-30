"use client";
import { useEffect, useMemo, useState } from "react";
import Practice, { SignData } from "./Practice";
import Avatar from "./Avatar";
import Lessons from "./Lessons";
import AddSign from "./AddSign";
import { SIGNS, translate as toSigns, SignDef } from "../lib/signs";

const REPLIES = ["হ্যাঁ", "না", "ধন্যবাদ", "বুঝতে পারিনি", "আবার বলুন", "আমার সাহায্য দরকার"];

export default function Signs() {
  const [data, setData] = useState<SignData[]>([]);
  const [admin, setAdmin] = useState(false);
  const [heard, setHeard] = useState("");
  const [queue, setQueue] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [reply, setReply] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [custom, setCustom] = useState<SignDef[]>([]);
  const [q, setQ] = useState("");
  const all = useMemo(() => [...custom, ...SIGNS.filter((x) => !custom.some((c) => c.id === x.id))], [custom]);

  const load = () => { fetch("/api/signs").then((r) => r.ok && r.json()).then((d) => { if (d) { setData(d.signs); setAdmin(d.admin); setCustom(d.signs.filter((x: any) => x.frames?.length).map((x: any) => ({ id: x.signId, bn: x.bn, words: x.words, frames: x.frames, custom: true }))); } }).catch(() => {}); };
  useEffect(load, []);
  useEffect(() => {
    if (step >= queue.length - 1) return;
    const t = setTimeout(() => setStep(step + 1), queue[step]?.startsWith("letter-") ? 900 : 2400);
    return () => clearTimeout(t);
  }, [step, queue]);

  const find = (id: string) => data.find((d) => d.signId === id);

  function translate(t: string) {
    const { ids, missed } = toSigns(t, all);
    setQueue(ids); setStep(0);
    setNote(missed.length ? `ইশারা নেই: ${missed.join(", ")}` : "");
    if (t) setLog((l) => [...l, `সামনের জন: ${t}`]);
  }

  function listen() {
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return setNote("এই ব্রাউজারে ভয়েস চলে না। লিখে দিন।");
    speechSynthesis.cancel();
    const r = new SR();
    r.lang = "bn-BD";
    r.onresult = (e: any) => { const t = e.results[0][0].transcript; setHeard(t); translate(t); };
    r.onerror = () => setNote("শোনা যায়নি। আবার চেষ্টা করুন।");
    r.onend = () => setNote((n) => (n === "শুনছি…" ? "" : n));
    setNote("শুনছি…"); r.start();
  }

  function send(t: string) {
    if (!t.trim()) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t); u.lang = "bn-BD"; speechSynthesis.speak(u);
    setLog((l) => [...l, `আপনি: ${t}`]); setReply("");
    setQueue(toSigns(t, all).ids); setStep(0);
  }

  async function addVideo(signId: string) {
    const videoUrl = prompt("Verified ভিডিওর https লিংক");
    if (videoUrl) { await fetch("/api/signs", { method: "POST", body: JSON.stringify({ signId, videoUrl }) }); load(); }
  }

  const current = queue[step];
  const sign = all.find((x) => x.id === current);
  const shown = all.filter((x) => `${x.bn} ${x.words.join(" ")} ${x.id}`.toLowerCase().includes(q.toLowerCase())).slice(0, 80);
  return (<section>
    <h2>সামনের জন বলবেন</h2>
    <button onClick={listen}>🎤 বলুন</button>
    <textarea aria-label="সামনের জনের কথা" placeholder="অথবা লিখুন" value={heard} onChange={(e) => setHeard(e.target.value)} />
    <button onClick={() => translate(heard)}>ইশারায় দেখান</button>
    <p role="status" style={{ fontSize: "1.5rem" }}>{note}</p>
    <Avatar frames={sign?.frames} />
    {sign && <>
      <h3>{sign.bn} ({step + 1}/{queue.length})</h3>
      {find(sign.id)?.videoUrl && <video key={sign.id} src={find(sign.id)!.videoUrl} autoPlay muted playsInline controls width="100%" />}
      <button onClick={() => { setStep(0); setQueue([...queue]); }}>আবার দেখান</button>
    </>}
    <p><small>ইশারার ভঙ্গিগুলো আনুমানিক।</small></p>

    <h2>আপনার উত্তর</h2>
    {REPLIES.map((r) => <button key={r} onClick={() => send(r)}>{r}</button>)}
    <textarea aria-label="আপনার উত্তর" placeholder="উত্তর লিখুন বা নিচের ক্যামেরায় ইশারা করুন" value={reply} onChange={(e) => setReply(e.target.value)} />
    <button onClick={() => send(reply)}>বলে শোনান</button>
    <Practice signs={data} names={Object.fromEntries(all.map((x) => [x.id, x.bn]))} admin={admin} reload={load}
      onRecognize={(word) => setReply((r) => `${r} ${word}`.trim())} />

    <h2>কথোপকথন</h2>
    <ul aria-live="polite">{log.map((l, i) => <li key={i}>{l}</li>)}</ul>

    <h2>ইশারার অভিধান ({all.length})</h2>
    <input aria-label="ইশারা খুঁজুন" placeholder="খুঁজুন: পানি, help, A" value={q} onChange={(e) => setQ(e.target.value)} />
    <div className="grid">{shown.map((x) => <button key={x.id} onClick={() => { setQueue([x.id]); setStep(0); }}>{x.bn}</button>)}</div>
    {admin && <>
      {sign && <button onClick={() => addVideo(sign.id)}>“{sign.bn}”-এর ভিডিও লিংক যোগ করুন</button>}
      <AddSign base={sign ?? all[0]} reload={load} preview={(d) => { setCustom((c) => [d, ...c.filter((x) => x.id !== d.id)]); setQueue([d.id]); setStep(0); }} />
    </>}
    <Lessons />
  </section>);
}
