"use client";
import { useEffect, useState } from "react";
import { Ear, Eye } from "lucide-react";
import Avatar from "../components/Avatar";
import { SIGNS } from "../lib/signs";

const SHOW = ["hello", "welcome", "thanks", "ily"].map((id) => SIGNS.find((s) => s.id === id)!);

export default function Home() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [i, setI] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % SHOW.length), 2800);
    return () => clearInterval(t);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const body = { mode, ...Object.fromEntries(new FormData(e.currentTarget)) };
    try {
      const r = await fetch("/api/auth", { method: "POST", body: JSON.stringify(body) });
      if (r.ok) { location.assign("/dashboard"); return; }
      setError((await r.json()).error);
    } catch { setError("সংযোগ পাওয়া যাচ্ছে না। আবার চেষ্টা করুন।"); }
    setBusy(false);
  }

  // wake the server and database while the person is still reading this page
  useEffect(() => { fetch("/api/health").catch(() => {}); }, []);

  async function demo(profile: string) {
    setBusy(true);
    const r = await fetch("/api/auth", { method: "POST", body: JSON.stringify({ mode: "demo", profile }) }).catch(() => null);
    if (r?.ok) return location.assign("/dashboard");
    setError("ডেমো চালু হয়নি। আবার চেষ্টা করুন।"); setBusy(false);
  }

  return (<div className="page"><div className="wrap">
    <header className="top"><span className="brand"><i />অনুভব</span></header>
    <main className="hero">
      <div>
        <h1>প্রতিটি ইশারায় কথা,<br />প্রতিটি সম্পর্কে অনুভব।</h1>
        <p className="lead">যিনি দেখতে পান না, তাঁকে পড়ে শোনায়। যিনি শুনতে পান না, তাঁকে ইশারায় দেখায়।</p>
        <Avatar frames={SHOW[i].frames} />
        <div className="caption" aria-hidden="true"><b key={i}>{SHOW[i].bn}</b></div>
      </div>
      <div>
      <section className="guest" aria-label="গেস্ট লগইন">
      <div className="arrow" aria-hidden="true">⬇</div>
      <h2>Guest Login (Deaf / Blind)</h2>
      <p>অ্যাকাউন্ট ছাড়াই এক চাপে ঢুকুন। অগ্রগতি এই ডিভাইসে মনে থাকবে।</p>
      <div className="guest-modes">
        <button disabled={busy} onClick={() => demo("deaf")}><Ear size={30} />Deaf<small>বধির · দেখে</small></button>
        <button disabled={busy} onClick={() => demo("blind")}><Eye size={30} />Blind<small>অন্ধ · শুনে</small></button>
      </div>
      <p role="alert" className="error">{error}</p>
    </section>
      <section className="card" aria-label={mode === "login" ? "লগইন" : "নতুন অ্যাকাউন্ট"}>
        <h2>{mode === "login" ? "আপনার অ্যাকাউন্টে ঢুকুন" : "নতুন অ্যাকাউন্ট খুলুন"}</h2>
        <form onSubmit={submit}>
          {mode === "register" && <>
            <label>নাম<input name="name" autoComplete="name" required /></label>
            <fieldset className="choices">
              <legend>আপনার জন্য কোনটি?</legend>
              <label><input type="radio" name="profile" value="blind" required />শুনে ব্যবহার করব<small>দৃষ্টি প্রতিবন্ধী</small></label>
              <label><input type="radio" name="profile" value="deaf" required />দেখে ব্যবহার করব<small>শ্রবণ প্রতিবন্ধী</small></label>
            </fieldset>
          </>}
          <label>ইমেইল<input name="email" type="email" autoComplete="email" required /></label>
          <label>পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)<input name="password" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={8} required /></label>
          <p role="alert" className="error">{error}</p>
          <button className="primary wide" disabled={busy}>{busy ? "অপেক্ষা করুন…" : mode === "login" ? "লগইন করুন" : "অ্যাকাউন্ট খুলুন"}</button>
        </form>
        <button className="plain wide" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "নতুন অ্যাকাউন্ট খুলতে চাই" : "আমার অ্যাকাউন্ট আছে"}
        </button>
      </section>
      </div>
    </main>
  </div></div>);
}
