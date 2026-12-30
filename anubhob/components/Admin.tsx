"use client";
import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import Teach from "./Teach";
import AddSign from "./AddSign";
import { SIGNS, SignDef } from "../lib/signs";

const FEATURES = [["learn", "কোর্স ও কুইজ"], ["practice", "ক্যামেরা অনুশীলন"], ["ai", "AI ব্যাখ্যা ও সারাংশ"]] as const;

export default function Admin() {
  const [data, setData] = useState<any>(null);
  const [base, setBase] = useState<SignDef>(SIGNS[0]);
  const [msg, setMsg] = useState("");
  const load = () => { fetch("/api/admin").then((r) => (r.ok ? r.json() : Promise.reject())).then(setData).catch(() => setMsg("তথ্য আনা যায়নি।")); };
  useEffect(load, []);
  async function act(body: object, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    const r = await fetch("/api/admin", { method: "POST", body: JSON.stringify(body) }).catch(() => null);
    setMsg(r?.ok ? "সেভ হয়েছে।" : "সেভ হয়নি।");
    load();
  }
  async function video(signId: string) {
    const videoUrl = prompt("ভিডিওর https লিংক");
    if (!videoUrl) return;
    const r = await fetch("/api/signs", { method: "POST", body: JSON.stringify({ signId, videoUrl }) });
    setMsg(r.ok ? "সেভ হয়েছে।" : "সেভ হয়নি।"); load();
  }

  return (<div className="wrap">
    <header className="top"><h2>অ্যাডমিন প্যানেল</h2><a href="/dashboard">ড্যাশবোর্ডে ফিরুন</a></header>
    <p role="status">{msg}</p>
    {!data ? <div className="skeleton" /> : <>
      <dl className="stats"><div><dt>ইউজার</dt><dd>{data.users.length}</dd></div><div><dt>যোগ বা বদলানো ইশারা</dt><dd>{data.signs.length}</dd></div></dl>
      <h3>ফিচার চালু বা বন্ধ</h3>
      <div className="chips">{FEATURES.map(([k, label]) => <button key={k} aria-pressed={data.features[k]} onClick={() => act({ action: "feature", name: k, value: !data.features[k] })}>{label}: {data.features[k] ? "চালু" : "বন্ধ"}</button>)}</div>
      <h3>ইউজার</h3>
      <ul className="activity">{data.users.map((u: any) => <li key={u._id}>
        <span>{u.name}{u.admin ? " (অ্যাডমিন)" : ""}<br /><small className="soft">{u.email}</small></span>
        {u._id !== data.me && <span className="row">
          <button onClick={() => act({ action: "admin", id: u._id, value: !u.admin })}>{u.admin ? "অ্যাডমিন সরান" : "অ্যাডমিন করুন"}</button>
          <button onClick={() => act({ action: "deleteUser", id: u._id }, `${u.email} মুছে ফেলবেন?`)}>মুছুন</button>
        </span>}
      </li>)}</ul>
      <h3>ইশারা</h3>
      <ul className="activity">{data.signs.map((x: any) => <li key={x.signId}>
        <span>{x.bn || SIGNS.find((s) => s.id === x.signId)?.bn || x.signId}<br /><small className="soft">নমুনা {x.samples?.length ?? 0}টি</small></span>
        <span className="row">
          <button onClick={() => act({ action: "clearSamples", signId: x.signId }, "সব নমুনা মুছবেন?")}>নমুনা মুছুন</button>
          <button onClick={() => act({ action: "deleteSign", signId: x.signId }, "এই ইশারার যোগ করা সব তথ্য মুছবেন?")}>মুছুন</button>
        </span>
      </li>)}</ul>
      <Teach reload={load} />
      <h3>নতুন ইশারা বা ভিডিও</h3>
      <select aria-label="যে ইশারা থেকে শুরু করবেন" value={base.id} onChange={(e) => setBase(SIGNS.find((s) => s.id === e.target.value)!)}>{SIGNS.map((s) => <option key={s.id} value={s.id}>{s.bn}</option>)}</select>
      <button onClick={() => video(base.id)}>“{base.bn}”-এ ভিডিও লিংক দিন</button>
      <div style={{ maxWidth: "24rem", margin: "1rem 0" }}><Avatar frames={base.frames} /></div>
      <AddSign base={base} preview={setBase} reload={load} />
    </>}
  </div>);
}
