"use client";
import { useEffect, useState } from "react";
const WEEKS = ["Alphabet ও Fingerspelling", "Greetings ও পরিচয়", "সংখ্যা ও সাধারণ প্রশ্ন", "দৈনন্দিন কথোপকথন", "Facial expression ও grammar", "বাস্তব কথোপকথন"];

export default function Lessons() {
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => { fetch("/api/progress").then((r) => r.ok && r.json()).then((d) => d && setDone(d.weeks)).catch(() => {}); }, []);
  async function finish(week: number) {
    const r = await fetch("/api/progress", { method: "POST", body: JSON.stringify({ week }) });
    if (r.ok) setDone((d) => [...d, week]);
  }
  return (<section>
    <h2>৬ সপ্তাহের কোর্স</h2>
    <progress max={6} value={done.length} style={{ width: "100%" }} />
    <ol>{WEEKS.map((w, i) => <li key={w}>{w}
      <button disabled={done.includes(i + 1)} onClick={() => finish(i + 1)}>{done.includes(i + 1) ? "সম্পন্ন" : "সম্পন্ন করুন"}</button>
    </li>)}</ol>
  </section>);
}
