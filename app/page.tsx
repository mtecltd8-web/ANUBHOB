"use client";
import { useState } from "react";

export default function Home() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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

  return (<>
    <h1>অনুভব</h1>
    <p>প্রতিটি ইশারায় কথা, প্রতিটি সম্পর্কে অনুভব।</p>
    <form onSubmit={submit}>
      {mode === "register" && <>
        <label>নাম<input name="name" required /></label>
        <label>আপনার প্রোফাইল<select name="profile">
          <option value="blind">দৃষ্টি প্রতিবন্ধী</option>
          <option value="deaf">শ্রবণ প্রতিবন্ধী</option>
        </select></label>
      </>}
      <label>ইমেইল<input name="email" type="email" required /></label>
      <label>পাসওয়ার্ড<input name="password" type="password" minLength={8} required /></label>
      <p role="alert">{error}</p>
      <button disabled={busy}>{busy ? "অপেক্ষা করুন…" : mode === "login" ? "লগইন করুন" : "অ্যাকাউন্ট খুলুন"}</button>
    </form>
    <button onClick={() => setMode(mode === "login" ? "register" : "login")}>
      {mode === "login" ? "নতুন অ্যাকাউন্ট" : "আগের অ্যাকাউন্টে লগইন"}
    </button>
  </>);
}
