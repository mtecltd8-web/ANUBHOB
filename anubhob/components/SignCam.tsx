"use client";
import { useEffect, useRef, useState } from "react";
import { gesture, combine, GESTURES } from "../lib/recognize";

const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

// small always-on camera: draws the tracked hand and reports a gesture held steady
export default function SignCam({ onWord }: { onWord: (w: string, en: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), emit = useRef(onWord);
  const [msg, setMsg] = useState("ক্যামেরা চালু হচ্ছে…");
  emit.current = onWord;
  useEffect(() => {
    let alive = true, timer: any, stream: MediaStream, model: any, sent = "";
    const recent: string[] = [];
    (async () => {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
      model = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" }, runningMode: "VIDEO", numHands: 2 });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480 } });
      const v = video.current;
      if (!alive || !v) return stream.getTracks().forEach((t) => t.stop());
      v.srcObject = stream; await v.play();
      const loop = () => {
        if (!alive) return;
        const c = canvas.current!, g = c.getContext("2d")!;
        c.width = v.videoWidth; c.height = v.videoHeight;
        const found = v.videoWidth ? model.detectForVideo(v, performance.now()) : null;
        const hands = found?.landmarks ?? [];
        const key = hands.length ? combine(found.worldLandmarks.map(gesture)) : null;
        g.strokeStyle = key ? "#22c55e" : "#ffc21a"; g.fillStyle = "#fff"; g.lineWidth = c.width / 90;
        for (const hand of hands) {
          for (const chain of BONES) { g.beginPath(); chain.forEach((i) => g.lineTo(hand[i].x * c.width, hand[i].y * c.height)); g.stroke(); }
          for (const p of hand) { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, c.width / 90, 0, 7); g.fill(); }
        }
        // a sign counts when most of the last frames agree, so one bad frame does not break it
        recent.push(key ?? ""); if (recent.length > 8) recent.shift();
        const agreed = key && recent.filter((k) => k === key).length >= 6 ? key : "";
        if (agreed && agreed !== sent) { sent = agreed; emit.current(GESTURES[agreed][1], GESTURES[agreed][2]); }
        if (recent.filter((k) => !k).length >= 6) sent = "";
        setMsg(!hands.length ? "হাত দেখা যাচ্ছে না" : key ? `${GESTURES[key][0]} ${GESTURES[key][1]}${agreed ? " ✓" : "…"}` : "হাত দেখছি, ভঙ্গি অচেনা");
        timer = setTimeout(loop, 130);
      };
      loop();
    })().catch(() => setMsg("ক্যামেরা চালু হয়নি। অনুমতি দিন।"));
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); model?.close(); };
  }, []);
  return <div className="cam"><video ref={video} muted playsInline /><canvas ref={canvas} /><p role="status">{msg}</p></div>;
}
