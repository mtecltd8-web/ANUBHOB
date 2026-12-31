import { describe, expect, it } from "vitest";
import { makeGuard, Point } from "../lib/guard";

function body(cx: number, size = .2, reach = 0): Point[] {
  const p = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const set = (i: number, x: number, y: number) => (p[i] = { x, y, visibility: 1 });
  set(0, cx, .4 - size * .5); set(11, cx - size * .35, .4); set(12, cx + size * .35, .4); set(23, cx - size * .2, .4 + size); set(24, cx + size * .2, .4 + size);
  set(15, cx - size * .5, .4 + size * .7); set(16, cx + size * (.4 + reach), .4 + size * (.7 - reach * .5));
  return p;
}
const punch = (t: number) => (Math.floor(t / 2) % 2 ? .6 : 0);
function run(make: (t: number) => Point[][], frames = 30) {
  const step = makeGuard(), log: string[] = [];
  for (let t = 0; t < frames; t++) { const r = step(make(t), 1, 1000 + t * 100, 2, 1); if (r.started) log.push("alarm"); if (r.ended) log.push(r.ended); }
  return log;
}

describe("guard", () => {
  it("stays quiet while people talk", () => expect(run((t) => [body(.4, .2, .1 * Math.sin(t / 5)), body(.62)])).toEqual([]));
  it("alarms on punching", () => expect(run((t) => [body(.4, .2, punch(t)), body(.62)])).toEqual(["alarm"]));
  it("stops after the fight stops", () => expect(run((t) => [body(.4, .2, t < 30 ? punch(t) : 0), body(.62)], 120)).toEqual(["alarm", "calm"]));
  it("says lost, not calm, when the camera turns away", () => expect(run((t) => (t < 30 ? [body(.4, .2, punch(t)), body(.62)] : []), 120)).toEqual(["alarm", "lost"]));
});
