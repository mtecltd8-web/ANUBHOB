const WHY: Record<string, string> = {
  "not-allowed": "মাইকের অনুমতি নেই। ব্রাউজারের সাইট সেটিংস থেকে Microphone চালু করুন।",
  "service-not-allowed": "এই ফোনে ভয়েস চেনা বন্ধ আছে। Chrome-এ খুলুন।",
  "audio-capture": "মাইক পাওয়া যাচ্ছে না।",
  network: "ভয়েস চিনতে ইন্টারনেট দরকার।",
  "language-not-supported": "এই ফোনে এই ভাষার ভয়েস চেনা নেই।",
};

export function hear(lang: string, onText: (t: string) => void, onDone: (t: string, error: string) => void) {
  const w = window as any, SR = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!SR) return onDone("", "এই ব্রাউজারে ভয়েস চলে না। Chrome-এ খুলুন, অথবা লিখুন।");
  speechSynthesis.cancel();
  const r = new SR();
  let text = "", error = "";
  r.lang = lang; r.interimResults = true;
  r.onresult = (e: any) => { text = Array.from(e.results as ArrayLike<any>).map((x) => x[0].transcript).join(" "); onText(text); };
  r.onerror = (e: any) => { error = WHY[e.error] ?? ""; };
  // some phones never mark a result final, so use whatever was heard when it ends
  r.onend = () => onDone(text, text ? "" : error || "কিছু শোনা যায়নি। বোতাম চেপে ফোনের কাছে জোরে বলুন।");
  try { r.start(); } catch { onDone("", "মাইক চালু করা যায়নি। আবার চাপুন।"); }
}

export function sayText(t: string, onNoVoice?: () => void) {
  const u = new SpeechSynthesisUtterance(t);
  u.lang = /[\u0980-\u09FF]/.test(t) ? "bn-BD" : "en-US";
  const voices = speechSynthesis.getVoices(), short = u.lang.slice(0, 2);
  const voice = voices.find((v) => v.lang.replace("_", "-").startsWith(short));
  if (voice) u.voice = voice;
  else if (voices.length) onNoVoice?.();
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}
