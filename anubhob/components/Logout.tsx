"use client";
export default function Logout() {
  return <button onClick={async () => { await fetch("/api/auth", { method: "DELETE" }); location.assign("/"); }}>লগআউট</button>;
}
