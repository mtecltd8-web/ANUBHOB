"use client";
import { useState } from "react";
import type { SignDef } from "../lib/signs";

export default function AddSign({ base, preview, reload }: { base: SignDef; preview: (s: SignDef) => void; reload: () => void }) {
  const [id, setId] = useState(""), [bn, setBn] = useState(""), [words, setWords] = useState("");
  const [json, setJson] = useState(""), [msg, setMsg] = useState("");
  const full = (frames: SignDef["frames"]) => frames.map((f) => {
    const h = (x: any) => [0, 1, 2, 3, 4, 5, 6].map((i) => x[i] ?? 0);
    return { r: h(f.r), ...(f.l && { l: h(f.l) }) };
  });
  async function run(save: boolean) {
    try {
      if (!/^[a-z0-9_-]{1,40}$/.test(id) || !bn) return setMsg("ছোট হাতের ইংরেজি ID আর বাংলা নাম দিন।");
      const sign = { id, bn, words: words.split(",").map((w) => w.trim()).filter(Boolean), frames: JSON.parse(json) };
      preview(sign as SignDef);
      if (!save) return setMsg("উপরের avatar-এ দেখুন।");
      const r = await fetch("/api/signs", { method: "POST", body: JSON.stringify({ signId: id, bn, words: sign.words, frames: sign.frames }) });
      setMsg(r.ok ? "সেভ হয়েছে।" : "সেভ হয়নি। সংখ্যাগুলো দেখুন।");
      if (r.ok) reload();
    } catch { setMsg("JSON ঠিক নেই।"); }
  }
  return (<details><summary>নতুন ইশারা যোগ করুন</summary>
    <input placeholder="ID, যেমন school" value={id} onChange={(e) => setId(e.target.value)} />
    <input placeholder="বাংলা নাম" value={bn} onChange={(e) => setBn(e.target.value)} />
    <input placeholder="শব্দ, কমা দিয়ে: স্কুল, school" value={words} onChange={(e) => setWords(e.target.value)} />
    <button onClick={() => setJson(JSON.stringify(full(base.frames)))}>“{base.bn}” থেকে কপি করে শুরু করুন</button>
    <textarea rows={6} aria-label="Frames JSON" placeholder="[x, y, z, আঙুল, pitch, yaw, roll]" value={json} onChange={(e) => setJson(e.target.value)} />
    <button onClick={() => run(false)}>আগে দেখুন</button>
    <button onClick={() => run(true)}>সেভ করুন</button>
    <p role="status">{msg}</p>
  </details>);
}
