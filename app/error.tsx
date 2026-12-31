"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (<div className="wrap" role="alert"><h2>কিছু একটা সমস্যা হয়েছে</h2><p>আবার চেষ্টা করুন।</p><button className="primary" onClick={reset}>আবার চেষ্টা করুন</button></div>);
}
