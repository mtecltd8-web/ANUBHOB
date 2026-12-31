// Quick gestures the app recognizes from one hand with no recorded samples.
export type P = { x: number; y: number; z: number };
export const GESTURES: Record<string, [string, string]> = {
  "11111": ["🖐", "হ্যালো"], "00000": ["✊", "হ্যাঁ"], "up": ["👍", "ভালো আছি"], "down": ["👎", "ভালো নেই"],
  "01100": ["✌️", "না"], "11001": ["🤟", "ভালোবাসি"], "01000": ["☝️", "আমি"], "01110": ["💧", "পানি"], "10001": ["🤙", "সাহায্য"],
};
const d = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export function gesture(h: P[]): string | null {
  const fingers = [8, 12, 16, 20].map((t) => (d(h[t], h[0]) > d(h[t - 2], h[0]) * 1.15 ? "1" : "0")).join("");
  const thumb = d(h[4], h[17]) > d(h[3], h[17]) * 1.1 && d(h[4], h[5]) > d(h[0], h[9]) * .55;
  let key = (thumb ? "1" : "0") + fingers;
  if (key === "10000") key = h[4].y < h[0].y ? "up" : "down";
  return GESTURES[key] ? key : null;
}
