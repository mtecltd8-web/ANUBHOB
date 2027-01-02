"use client";
import { useEffect, useState } from "react";
import { LayoutDashboard, MessagesSquare, GraduationCap, Camera, BookOpen, ScanText, Settings, Menu, X, PanelLeft, Shield, Bell, Search, Sun, Moon, Ear, Eye, ShieldAlert } from "lucide-react";
import Signs from "./Signs";
import Reader from "./Reader";
import Guard, { unlockSound } from "./Guard";
import { setOwner } from "../lib/library";
import Logout from "./Logout";

const DEAF = [["home", "ড্যাশবোর্ড", LayoutDashboard], ["talk", "কথোপকথন", MessagesSquare], ["learn", "শিখুন", GraduationCap], ["practice", "অনুশীলন", Camera], ["words", "অভিধান", BookOpen], ["guard", "পাহারা", ShieldAlert], ["settings", "সেটিংস", Settings]] as const;
const BLIND = [["home", "ড্যাশবোর্ড", LayoutDashboard], ["read", "পড়ুন", ScanText], ["guard", "পাহারা", ShieldAlert], ["settings", "সেটিংস", Settings]] as const;
type Data = { weeks: number[]; scores: { signId: string; score: number }[]; docs: { doc: string; page: number }[] };

export default function Shell({ name, id, blind, admin, features, guest }: { guest: boolean; name: string; id: string; blind: boolean; admin: boolean; features: Record<string, boolean> }) {
  const nav = (blind ? BLIND : DEAF).filter((n) => features[n[0]] !== false);
  const [view, setView] = useState<string>(blind ? "read" : "talk");
  const [small, setSmall] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [light, setLight] = useState(false);
  const [search, setSearch] = useState("");
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    try { setLight(localStorage.getItem("theme") === "light"); } catch {}
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    addEventListener("keydown", esc);
    return () => removeEventListener("keydown", esc);
  }, []);
  useEffect(() => { document.documentElement.dataset.theme = light ? "light" : "dark"; }, [light]);
  useEffect(() => {
    if (view !== "home") return;
    const get = async (u: string): Promise<any> => {
      const r = await fetch(u);
      if (r.status === 401) location.assign("/");
      if (!r.ok) throw new Error(u);
      return r.json();
    };
    setFailed(false);
    Promise.all([get("/api/progress"), get("/api/history")])
      .then(([p, h]) => setData({ weeks: p.weeks ?? [], scores: p.scores ?? [], docs: h.docs ?? [] }))
      .catch(() => setFailed(true));
  }, [view]);

  // sound must be unlocked by a touch; the voice command "পাহারা" opens the guard
  useEffect(() => {
        const open = () => setView("guard");
    addEventListener("pointerdown", unlockSound); addEventListener("open-guard", open);
    return () => { removeEventListener("pointerdown", unlockSound); removeEventListener("open-guard", open); };
  }, [blind]);

  const go = (v: string) => { setView(v); setDrawer(false); };
  const [offline, setOffline] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saveMsg, setSaveMsg] = useState("");
  const [reload, setReload] = useState(0);
  setOwner(id);
  useEffect(() => {
    const check = () => setOffline(!navigator.onLine);
    check(); addEventListener("online", check); addEventListener("offline", check);
    return () => { removeEventListener("online", check); removeEventListener("offline", check); };
  }, []);
  async function keep(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const r = await fetch("/api/auth", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) }).catch(() => null);
    if (r?.ok) location.reload();
    else setSaveMsg((await r?.json().catch(() => null))?.error ?? "সেভ হয়নি। আবার চেষ্টা করুন।");
  }
  const look = (v: string) => { try { localStorage.setItem("avatar", v); } catch {} dispatchEvent(new Event("avatar-look")); setSaveMsg("অ্যাভাটার বদলানো হয়েছে।"); };
  const theme = () => { setLight(!light); try { localStorage.setItem("theme", light ? "dark" : "light"); } catch {} };
  const title = nav.find((n) => n[0] === view)?.[1];
  const next = [1, 2, 3, 4, 5, 6].find((w) => !data?.weeks.includes(w));
  const stats: [string, string | number][] = blind
    ? [["সেভ করা PDF", data?.docs.length ?? 0], ["সর্বশেষ পৃষ্ঠা", data?.docs[0]?.page ?? "—"]]
    : [["কোর্স", `${data?.weeks.length ?? 0}/৬`], ["সাম্প্রতিক অনুশীলন", data?.scores.length ?? 0], ["সেরা সাম্প্রতিক স্কোর", data?.scores.length ? Math.max(...data.scores.map((s) => s.score)) : "—"]];

  return (<div className={`app${small ? " small" : ""}${drawer ? " open" : ""}${blind ? " voice" : ""}`}>
    <aside>
      <div className="row between"><span className="brand"><i /><b>অনুভব</b></span><button className="icon mobile" aria-label="মেনু বন্ধ" onClick={() => setDrawer(false)}><X size={20} /></button></div>
      <nav>{nav.map(([v, label, Icon]) => <button key={v} title={label} aria-label={label} aria-current={view === v ? "page" : undefined} onClick={() => go(v)}><Icon size={19} /><span>{label}</span></button>)}{admin && <a href="/admin" title="অ্যাডমিন" aria-label="অ্যাডমিন"><Shield size={19} /><span>অ্যাডমিন</span></a>}</nav>
      <button className="icon desktop" aria-label="সাইডবার ছোট বা বড় করুন" onClick={() => setSmall(!small)}><PanelLeft size={19} /></button>
    </aside>
    <div className="scrim" onClick={() => setDrawer(false)} />
    <div className="main">
      <header>
        <button className="icon mobile" aria-label="মেনু" onClick={() => setDrawer(true)}><Menu size={20} /></button>
        {!blind ? <label className="search"><Search size={17} /><input aria-label="ইশারা খুঁজুন" placeholder="ইশারা খুঁজুন" value={search} onChange={(e) => { setSearch(e.target.value); setView("words"); }} /></label> : <span className="search" />}
        {guest && <div className="modes" role="group" aria-label="মোড বদলান">{([["deaf", Ear, "বধির"], ["blind", Eye, "অন্ধ"]] as const).map(([m, Icon, label]) => <button key={m} aria-pressed={(m === "blind") === blind} aria-label={`${label} মোড`} onClick={async () => {
          if ((m === "blind") === blind) return;
          const r = await fetch("/api/auth", { method: "PATCH", body: JSON.stringify({ profile: m }) }).catch(() => null);
          if (r?.ok) location.reload();
        }}><Icon size={18} /><span> {label}</span></button>)}</div>}
        <details><summary className="icon" aria-label="নোটিফিকেশন"><Bell size={19} /></summary>
          <p className="pop">{blind ? "পড়া শুরু করতে “পড়ুন” খুলুন।" : next ? `পরের পাঠ: সপ্তাহ ${next}` : "কোর্স শেষ হয়েছে।"}</p></details>
        <button className="icon" aria-label="থিম বদলান" onClick={theme}>{light ? <Moon size={19} /> : <Sun size={19} />}</button>
        <button className="avatar" aria-label="প্রোফাইল" onClick={() => go("settings")}>{name.slice(0, 1)}</button>
      </header>
      {offline && <p className="offline" role="status">ইন্টারনেট নেই। সংযোগ না ফেরা পর্যন্ত নতুন অগ্রগতি সেভ হবে না।</p>}
      <main key={title}>
        <h2>{view === "home" ? `স্বাগতম, ${name}` : title}</h2>
        {view === "home" && failed && <p role="alert">আপনার তথ্য আনা যায়নি, তবে সেভ করা আছে। <button onClick={() => setReload(reload + 1)}>আবার চেষ্টা</button></p>}
        {view === "home" && !failed && (!data ? <div className="skeleton" /> : <>
          <div className="blocks">{nav.slice(1, -1).filter((n) => n[0] !== "words").map(([v, label, Icon]) => <button key={v} onClick={() => go(v)}><Icon size={17} /> {label}</button>)}</div>
          <dl className="stats">{stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <h3>সাম্প্রতিক কাজ</h3>
          <ul className="activity">{(blind ? data.docs.map((d) => [d.doc.replace(/:\d+$/, ""), `পৃষ্ঠা ${d.page}`]) : data.scores.map((s) => [s.signId.replace(/^(letter|num)-/, "").toUpperCase(), `স্কোর ${s.score}`])).map(([a, b], i) => <li key={i}><span>{a}</span><span className="soft">{b}</span></li>)}</ul>
          {!(blind ? data.docs : data.scores).length && <p className="soft">এখনো কিছু নেই। উপরের যেকোনো বোতাম দিয়ে শুরু করুন।</p>}
        </>)}
        {view === "settings" && <>
          {guest && <form className="card block" onSubmit={keep}><h3>আপনার অগ্রগতি স্থায়ীভাবে রাখুন</h3><p className="soft">গেস্ট অগ্রগতি শুধু এই ডিভাইস থেকে ফেরত আনা যায়। ইমেইল যোগ করলে যেকোনো ফোন থেকে পাবেন।</p>
            <input name="name" aria-label="নাম" placeholder="নাম" autoComplete="name" required /><input name="email" type="email" aria-label="ইমেইল" placeholder="ইমেইল" autoComplete="email" required /><input name="password" type="password" aria-label="পাসওয়ার্ড" placeholder="পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)" autoComplete="new-password" minLength={8} required /><button className="primary">অগ্রগতি সেভ করুন</button></form>}
          {!blind && <div className="card block"><h3>অ্যাভাটার</h3><div className="chips">{[["shirt", "নীল শার্ট"], ["blazer", "ছাই ব্লেজার"], ["woman", "নারী"]].map(([v, l]) => <button key={v} onClick={() => look(v)}>{l}</button>)}</div></div>}
          <p role="status">{saveMsg}</p>
          <div className="card"><p>নাম: {name}</p><p>প্রোফাইল: {blind ? "দৃষ্টি প্রতিবন্ধী" : "শ্রবণ প্রতিবন্ধী"}</p><p className="soft">অ্যাকাউন্ট ID: {id}</p><p><button onClick={async () => { const r = await fetch("/api/auth", { method: "PATCH", body: JSON.stringify({ profile: blind ? "deaf" : "blind" }) }); if (r.ok) location.reload(); }}>{blind ? "শ্রবণ প্রতিবন্ধী মোডে যান" : "দৃষ্টি প্রতিবন্ধী মোডে যান"}</button></p><div className="row"><button onClick={theme}>{light ? "ডার্ক থিম" : "লাইট থিম"}</button><Logout /></div></div></>}
      </main>
      <nav className="tabbar" aria-label="দ্রুত মেনু">{nav.slice(0, 4).map(([v, label, Icon]) => <button key={v} aria-current={view === v ? "page" : undefined} onClick={() => go(v)}><Icon size={21} /><span>{label}</span></button>)}<button onClick={() => setDrawer(true)}><Menu size={21} /><span>আরও</span></button></nav>
      {view === "guard" && <div className="content reader"><Guard /></div>}
      <div className="content" hidden={view === "home" || view === "settings" || view === "guard"}>
        {blind ? <div className="reader"><Reader /></div> : <Signs tab={view} search={search} camera={features.practice} />}
      </div>
    </div>
  </div>);
}
