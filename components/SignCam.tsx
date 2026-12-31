"use client";
import { useEffect, useRef, useState } from "react";
import { gesture, GESTURES } from "../lib/recognize";

const BONES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];

// small always-on camera: draws the tracked hand and reports a gesture held steady
export default function SignCam({ onWord }: { onWord: (w: string) => void }) {
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null), emit = useRef(onWord);
  const [msg, setMsg] = useState("ক্যামেরা চালু হচ্ছে…");
  emit.current = onWord;
  useEffect(() => {
    let alive = true, timer: any, stream: MediaStream, model: any, held = "", count = 0;
    (async () => {
      const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
      const files = await FilesetResolver.forVisionTasks("https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm");
      model = await HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task" }, runningMode: "VIDEO", numHands: 1 });
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 480 } });
      const v = video.current;
      if (!alive || !v) return stream.getTracks().forEach((t) => t.stop());
      v.srcObject = stream; await v.play();
      const loop = () => {
        if (!alive) return;
        const c = canvas.current!, g = c.getContext("2d")!;
        c.width = v.videoWidth; c.height = v.videoHeight;
        const hand = v.videoWidth ? model.detectForVideo(v, performance.now()).landmarks[0] : null;
        const key = hand ? gesture(hand) : null;
        if (hand) {
          g.strokeStyle = key ? "#22c55e" : "#ffc21a"; g.fillStyle = "#fff"; g.lineWidth = c.width / 90;
          for (const chain of BONES) { g.beginPath(); chain.forEach((i) => g.lineTo(hand[i].x * c.width, hand[i].y * c.height)); g.stroke(); }
          for (const p of hand) { g.beginPath(); g.arc(p.x * c.width, p.y * c.height, c.width / 90, 0, 7); g.fill(); }
        }
        count = key && key === held ? count + 1 : 0; held = key ?? "";
        if (count === 6) emit.current(GESTURES[held][1]); // about one second, once per hold
        setMsg(!hand ? "হাত দেখা যাচ্ছে না" : key ? `${GESTURES[key][0]} ${GESTURES[key][1]}${count >= 6 ? " ✓" : "…"}` : "হাত দেখছি, ভঙ্গি অচেনা");
        timer = setTimeout(loop, 130);
      };
      loop();
    })().catch(() => setMsg("ক্যামেরা চালু হয়নি। অনুমতি দিন।"));
    return () => { alive = false; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); model?.close(); };
  }, []);
  return <div className="cam"><video ref={video} muted playsInline /><canvas ref={canvas} /><p role="status">{msg}</p></div>;
}
