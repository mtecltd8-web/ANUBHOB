"use client";
import { useEffect, useRef, useState } from "react";
import type { Frame, Hand } from "../lib/signs";
import { makeRig } from "../lib/rig";

export const FRAME_MS = 600;

export default function Avatar({ frames, ask, beat, loop: repeat }: { frames?: Frame[]; ask?: boolean; beat?: unknown; loop?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const cur = useRef<{ frames?: Frame[]; ask?: boolean; t: number }>({ t: 0 });
  const [err, setErr] = useState("");
  const [look, setLook] = useState("shirt");
  useEffect(() => {
    const load = () => { try { setLook(localStorage.getItem("avatar") ?? "shirt"); } catch {} };
    load(); addEventListener("avatar-look", load);
    return () => removeEventListener("avatar-look", load);
  }, []);
  // beat restarts the movement when the same sign is played again
  useEffect(() => { cur.current = { frames, ask, t: performance.now() }; }, [frames, ask, beat]);

  useEffect(() => {
    let dead = false, stop = () => {};
    (async () => {
      const T = await import("three");
      const el = box.current;
      if (dead || !el) return;
      const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      el.appendChild(renderer.domElement);
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .1, 20);
      camera.position.set(0, 1.4, 2.55); camera.lookAt(0, 1.34, 0);
      scene.add(new T.HemisphereLight(0xffffff, 0x8a8f9c, 1.9));
      const sun = new T.DirectionalLight(0xfff4e8, 1.4); sun.position.set(1, 2, 3); scene.add(sun);

      const mat = (c: number, rough = .7) => new T.MeshStandardMaterial({ color: c, roughness: rough, side: T.DoubleSide });
      // three looks: colours of jacket, its edge, inner shirt and hair
      const woman = look === "woman";
      const [coat, edge, inner, locks] = woman ? [0x1c1d22, 0x131418, 0xf4f3f0, 0x8a6238] : look === "blazer" ? [0x8b9097, 0x767b83, 0x1d2540, 0x3a2c22] : [0x1c2a5e, 0x17224d, 0xf4f3f0, 0x17120f];
      const skin = mat(0xdfa57d, .6), navy = mat(coat, .85), navyDark = mat(edge, .85), white = mat(inner),
        hair = mat(locks, .55), lip = mat(0xa8584c), eyeWhite = mat(0xfbfaf8, .35), iris = mat(0x2b1a10, .25), button = mat(0xe8e6e0, .4), black = mat(0x141418, .5), steel = mat(0xb9bdc4, .3);
      const mesh = (g: any, m: any, x = 0, y = 0, z = 0, p: any = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
      const ball = (r: number) => new T.SphereGeometry(r, 28, 20);
      const blob = (r: number, m: any, x: number, y: number, z: number, sx: number, sy: number, sz: number, p: any = scene) => { const o = mesh(ball(r), m, x, y, z, p); o.scale.set(sx, sy, sz); return o; };

      // torso: a turned profile, flattened front to back
      const profile = [[.205, .62], [.19, .8], [.215, 1.02], [.25, 1.18], [.268, 1.28], [.245, 1.34], [.17, 1.39], [.07, 1.425]].map(([r, y]) => new T.Vector2(r, y));
      const FLAT = .58, Z = -.05;
      const torso = mesh(new T.LatheGeometry(profile, 48), navy, 0, 0, Z); torso.scale.z = FLAT;
      const front = (y: number) => {
        const i = Math.max(1, profile.findIndex((v) => v.y >= y));
        const a = profile[i - 1], b = profile[i];
        return (a.x + (b.x - a.x) * ((y - a.y) / (b.y - a.y))) * FLAT + Z;
      };
      // a strip that follows the chest, used for the t-shirt and the shirt edges
      const strip = (left: (y: number) => number, right: (y: number) => number, lift: number, m: any, top: number, bottom = .72) => {
        const pos: number[] = [], idx: number[] = [], rows = 20, cols = 6;
        for (let i = 0; i <= rows; i++) {
          const y = bottom + (top - bottom) * (i / rows);
          for (let j = 0; j <= cols; j++) {
            const x = left(y) + (right(y) - left(y)) * (j / cols);
            const half = front(y) - Z, r = half / FLAT;
            pos.push(x, y, Z + half * Math.sqrt(Math.max(0, 1 - (x / r) ** 2)) + lift);
          }
        }
        for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, c = a + cols + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
        const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        return mesh(g, m);
      };
      const open = (y: number) => .048 + Math.max(0, y - 1.1) * .12;
      strip((y) => -open(y), open, .006, white, 1.385);
      for (const s of [-1, 1]) {
        strip((y) => s * open(y), (y) => s * (open(y) + .022), .011, navyDark, 1.37);
        const c = new T.Shape(); c.moveTo(0, 0); c.lineTo(s * .075, -.015); c.lineTo(s * .085, -.085); c.lineTo(s * .03, -.07); c.closePath();
        const collar = mesh(new T.ExtrudeGeometry(c, { depth: .008, bevelEnabled: true, bevelSize: .004, bevelThickness: .004 }), navy, s * .062, 1.425, .075);
        collar.rotation.x = -.25;
      }
      for (const y of [1.25, 1.14, 1.03, .92, .83]) blob(.009, button, -(open(y) + .011), y, front(y) + .017, 1, 1, .45);
      // chest pocket
      strip(() => .095, () => .185, .008, navyDark, 1.17, 1.06);
      strip(() => -.195, () => .195, .016, black, .775, .73);
      mesh(new T.BoxGeometry(.055, .04, .012), steel, 0, .752, front(.752) + .022);

      // neck and head
      mesh(new T.CylinderGeometry(.062, .072, .16, 28), skin, 0, 1.445, -.045);
      const head = new T.Group(); head.position.set(0, 1.615, -.02); scene.add(head);
      blob(.14, skin, 0, .012, 0, .93, 1.05, .95, head);
      blob(.098, skin, 0, -.062, .026, 1, .9, .95, head); // jaw and chin
      const eyes: { o: any; y: number }[] = [];
      for (const s of [-1, 1]) {
        blob(.03, skin, s * .132, 0, -.01, .55, 1.1, .8, head);
        eyes.push({ o: blob(.022, eyeWhite, s * .05, .022, .12, 1.25, .8, .55, head), y: .8 });
        eyes.push({ o: blob(.0115, iris, s * .05, .022, .132, 1, 1, .5, head), y: 1 });
        blob(.0035, eyeWhite, s * .05 + .004, .027, .1385, 1, 1, .5, head);
      }
      const brows = [-1, 1].map((s) => { const b = mesh(new T.CapsuleGeometry(.0075, .045, 4, 8), hair, s * .052, .058, .133, head); b.rotation.z = Math.PI / 2 - s * .08; return b; });
      blob(.017, skin, 0, -.018, .137, .85, 1.25, 1, head);
      const smile = mesh(new T.TorusGeometry(.03, .0055, 8, 20, Math.PI * .7), lip, 0, -.036, .121, head); smile.rotation.z = Math.PI * 1.15;
      // hair: a cap plus a swept fringe
      const cap = mesh(new T.SphereGeometry(.15, 36, 20, 0, Math.PI * 2, 0, Math.PI * .5), hair, 0, .035, -.012, head); cap.scale.set(.98, 1.04, 1.02); cap.rotation.x = -.32;
      blob(.13, hair, 0, .01, -.045, 1.03, 1, .85, head);
      for (const [x, y, z, sx, sy, sz, r] of [
        [-.085, .135, .055, 1.2, .7, 1, .5], [-.03, .165, .07, 1.5, .75, 1, .25], [.04, .17, .06, 1.4, .8, 1, -.15], [.095, .135, .045, 1, .9, 1, -.6],
        [-.11, .095, .02, .75, 1.1, 1, .2], [.115, .09, .015, .75, 1.1, 1, -.2], [0, .18, -.01, 1.9, .7, 1.6, 0],
      ]) blob(.05, hair, x, y, z, sx, sy, sz, head).rotation.z = r;

      if (woman) { blob(.075, hair, 0, .07, -.15, 1, 1, .9, head); blob(.09, hair, 0, .165, .02, 1.5, .45, 1.4, head); }

      // arms and hands
      const up = new T.Vector3(0, 1, 0);
      const limb = (r0: number, r1: number, m: any) => mesh(new T.CylinderGeometry(r1, r0, 1, 20), m);
      const stretch = (o: any, a: any, b: any) => { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, .5); o.scale.y = d.length(); o.quaternion.setFromUnitVectors(up, d.normalize()); };
      const makeArm = (s: number) => {
        const hand = new T.Group(); hand.rotation.order = "ZXY"; scene.add(hand);
        blob(.062, skin, 0, .058, 0, .95, 1.05, .36, hand);
        blob(.03, skin, -s * .032, .035, .006, 1, 1.35, .6, hand); // base of the thumb
        const fingers = [0, 1, 2, 3, 4].map((i) => {
          let parent: any = hand;
          return [0, 1, 2].map((j) => {
            const joint = new T.Group(), len = (i === 0 ? .04 : [.042, .047, .044, .036][i - 1]) * (1 - j * .12);
            if (j) joint.position.y = parent.userData.len;
            // thumbs point to the body's midline when the palm faces forward
            else joint.position.set(i === 0 ? -s * .048 : -s * (.04 - (i - 1) * .027), i === 0 ? .03 : .105, 0);
            joint.userData.len = len;
            mesh(new T.CapsuleGeometry(i === 0 ? .016 - j * .0015 : .0128 - j * .001, len, 4, 10), skin, 0, len / 2, 0, joint);
            parent.add(joint); parent = joint;
            return joint;
          });
        });
        blob(.092, navy, s * .2, 1.285, -.05, 1, .95, .75); // shoulder
        return {
          s, hand, fingers, upper: limb(.072, .062, navy), elbow: mesh(ball(.062), navy), sleeve: limb(.062, .055, navy), cuff: limb(.06, .06, navyDark), lower: limb(.045, .03, skin),
          shoulder: new T.Vector3(s * .22, 1.3, -.05), v: null as number[] | null,
        };
      };
      const arms = [makeArm(-1), makeArm(1)];
      // relaxed, hands together at the waist
      const rest = (s: number): Hand => [s * .04, 1.0, .2, "01111", 1.9, 0, s * 1.25];
      const vec = (h: Hand) => [h[0], h[1], h[2], ...[0, 1, 2, 3, 4].map((i) => Number(h[3][i])), h[4] ?? 0, h[5] ?? 0, h[6] ?? 0, h[3].includes("s") ? 1 : 0];
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      let brow = 0;

      // if public/avatar.glb exists, that character replaces the built-in one
      let rig: ((s: number, v: number[]) => void) | null = null;
      fetch("/avatar.glb", { method: "HEAD" }).then(async (r) => {
        if (!r.ok || dead) return;
        const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js");
        const gltf = await new GLTFLoader().loadAsync("/avatar.glb");
        const made = dead ? null : makeRig(T, gltf.scene);
        if (!made) return;
        scene.children.forEach((o: any) => { if (!o.isLight) o.visible = false; });
        gltf.scene.traverse((o: any) => { o.frustumCulled = false; });
        scene.add(gltf.scene); rig = made;
      }).catch(() => {});

      const draw = (now: number) => {
        const { frames: fr, ask, t } = cur.current;
        const f = fr?.length && (repeat || now - t < Math.max(2400, fr.length * (fr[0].ms ?? FRAME_MS))) ? fr[Math.floor((now - t) / (fr[0].ms ?? FRAME_MS)) % fr.length] : null;
        for (const a of arms) {
          const goal = vec((a.s < 0 ? f?.r : f?.l) ?? rest(a.s));
          const v = (a.v = a.v ? a.v.map((x, i) => x + (goal[i] - x) * .14) : goal);
          const wrist = new T.Vector3(v[0], v[1], v[2]);
          const elbow = a.shoulder.clone().lerp(wrist, .5).add(new T.Vector3(a.s * .15, -.15, -.02));
          const mid = elbow.clone().lerp(wrist, .28);
          stretch(a.upper, a.shoulder, elbow); stretch(a.sleeve, elbow, mid); stretch(a.lower, mid, wrist); a.elbow.position.copy(elbow);
          stretch(a.cuff, elbow.clone().lerp(wrist, .24), elbow.clone().lerp(wrist, .34));
          rig?.(a.s, v);
          a.hand.position.copy(wrist); a.hand.rotation.set(v[8], v[9], v[10]);
          a.fingers.forEach((joints, i) => joints.forEach((j, k) => {
            const c = v[3 + i];
            j.rotation.x = c * (i === 0 ? .25 : .8);
            if (k === 0) j.rotation.z = i === 0 ? a.s * (.9 - c * .7) : a.s * (2.5 - i) * .13 * v[11];
          }));
        }
        const blink = !calm && now % 4200 < 130 ? .15 : 1;
        eyes.forEach((e) => { e.o.scale.y = e.y * blink; });
        brow += ((ask ? .018 : 0) - brow) * .12;
        brows.forEach((b) => { b.position.y = .058 + brow; });
        if (!calm) head.rotation.z = Math.sin(now / 1700) * .012;
        renderer.render(scene, camera);
      };
      const resize = () => {
        const w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        renderer.setSize(w, h); camera.aspect = w / h;
        camera.position.z = 2.55 * Math.max(1, .95 / camera.aspect); camera.updateProjectionMatrix();
      };
      const ro = new ResizeObserver(resize); ro.observe(el); resize();
      renderer.setAnimationLoop(draw);
      stop = () => {
        ro.disconnect(); renderer.setAnimationLoop(null);
        scene.traverse((o: any) => o.geometry?.dispose());
        renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
      };
    })().catch(() => setErr("এই ডিভাইসে 3D দেখানো যাচ্ছে না।"));
    return () => { dead = true; stop(); };
  }, [look]);

  return <div className="stage" role="img" aria-label="ইশারা দেখানোর 3D চরিত্র"><div ref={box} className="stage-view" />{err && <p role="status">{err}</p>}</div>;
}
