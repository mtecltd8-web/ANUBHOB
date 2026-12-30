"use client";
import { useEffect, useRef, useState } from "react";
import type { Frame, Hand } from "../lib/signs";

export default function Avatar({ frames }: { frames?: Frame[] }) {
  const box = useRef<HTMLDivElement>(null);
  const cur = useRef<{ frames?: Frame[]; t: number }>({ t: 0 });
  const [err, setErr] = useState("");
  useEffect(() => { cur.current = { frames, t: performance.now() }; }, [frames]);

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
      camera.position.set(0, 1.4, 2.7); camera.lookAt(0, 1.35, 0);
      scene.add(new T.HemisphereLight(0xffffff, 0x556070, 2));
      const sun = new T.DirectionalLight(0xffffff, 1.5); sun.position.set(1, 2, 3); scene.add(sun);
      const mat = (c: number) => new T.MeshStandardMaterial({ color: c, roughness: .7 });
      const skin = mat(0xe0ac85), navy = mat(0x1f3470), white = mat(0xf2f2f2), dark = mat(0x17130f);
      const mesh = (g: any, m: any, x = 0, y = 0, z = 0, p: any = scene) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
      const ball = (r: number) => new T.SphereGeometry(r, 24, 16);
      // body and face
      mesh(new T.CylinderGeometry(.27, .22, .72, 32), navy, 0, 1.02, -.05).scale.z = .6;
      mesh(new T.BoxGeometry(.13, .66, .02), white, 0, 1.03, .11);
      mesh(new T.CylinderGeometry(.065, .075, .14), skin, 0, 1.44, -.04);
      mesh(ball(.16), skin, 0, 1.63, -.02).scale.set(.92, 1.12, .95);
      mesh(ball(.17), dark, 0, 1.72, -.06).scale.set(1, .75, 1);
      for (const x of [-.055, .055]) {
        mesh(ball(.018), dark, x, 1.65, .135);
        mesh(new T.BoxGeometry(.06, .012, .01), dark, x, 1.69, .138);
      }
      mesh(ball(.022), skin, 0, 1.6, .145);
      mesh(new T.BoxGeometry(.065, .014, .01), mat(0xa9574c), 0, 1.545, .132);

      const up = new T.Vector3(0, 1, 0);
      const limb = (r: number, m: any) => mesh(new T.CylinderGeometry(r * .85, r, 1, 16), m);
      const stretch = (o: any, a: any, b: any) => { const d = b.clone().sub(a); o.position.copy(a).addScaledVector(d, .5); o.scale.y = d.length(); o.quaternion.setFromUnitVectors(up, d.normalize()); };
      const makeArm = (s: number) => {
        const hand = new T.Group(); hand.rotation.order = "ZXY"; scene.add(hand);
        mesh(new T.BoxGeometry(.11, .11, .035), skin, 0, .055, 0, hand);
        const fingers = [0, 1, 2, 3, 4].map((i) => {
          let parent: any = hand;
          return [0, 1, 2].map((j) => {
            const joint = new T.Group(), len = (i === 0 ? .04 : [.042, .047, .044, .036][i - 1]) * (1 - j * .12);
            if (j) joint.position.y = parent.userData.len;
            else joint.position.set(i === 0 ? s * .055 : s * (.041 - (i - 1) * .027), i === 0 ? .025 : .11, 0);
            joint.userData.len = len;
            mesh(new T.CapsuleGeometry(.012, len, 4, 8), skin, 0, len / 2, 0, joint);
            parent.add(joint); parent = joint;
            return joint;
          });
        });
        return { s, hand, fingers, upper: limb(.07, navy), lower: limb(.045, skin), elbow: mesh(ball(.058), navy), shoulder: new T.Vector3(s * .27, 1.32, -.05), v: null as number[] | null };
      };
      const arms = [makeArm(-1), makeArm(1)];
      const rest = (s: number): Hand => [s * .34, .8, .1, "11111", 3.14, 0, 0];
      const vec = (h: Hand) => [h[0], h[1], h[2], ...[0, 1, 2, 3, 4].map((i) => Number(h[3][i])), h[4] ?? 0, h[5] ?? 0, h[6] ?? 0, h[3].includes("s") ? 1 : 0];

      const draw = (now: number) => {
        const { frames: fr, t } = cur.current;
        const f = fr?.length ? fr[Math.floor((now - t) / 600) % fr.length] : null;
        for (const a of arms) {
          const goal = vec((a.s < 0 ? f?.r : f?.l) ?? rest(a.s));
          const v = (a.v = a.v ? a.v.map((x, i) => x + (goal[i] - x) * .14) : goal);
          const wrist = new T.Vector3(v[0], v[1], v[2]);
          const elbow = a.shoulder.clone().lerp(wrist, .5).add(new T.Vector3(a.s * .16, -.14, -.02));
          stretch(a.upper, a.shoulder, elbow); stretch(a.lower, elbow, wrist); a.elbow.position.copy(elbow);
          a.hand.position.copy(wrist); a.hand.rotation.set(v[8], v[9], v[10]);
          a.fingers.forEach((joints, i) => joints.forEach((j, k) => {
            const c = v[3 + i];
            j.rotation.x = c * (i === 0 ? .25 : .8);
            if (k === 0) j.rotation.z = i === 0 ? -a.s * (.9 - c * .7) : -a.s * (2.5 - i) * .13 * v[11];
          }));
        }
        renderer.render(scene, camera);
      };
      const resize = () => { const w = el.clientWidth; renderer.setSize(w, Math.min(w, 420)); camera.aspect = w / Math.min(w, 420); camera.updateProjectionMatrix(); };
      const ro = new ResizeObserver(resize); ro.observe(el); resize();
      renderer.setAnimationLoop(draw);
      stop = () => { ro.disconnect(); renderer.setAnimationLoop(null); renderer.dispose(); renderer.domElement.remove(); };
    })().catch(() => setErr("এই ডিভাইসে 3D দেখানো যাচ্ছে না।"));
    return () => { dead = true; stop(); };
  }, []);

  return <div className="stage" aria-label="3D সাইন অ্যাভাটার"><div ref={box} /><p role="status">{err}</p></div>;
}
