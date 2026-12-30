"use client";
import { useEffect, useMemo, useState } from "react";
import { hear, sayText } from "../lib/voice";
import Practice, { SignData } from "./Practice";
import Avatar, { FRAME_MS } from "./Avatar";
import Lessons from "./Lessons";
import AddSign from "./AddSign";
import { SIGNS, translate as toSigns, SignDef } from "../lib/signs";

const REPLIES = ["ভালো আছি", "আপনি কেমন আছেন", "হ্যাঁ", "না", "ধন্যবাদ", "বুঝতে পারিনি", "আবার বলুন", "আমার সাহায্য দরকার"];
const KINDS = [["word", "শব্দ"], ["letter-", "বর্ণ"], ["num-", "সংখ্যা"]] as const;
const kindOf = (id: string) => (id.startsWith("letter-") ? "letter-" : id.startsWith("num-") ? "num-" : "word");

export default function Signs({ tab, search, camera }: { tab: string; search: string; camera: boolean }) {
  const [data, setData] = useState<SignData[]>([]);
  const [scores, setScores] = useState<{ signId: string; score: number }[]>([]);
  const [admin, setAdmin] = useState(false);
  const [heard, setHeard] = useState("");
  const [queue, setQueue] = useState<string[]>([]);
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [reply, setReply] = useState("");
  const [log, setLog] = useState<{ mine: boolean; text: string }[]>([]);
  const [note, setNote] = useState("");
  const [custom, setCustom] = useState<SignDef[]>([]);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<string>("word");
  const [target, setTarget] = useState("come");
  const [useCamera, setUseCamera] = useState(false);
  const all = useMemo(() => [...custom, ...SIGNS.filter((x) => !custom.some((c) => c.id === x.id))], [custom]);
  const names = useMemo(() => Object.fromEntries(all.map((x) => [x.id, x.bn])), [all]);

  const load = () => {
    fetch("/api/signs").then((r) => r.ok && r.json()).then((d) => {
      if (!d) return;
      setData(d.signs); setAdmin(d.admin);
      setCustom(d.signs.filter((x: any) => x.frames?.length).map((x: any) => ({ id: x.signId, bn: x.bn, words: x.words, frames: x.frames, custom: true })));
    }).catch(() => {});
  };
  const loadScores = () => { fetch("/api/progress").then((r) => r.ok && r.json()).then((d) => d && setScores(d.scores ?? [])).catch(() => {}); };
  useEffect(() => { load(); loadScores(); return () => speechSynthesis.cancel(); }, []);

  const current = queue[step];
  const sign = all.find((x) => x.id === current);
  useEffect(() => {
    if (step >= queue.length - 1) return;
    const time = Math.max(current?.startsWith("letter-") ? 900 : 2400, (sign?.frames.length ?? 1) * (sign?.frames[0]?.ms ?? FRAME_MS));
    const t = setTimeout(() => setStep(step + 1), time);
    return () => clearTimeout(t);
  }, [step, queue, run]);

  // a clip in public/signs replaces the avatar for that sign
  const [clip, setClip] = useState("");
  useEffect(() => {
    let old = false;
    setClip("");
    if (current) fetch(`/signs/${current}.mp4`, { method: "HEAD" }).then((r) => { if (!old && r.ok) setClip(`/signs/${current}.mp4`); }).catch(() => {});
    return () => { old = true; };
  }, [current]);

  const find = (id: string) => data.find((d) => d.signId === id);
  const play = (ids: string[], quiz = false) => { setQueue(ids); setStep(0); setRun((n) => n + 1); setHidden(quiz); };

  useEffect(() => { setUseCamera(false); setNote(""); speechSynthesis.cancel(); play(tab === "practice" ? [target] : []); }, [tab]);
  useEffect(() => setQ(search), [search]);

  function translate(t: string) {
    if (!t.trim()) return;
    const { ids, missed } = toSigns(t, all);
    play(ids);
    setNote(missed.length ? `এই শব্দের ইশারা নেই: ${missed.join(", ")}` : "");
    setLog((l) => [...l, { mine: false, text: t }]);
  }

  function listen() {
    setNote("শুনছি… এখন বলুন");
    hear("bn-BD", setHeard, (t, error) => { setNote(error); if (t) { setHeard(t); translate(t); } });
  }

  function send(t: string) {
    if (!t.trim()) return;
    setNote("");
    sayText(t, () => setNote("এই ডিভাইসে বাংলা কণ্ঠ নেই। ফোনের Text-to-speech সেটিংস থেকে বাংলা নামিয়ে নিন।"));
    setLog((l) => [...l, { mine: true, text: t }]); setReply("");
    play(toSigns(t, all).ids);
  }

  async function addVideo(signId: string) {
    const videoUrl = prompt("যাচাই করা ভিডিওর https লিংক");
    if (videoUrl) { await fetch("/api/signs", { method: "POST", body: JSON.stringify({ signId, videoUrl }) }); load(); }
  }

  const needle = q.trim().toLowerCase();
  const shown = all.filter((x) => (needle ? `${x.bn} ${x.words.join(" ")} ${x.id}`.toLowerCase().includes(needle) : kindOf(x.id) === kind));
  const video = !hidden && sign ? find(sign.id)?.videoUrl : undefined;

  return (<>
    <div className="work">
      <div className="side">
        <div hidden={!!clip}><Avatar frames={sign?.frames} ask={sign?.ask} beat={`${run}-${step}`} /></div>
        {clip && <video key={`${clip}-${run}-${step}`} className="intro" src={clip} autoPlay muted playsInline />}
        <div className="progressline"><span style={{ width: queue.length ? `${((step + 1) / queue.length) * 100}%` : 0 }} /></div>
        <div className="now" aria-live="polite">
          <strong key={`${run}-${step}`}>{hidden ? "?" : sign?.bn ?? ""}</strong>
          {sign && <button onClick={() => play(queue, hidden)}>আবার দেখান</button>}
        </div>
        {video && <video key={sign!.id} src={video} autoPlay muted playsInline controls width="100%" />}
        <p className="soft"><small>ইশারার ভঙ্গি আনুমানিক, বিশেষজ্ঞ এখনো যাচাই করেননি।</small></p>
      </div>

      <div className="panel" key={tab}>
        {tab === "talk" && <>
          <section className="block">
            <h2>সামনের জন বলছেন</h2>
            <textarea aria-label="সামনের জনের কথা" placeholder="এখানে লিখুন, বা মাইক চাপুন" value={heard} onChange={(e) => setHeard(e.target.value)} />
            <div className="row">
              <button className="primary" onClick={listen}>মাইকে বলুন</button>
              <button onClick={() => translate(heard)}>ইশারায় দেখান</button>
            </div>
            <p role="status">{note}</p>
          </section>
          <section className="block">
            <h2>আপনার উত্তর</h2>
            <div className="chips">{REPLIES.map((r) => <button key={r} onClick={() => send(r)}>{r}</button>)}</div>
            <textarea aria-label="আপনার উত্তর" placeholder="উত্তর লিখুন" value={reply} onChange={(e) => setReply(e.target.value)} />
            <div className="row">
              <button className="primary" onClick={() => send(reply)}>বলে শোনান</button>
              {camera && <button onClick={() => setUseCamera(!useCamera)}>{useCamera ? "ক্যামেরা বন্ধ করুন" : "ইশারায় উত্তর দিন"}</button>}
            </div>
            {useCamera && <Practice signs={data} names={names} reload={load} onRecognize={(w) => setReply((r) => `${r} ${w}`.trim())} />}
          </section>
          {log.length > 0 && <ul className="log" aria-live="polite">{log.map((l, i) => <li key={i} className={l.mine ? "mine" : ""}>{l.text}</li>)}</ul>}
        </>}

        {tab === "learn" && <Lessons names={names} show={(id, quiz) => play([id], quiz)} />}

        {tab === "practice" && <>
          <h2>ইশারা অনুশীলন</h2>
          <p className="soft">পাশে ইশারাটি দেখে নিন, তারপর ক্যামেরার সামনে করুন।</p>
          <select aria-label="ইশারা বেছে নিন" value={target} onChange={(e) => { setTarget(e.target.value); play([e.target.value]); }}>
            {all.map((x) => <option key={x.id} value={x.id}>{x.bn}</option>)}
          </select>
          <Practice signs={data} names={names} target={target} admin={admin} reload={() => { load(); loadScores(); }} />
          {scores.length > 0 && <>
            <h3>সাম্প্রতিক স্কোর</h3>
            <table><tbody>{scores.map((s, i) => <tr key={i}><td>{names[s.signId] ?? s.signId}</td><td>{s.score}</td></tr>)}</tbody></table>
          </>}
        </>}

        {tab === "words" && <>
          <h2>ইশারার অভিধান ({all.length})</h2>
          <input aria-label="ইশারা খুঁজুন" placeholder="খুঁজুন: পানি, help, 25" value={q} onChange={(e) => setQ(e.target.value)} />
          {!needle && <div className="chips">{KINDS.map(([id, label]) => <button key={id} aria-pressed={kind === id} onClick={() => setKind(id)}>{label}</button>)}</div>}
          <div className="grid">{shown.map((x) => <button key={x.id} onClick={() => play([x.id])}>{x.bn}</button>)}</div>
          {needle && !shown.length && <button className="primary" onClick={() => play(toSigns(needle, all).ids)}>“{q.trim()}” বানান করে দেখান</button>}
          {admin && <>
            {sign && <p><button onClick={() => addVideo(sign.id)}>“{sign.bn}”-এর ভিডিও লিংক যোগ করুন</button></p>}
            <AddSign base={sign ?? all[0]} reload={load} preview={(d) => { setCustom((c) => [d, ...c.filter((x) => x.id !== d.id)]); play([d.id]); }} />
          </>}
        </>}
      </div>
    </div>
  </>);
}
