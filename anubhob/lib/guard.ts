// Decides from body poses whether violence is likely, and when it has stopped. Speeds are
// measured relative to each person's own body, so a camera moving with the wearer does not count.
export type Point = { x: number; y: number; visibility?: number };
export type Kind = "strike" | "fight" | "push" | "fall" | "attack" | "rush" | "shove";
export type Alert = { kind: Kind; side: "left" | "front" | "right" };
export const LEVELS = [
  { name: "কম", speed: 6, need: .45, jolt: 22 },
  { name: "মাঝারি", speed: 4.5, need: .3, jolt: 18 },
  { name: "বেশি", speed: 3.2, need: .18, jolt: 14 },
];
export const CALM_AFTER = 3500; // ms without violence before the alarm stops
type XY = [number, number];
type Person = { x: number; y: number; size: number; lean: number; limbs: (XY | null)[]; points: XY[]; box: number[]; speed: number; fast: XY[]; grow: number };
export type Result = { state: "calm" | "watch" | "danger"; score: number; started?: Alert; ended?: "calm" | "lost"; alert?: Alert; boxes: number[][] };

const far = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export function makeGuard() {
  let last: Person[] = [], lastTime = 0, score = 0, frames = 0, danger: Alert | null = null, lastBad = 0, lastSeen = 0;
  return function step(poses: Point[][], aspect: number, time: number, jolt: number, level: number): Result {
    const L = LEVELS[level], gap = (time - lastTime) / 1000, fresh = gap > 0 && gap < .5, dt = fresh ? gap : 0;
    lastTime = time;
    const seen = (p: Point) => (p.visibility ?? 1) > .6;
    const shaking = jolt > 9; // a jerking camera blurs the picture and makes points jump

    // positions are in units of frame height
    const people: Person[] = poses.filter((p) => seen(p[11]) && seen(p[12])).map((p) => {
      const at = (i: number): XY => [p[i].x * aspect, p[i].y];
      const x = (at(11)[0] + at(12)[0]) / 2, y = (at(11)[1] + at(12)[1]) / 2;
      const hips = seen(p[23]) && seen(p[24]) ? [(at(23)[0] + at(24)[0]) / 2, (at(23)[1] + at(24)[1]) / 2] : null;
      const size = Math.max(far(at(11), at(12)) * 1.4, hips ? far([x, y], hips as XY) : 0, .03);
      const lean = hips ? Math.abs(Math.atan2(hips[0] - x, hips[1] - y)) * 57.3 : 0;
      const limbs = [15, 16, 27, 28].map((i) => (seen(p[i]) ? at(i) : null));
      const xs = p.filter(seen).map((q) => q.x), ys = p.filter(seen).map((q) => q.y);
      const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      const before = fresh ? last.filter((o) => far([o.x, o.y], [x, y]) < size * 1.5).sort((a, b) => far([a.x, a.y], [x, y]) - far([b.x, b.y], [x, y]))[0] : undefined;
      let speed = 0;
      const fast: XY[] = [];
      if (before && !shaking) limbs.forEach((q, i) => {
        const o = before.limbs[i];
        if (!q || !o) return;
        const v = Math.hypot((q[0] - x) / size - (o[0] - before.x) / before.size, (q[1] - y) / size - (o[1] - before.y) / before.size) / dt;
        if (v >= 25) return; // a tracking jump
        speed = Math.max(speed, v);
        if (v > L.speed * .6) fast.push(q); // enough if it also lands on someone
      });
      const points: XY[] = [[x, y], at(0), hips ? [(x + hips[0]) / 2, (y + hips[1]) / 2] : [x, y + size / 2]];
      return { x, y, size, lean, limbs, points, box, speed, fast, grow: before ? (size - before.size) / before.size / dt : 0 };
    });

    const side = (x: number): Alert["side"] => (x < aspect * .38 ? "left" : x > aspect * .62 ? "right" : "front");
    let weight = 0, alert: Alert | null = null;
    const vote = (w: number, kind: Kind, x: number) => { if (w > weight) { weight = w; alert = { kind, side: side(x) }; } };
    people.forEach((a, i) => {
      for (const b of people.slice(i + 1)) {
        const size = Math.max(a.size, b.size), apart = far([a.x, a.y], [b.x, b.y]);
        if (apart > size * 1.9 || Math.min(a.size, b.size) / size < .55) continue;
        const mid = (a.x + b.x) / 2;
        // a fast hand or foot that reaches the other person's head or body
        const hits = (p: Person, q: Person) => p.fast.some((h) => q.points.some((t) => far(h, t) < q.size * .55));
        if (hits(a, b) || hits(b, a)) vote(1.6, "strike", mid);
        else if (Math.max(a.speed, b.speed) > L.speed) vote(a.speed > L.speed && b.speed > L.speed ? 1.2 : .8, "fight", mid);
        // hands on the other person while the two are suddenly driven apart or together
        const touching = (p: Person, q: Person) => p.limbs.slice(0, 2).some((h) => h && far(h, q.points[0]) < q.size * .5);
        const old = last.length > 1 ? [a, b].map((p) => last.find((o) => far([o.x, o.y], [p.x, p.y]) < p.size)) : [];
        if (dt && !shaking && old[0] && old[1] && (touching(a, b) || touching(b, a)) && Math.abs(apart - far([old[0].x, old[0].y], [old[1].x, old[1].y])) / size / dt > L.speed * .4) vote(1.2, "push", mid);
      }
      const before = last.find((o) => far([o.x, o.y], [a.x, a.y]) < a.size * 1.5);
      if (before && before.lean < 35 && a.lean > 60 && people.length > 1 && score > 0) vote(2, "fall", a.x);
      if (a.size > .28 && a.speed > L.speed * 1.15) vote(1, "attack", a.x);
      if (a.size > .3 && a.grow > 1.5 && !shaking) vote(.9, "rush", a.x);
    });
    last = people;
    if (people.length) lastSeen = time;

    // evidence builds up over real time, so slow and fast phones behave alike
    const step_ = Math.min(dt, .25);
    if (weight) { score = Math.min(1, score + weight * step_); frames++; lastBad = time; }
    else { score = Math.max(0, score - step_ * .6); if (!score) frames = 0; }

    let started: Alert | undefined, ended: Result["ended"];
    const shoved = jolt > L.jolt && (people.length > 0 || jolt > L.jolt * 1.5);
    if (!danger && (shoved || (score >= L.need && frames >= 2 && alert))) {
      danger = shoved ? { kind: "shove", side: people[0] ? side(people[0].x) : "front" } : alert;
      started = danger!; lastBad = time;
    } else if (danger && alert) danger = alert;
    if (danger && time - lastBad > CALM_AFTER) { ended = time - lastSeen > 1500 ? "lost" : "calm"; danger = null; score = 0; frames = 0; }

    return { state: danger ? "danger" : score > 0 ? "watch" : "calm", score: danger ? 1 : score / L.need, started, ended, alert: danger ?? undefined, boxes: people.map((p) => p.box) };
  };
}
