// Drives a humanoid GLB with Mixamo-style bone names (Mixamo, Avaturn) from the same sign poses.
export function makeRig(T: any, root: any) {
  const bones: Record<string, any> = {};
  root.traverse((o: any) => { if (o.isBone) bones[o.name.replace(/^mixamorig\d*:?/, "")] = o; });
  const need = ["Left", "Right"].flatMap((p) => ["Arm", "ForeArm", "Hand", "HandThumb1", "HandIndex1", "HandMiddle1", "HandPinky1"].map((n) => p + n));
  if (need.some((n) => !bones[n])) return null;
  const rest = new Map<any, any>(Object.values(bones).map((b: any) => [b, b.quaternion.clone()]));
  const pos = (b: any) => b.getWorldPosition(new T.Vector3());
  const toward = (a: any, b: any) => pos(b).sub(pos(a)).normalize();
  const turn = (b: any, delta: any) => {
    const world = delta.multiply(b.getWorldQuaternion(new T.Quaternion()));
    b.quaternion.copy(b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(world));
    b.updateWorldMatrix(false, true);
  };
  const aim = (b: any, child: any, dir: any) => turn(b, new T.Quaternion().setFromUnitVectors(toward(b, child), dir.clone().normalize()));
  const basis = (dir: any, side: any) => {
    const y = dir.clone().normalize(), x = side.clone().addScaledVector(y, -side.dot(y)).normalize();
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, new T.Vector3().crossVectors(x, y)));
  };

  // fit the model so its shoulders sit where the signs expect them (height 1.3, width 0.44)
  root.updateWorldMatrix(true, true);
  root.scale.multiplyScalar(.44 / pos(bones.LeftArm).distanceTo(pos(bones.RightArm)));
  root.updateWorldMatrix(true, true);
  const mid = pos(bones.LeftArm).add(pos(bones.RightArm)).multiplyScalar(.5);
  root.position.add(new T.Vector3(-mid.x, 1.3 - mid.y, -.05 - mid.z));
  root.updateWorldMatrix(true, true);

  // v = [x, y, z, five curls, pitch, yaw, roll, spread]; s = -1 is the signer's right
  return function pose(s: number, v: number[]) {
    const p = s < 0 ? "Right" : "Left", b = (n: string) => bones[p + n];
    const arm = b("Arm"), fore = b("ForeArm"), hand = b("Hand");
    for (const [bone, q] of rest) if (bone.name.includes(p)) bone.quaternion.copy(q);
    arm.updateWorldMatrix(true, true);
    const sh = pos(arm), a = sh.distanceTo(pos(fore)), c = pos(fore).distanceTo(pos(hand));
    const to = new T.Vector3(v[0], v[1], v[2]).sub(sh), d = Math.min(Math.max(to.length(), Math.abs(a - c) + .001), a + c - .001);
    to.normalize();
    const pole = new T.Vector3(s * .6, -1, -.2); pole.addScaledVector(to, -pole.dot(to)).normalize();
    const along = (a * a - c * c + d * d) / (2 * d);
    const elbow = sh.clone().addScaledVector(to, along).addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)));
    aim(arm, fore, elbow.clone().sub(sh));
    aim(fore, hand, sh.clone().addScaledVector(to, d).sub(elbow));

    const R = new T.Quaternion().setFromEuler(new T.Euler(v[8], v[9], v[10], "ZXY"));
    const want = basis(new T.Vector3(0, 1, 0).applyQuaternion(R), new T.Vector3(-s, 0, 0).applyQuaternion(R));
    const now = basis(toward(hand, b("HandMiddle1")), pos(b("HandIndex1")).sub(pos(b("HandPinky1"))));
    turn(hand, want.multiply(now.invert()));

    ["Thumb", "Index", "Middle", "Ring", "Pinky"].forEach((name, i) => {
      const curl = v[3 + i], q = new T.Quaternion();
      for (let k = 0; k < 3; k++) {
        const z = k ? 0 : i === 0 ? s * (.9 - curl * .7) : s * (2.5 - i) * .13 * v[11];
        q.multiply(new T.Quaternion().setFromEuler(new T.Euler(curl * (i === 0 ? .25 : .8), 0, z)));
        const joint = b(`Hand${name}${k + 1}`), next = b(`Hand${name}${k + 2}`);
        if (joint && next) aim(joint, next, new T.Vector3(0, 1, 0).applyQuaternion(q).applyQuaternion(R));
      }
    });
  };
}
