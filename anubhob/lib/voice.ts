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
  if (voice) { u.voice = voice; u.lang = voice.lang; }
  else if (voices.length && short === "bn") {
    // no Bangla voice on this device: ask the server for audio, if a key is configured
    fetch("/api/tts", { method: "POST", body: JSON.stringify({ text: t.slice(0, 500) }) })
      .then((r) => (r.ok ? r.json() : Promise.reject())).then((d) => new Audio(`data:audio/mp3;base64,${d.audio}`).play()).catch(() => onNoVoice?.());
    return;
  }
  speechSynthesis.cancel(); speechSynthesis.speak(u);
}

// four reading styles built on the device's voices; the second style takes another voice if there is one
export const STYLES = [
  { name: "স্বাভাবিক", rate: .95, pitch: 1 },
  { name: "ধীরে ও স্পষ্ট", rate: .7, pitch: 1 },
  { name: "ভারী কণ্ঠ", rate: .9, pitch: .7 },
  { name: "চিকন কণ্ঠ", rate: .95, pitch: 1.35 },
];
export function styled(text: string, style: number) {
  const u = new SpeechSynthesisUtterance(text);
  u.lang = /[\u0980-\u09FF]/.test(text) ? "bn-BD" : "en-US";
  const voices = speechSynthesis.getVoices().filter((v) => v.lang.startsWith(u.lang.slice(0, 2)));
  if (voices.length) u.voice = voices[style % voices.length];
  u.rate = STYLES[style].rate; u.pitch = STYLES[style].pitch;
  return u;
}

const NUMBERS = [
  "এক|প্রথম|one|first", "দুই|দু|দ্বিতীয়|two|second", "তিন|তৃতীয়|three|third", "চার|চতুর্থ|four|fourth", "পাঁচ|পঞ্চম|five|fifth",
  "ছয়|ষষ্ঠ|six", "সাত|সপ্তম|seven", "আট|অষ্টম|eight", "নয়|নবম|nine", "দশ|দশম|ten", "এগারো|eleven", "বারো|twelve", "তেরো|thirteen",
  "চৌদ্দ|fourteen", "পনেরো|fifteen", "ষোল|sixteen", "সতেরো|seventeen", "আঠারো|eighteen", "উনিশ|nineteen", "বিশ|twenty",
].map((n) => n.normalize("NFC").split("|"));

export function findNumber(text: string): number | null {
  const t = text.normalize("NFC").replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)));
  const digits = t.match(/\d+/);
  if (digits) return Number(digits[0]);
  for (const word of t.toLowerCase().split(/\s+/)) {
    const i = NUMBERS.findIndex((names) => names.includes(word));
    if (i >= 0) return i + 1;
  }
  return null;
}
