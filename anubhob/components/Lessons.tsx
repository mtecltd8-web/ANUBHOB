"use client";
import { useEffect, useState } from "react";

const words = (s: string) => s.split(" ");
const WEEKS: { title: string; note: string; ids: string[] }[] = [
  { title: "বর্ণমালা ও বানান", note: "যে শব্দের নিজস্ব ইশারা নেই, তা অক্ষর ধরে বানান করা হয়।", ids: [..."abcdefghijklmnopqrstuvwxyz"].map((c) => `letter-${c}`) },
  { title: "সম্ভাষণ ও পরিচয়", note: "হাসিমুখে, চোখে চোখ রেখে ইশারা করুন।", ids: words("hello thanks please sorry welcome ask-name name me my how fine good bad") },
  { title: "সংখ্যা ও সাধারণ প্রশ্ন", note: "২১ থেকে ৯৯ সাধারণত দুই অঙ্ক পরপর দেখানো হয়।", ids: [...Array.from({ length: 21 }, (_, i) => `num-${i}`), ...words("num-30 num-50 num-100 what where question yes no")] },
  { title: "দৈনন্দিন কথা", note: "খাবার, ঘর আর পরিবারের ইশারা।", ids: words("eat drink water hungry thirsty toilet home school work family mom dad friend come go sit help") },
  { title: "মুখভঙ্গি ও ব্যাকরণ", note: "কী, কোথায়, কেমন ধরনের প্রশ্নে ভুরু ও মুখের ভাব অর্থের অংশ।", ids: words("what where how ask-name yes no again understand not-understand") },
  { title: "বাস্তব কথোপকথন", note: "ডাক্তার, সময় আর প্রয়োজনের কথা।", ids: words("doctor medicine pain sick money time today tomorrow yesterday need want help") },
];
const shuffle = <T,>(a: T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
type Quiz = { week: number; queue: string[]; n: number; right: number; options: string[]; picked?: string };
const TOTAL = 5;

export default function Lessons({ names, show }: { names: Record<string, string>; show: (id: string, hidden?: boolean) => void }) {
  const [done, setDone] = useState<number[]>([]);
  const [open, setOpen] = useState(0);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [result, setResult] = useState("");
  useEffect(() => { fetch("/api/progress").then((r) => r.ok && r.json()).then((d) => d && setDone(d.weeks)).catch(() => {}); }, []);

  const options = (week: number, answer: string) => shuffle([answer, ...shuffle(WEEKS[week].ids.filter((x) => x !== answer)).slice(0, 3)]);

  function start(week: number) {
    const queue = shuffle(WEEKS[week].ids).slice(0, TOTAL);
    setResult(""); setQuiz({ week, queue, n: 0, right: 0, options: options(week, queue[0]) });
    show(queue[0], true);
  }

  async function next(q: Quiz) {
    const right = q.right + (q.picked === q.queue[q.n] ? 1 : 0), n = q.n + 1;
    if (n < q.queue.length) { setQuiz({ week: q.week, queue: q.queue, n, right, options: options(q.week, q.queue[n]) }); return show(q.queue[n], true); }
    setQuiz(null);
    if (right < 4) return setResult(`${TOTAL}টির মধ্যে ${right}টি ঠিক। ৪টি হলে সপ্তাহ শেষ হবে।`);
    const r = await fetch("/api/progress", { method: "POST", body: JSON.stringify({ week: q.week + 1 }) }).catch(() => null);
    if (r?.ok) setDone((d) => [...new Set([...d, q.week + 1])]);
    setResult(r?.ok ? `${TOTAL}টির মধ্যে ${right}টি ঠিক। সপ্তাহ ${q.week + 1} শেষ!` : "ফল সেভ হয়নি। আবার চেষ্টা করুন।");
  }

  if (quiz) {
    const answer = quiz.queue[quiz.n];
    return (<div className="panel">
      <h2>প্রশ্ন {quiz.n + 1}/{quiz.queue.length}: কোন ইশারাটি দেখলেন?</h2>
      <div className="quiz">{quiz.options.map((id) => <button key={id} disabled={!!quiz.picked} onClick={() => setQuiz({ ...quiz, picked: id })}>
        {names[id]}{quiz.picked && id === answer ? " ✓" : quiz.picked === id ? " ✗" : ""}</button>)}</div>
      <p role="status">{quiz.picked && (quiz.picked === answer ? "ঠিক হয়েছে।" : `সঠিক উত্তর: ${names[answer]}`)}</p>
      <div className="row">
        {quiz.picked && <button className="primary" onClick={() => next(quiz)}>{quiz.n + 1 < quiz.queue.length ? "পরের প্রশ্ন" : "ফল দেখুন"}</button>}
        <button className="plain" onClick={() => setQuiz(null)}>কুইজ বন্ধ করুন</button>
      </div>
    </div>);
  }

  return (<div className="panel">
    <h2>৬ সপ্তাহের কোর্স</h2>
    <progress max={6} value={done.length} aria-label="কোর্সের অগ্রগতি" />
    <p>⭐ পয়েন্ট: {done.length * 100}</p>
    <p role="status">{result || `${done.length}টি সপ্তাহ শেষ হয়েছে।`}</p>
    <ol className="weeks">{WEEKS.map((w, i) => <li key={w.title}>
      <button aria-expanded={open === i} disabled={i > 0 && !done.includes(i)} onClick={() => setOpen(open === i ? -1 : i)}>
        <span>{i > 0 && !done.includes(i) ? "🔒 " : ""}লেভেল {i + 1}: {w.title}</span>{done.includes(i + 1) && <span className="done">শেষ ✓</span>}
      </button>
      {open === i && <div className="panel">
        <p className="soft">{w.note}</p>
        <div className="chips">{w.ids.map((id) => <button key={id} onClick={() => show(id)}>{names[id]}</button>)}</div>
        <button className="primary" onClick={() => start(i)}>কুইজ দিন</button>
      </div>}
    </li>)}</ol>
  </div>);
}
