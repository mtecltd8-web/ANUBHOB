import { describe, expect, it } from "vitest";
import { gesture, P } from "../lib/recognize";
import { SIGNS, translate } from "../lib/signs";

// a hand with chosen fingers stretched: wrist at the bottom, fingers upward
function hand(open: number[]): P[] {
  const p: P[] = Array.from({ length: 21 }, () => ({ x: .5, y: .9, z: 0 }));
  [5, 9, 13, 17].forEach((base, i) => { const x = .4 + i * .07; [.6, .5, open[i] ? .4 : .62, open[i] ? .3 : .7].forEach((y, k) => (p[base + k] = { x, y, z: 0 })); });
  [[.4, .8], [.36, .74], [.34, .68], [.42, .62]].forEach(([x, y], k) => (p[1 + k] = { x, y, z: 0 }));
  return p;
}
describe("gestures", () => {
  it("reads two fingers and a fist from straightness", () => { expect(gesture(hand([1, 1, 0, 0]))).toBe("01100"); expect(gesture(hand([0, 0, 0, 0]))).toBe("00000"); });
  it("signs Banglish as words", () => expect(translate("tumar nam ki", SIGNS).ids).toEqual(["ask-name"]));
});
