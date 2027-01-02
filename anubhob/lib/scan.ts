// Turns a camera frame into either a cleaned document scan or a short object description.
export type Scan = { type: "document" | "object"; text: string; image: string };
function crop(src: HTMLCanvasElement, [x, y, w, h]: number[], paper: boolean) {
  const c = document.createElement("canvas"), scale = Math.min(1, 900 / (w * src.width));
  c.width = w * src.width * scale; c.height = h * src.height * scale;
  const g = c.getContext("2d")!;
  if (paper) g.filter = "grayscale(1) contrast(1.6) brightness(1.1)";
  g.drawImage(src, x * src.width, y * src.height, w * src.width, h * src.height, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .75);
}
export async function scan(video: HTMLVideoElement): Promise<Scan> {
  const full = document.createElement("canvas"), k = Math.min(1, 1600 / video.videoWidth);
  full.width = video.videoWidth * k; full.height = video.videoHeight * k;
  full.getContext("2d")!.drawImage(video, 0, 0, full.width, full.height);
  const r = await fetch("/api/vision", { method: "POST", body: JSON.stringify({ image: full.toDataURL("image/jpeg", .8).split(",")[1] }) }).catch(() => null);
  if (r?.ok) {
    const d = await r.json();
    return { type: d.type, text: d.text, image: crop(full, d.box, d.type === "document") };
  }
  // without the AI service: read text on the device and crop to where the words are
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker(["ben", "eng"]);
  try {
    const data: any = (await worker.recognize(full)).data;
    const words = (data.words ?? []).filter((w: any) => w.confidence > 60);
    if (words.length < 4) return { type: "object", text: "কোনো ডকুমেন্ট পাওয়া যায়নি। বস্তুর বর্ণনার জন্য AI সার্ভিস চালু করা দরকার।", image: crop(full, [0, 0, 1, 1], false) };
    const x = Math.max(0, Math.min(...words.map((w: any) => w.bbox.x0)) - 20), y = Math.max(0, Math.min(...words.map((w: any) => w.bbox.y0)) - 20);
    const x2 = Math.min(full.width, Math.max(...words.map((w: any) => w.bbox.x1)) + 20), y2 = Math.min(full.height, Math.max(...words.map((w: any) => w.bbox.y1)) + 20);
    const text = (data.lines ?? []).filter((l: any) => l.confidence > 50).map((l: any) => l.text.trim()).join("\n") || data.text.trim();
    return { type: "document", text, image: crop(full, [x / full.width, y / full.height, (x2 - x) / full.width, (y2 - y) / full.height], true) };
  } finally { await worker.terminate(); }
}
