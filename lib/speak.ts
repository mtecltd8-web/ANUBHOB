// Speech that is always audible: Bangla device voice, else server Bangla audio, else English.
let player: HTMLAudioElement | null = null;
let run = 0;
let pending = 0; // time until which we are still fetching or starting audio
export function unlockSpeech() { speechSynthesis.speak(new SpeechSynthesisUtterance(" ")); }
export function hushSpeech() { run++; pending = 0; speechSynthesis.cancel(); player?.pause(); }
// true while the app is talking, so the microphone does not listen to itself
export const speaking = () => Date.now() < pending || speechSynthesis.speaking || !!(player && !player.paused && !player.ended);

export function talk(bn: string, en = "", rate = .95, onEnd?: () => void) {
  const wasBusy = speechSynthesis.speaking || speechSynthesis.pending;
  hushSpeech();
  const id = run, done = () => { if (id === run) onEnd?.(); };
  pending = Date.now() + 700;
  const bangla = /[\u0980-\u09FF]/.test(bn), voices = speechSynthesis.getVoices();
  const voice = voices.find((v) => v.lang.startsWith(bangla ? "bn" : "en"));
  const out = (text: string, lang: string) => {
    const parts = text.match(/[^।.?!\n]+[।.?!\n]*/g) ?? [text];
    parts.forEach((part, i) => {
      const u = new SpeechSynthesisUtterance(part);
      u.lang = lang; u.rate = rate;
      if (voice && voice.lang === lang) u.voice = voice;
      if (i === parts.length - 1) u.onend = done;
      speechSynthesis.speak(u);
    });
  };
  // some phones drop speech that is queued in the same moment as a cancel
  const start = () => {
    if (id !== run) return;
    if (voice || !voices.length) return out(bn, voice?.lang ?? (bangla ? "bn-BD" : "en-US"));
    pending = Date.now() + 5000;
    fetch("/api/tts", { method: "POST", body: JSON.stringify({ text: bn.slice(0, 500) }) })
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => { if (id !== run) return; player = new Audio(`data:audio/mp3;base64,${d.audio}`); player.onended = done; return player.play(); })
      .catch(() => { pending = Date.now() + 700; out(en || bn, en ? "en-US" : "bn-BD"); });
  };
  if (wasBusy) setTimeout(start, 120); else start();
}
