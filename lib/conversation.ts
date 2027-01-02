// Keeps the microphone open for the hearing person until stopped, pausing while the app speaks.
import { speaking } from "./speak";

export function keepListening(onPartial: (t: string) => void, onSentence: (t: string) => void, onProblem: (m: string) => void) {
  const w = window as any, SR = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!SR) { onProblem("এই ব্রাউজারে মাইকের কথা চেনা যায় না। Chrome-এ খুলুন বা লিখুন।"); return () => {}; }
  let on = true, rec: any = null, timer: any;
  const next = () => {
    if (!on) return;
    if (speaking()) { timer = setTimeout(next, 300); return; }
    rec = new SR();
    rec.lang = "bn-BD"; rec.interimResults = true;
    let text = "";
    rec.onresult = (e: any) => { text = Array.from(e.results as ArrayLike<any>).map((x) => x[0].transcript).join(" "); onPartial(text); };
    rec.onerror = (e: any) => { if (["not-allowed", "service-not-allowed", "audio-capture"].includes(e.error)) { on = false; onProblem("মাইকের অনুমতি দিন, তারপর আবার শুরু করুন।"); } };
    rec.onend = () => { if (on && text && !speaking()) onSentence(text); timer = setTimeout(next, 250); };
    try { rec.start(); } catch { timer = setTimeout(next, 800); }
  };
  // stop listening as soon as the app starts to talk
  const guard = setInterval(() => { if (speaking()) rec?.abort(); }, 150);
  next();
  return () => { on = false; clearTimeout(timer); clearInterval(guard); rec?.abort(); };
}
