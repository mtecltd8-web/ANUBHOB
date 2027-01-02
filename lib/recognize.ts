// Quick gestures the app recognizes from one or two hands with no recorded samples.
export type P = { x: number; y: number; z: number };
export const GESTURES: Record<string, [string, string, string]> = {
  "11111": ["🖐", "হ্যালো", "Hello"], "00000": ["✊", "হ্যাঁ", "Yes"], up: ["👍", "ভালো আছি", "I am fine"], down: ["👎", "ভালো নেই", "I am not fine"],
  "01100": ["✌️", "না", "No"], "11001": ["🤟", "ভালোবাসি", "I love you"], "01000": ["☝️", "আমি", "Me"], "01110": ["💧", "পানি", "Water"], "10001": ["🤙", "সাহায্য", "Help"],
  "11111+11111": ["🖐🖐", "আপনি কেমন আছেন", "How are you"], "up+up": ["👍👍", "খুব ভালো", "Very good"], "00000+00000": ["✊✊", "কাজ", "Work"],
  "01000+01000": ["☝️☝️", "ব্যথা", "Pain"], "01100+01100": ["✌️✌️", "ধন্যবাদ", "Thank you"],
};
const sub = (a: P, b: P) => [a.x - b.x, a.y - b.y, a.z - b.z];
const len = (a: number[]) => Math.hypot(a[0], a[1], a[2]);
const straight = (h: P[], mcp: number) => {
  const a = sub(h[mcp + 1], h[mcp]), b = sub(h[mcp + 3], h[mcp + 1]);
  return (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (len(a) * len(b) || 1) > .55; // bent less than about 57°
};
export function gesture(h: P[]): string | null {
  if (h.length < 21) return null;
  const fingers = [5, 9, 13, 17].map((m) => (straight(h, m) ? "1" : "0")).join("");
  const thumb = len(sub(h[4], h[17])) > len(sub(h[3], h[17])) * 1.1 && len(sub(h[4], h[5])) > len(sub(h[9], h[0])) * .55;
  let key = (thumb ? "1" : "0") + fingers;
  if (key === "10000") key = h[4].y < h[0].y ? "up" : "down";
  return GESTURES[key] ? key : null;
}
// two hands count as one sign only when that pair is known
export function combine(keys: (string | null)[]): string | null {
  const [a, b] = keys;
  if (a && b && GESTURES[`${a}+${b}`]) return `${a}+${b}`;
  return keys.length === 1 ? a ?? null : null;
}
