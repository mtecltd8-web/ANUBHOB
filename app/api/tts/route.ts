import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, limited } from "../../../lib/server";

// Bangla speech for devices without a Bangla voice (Google Cloud Text-to-Speech)
export async function POST(req: Request) {
  const s = await getSession(), key = process.env.GOOGLE_TTS_API_KEY;
  const p = z.object({ text: z.string().min(1).max(500) }).safeParse(await req.json().catch(() => null));
  if (!s || !p.success) return NextResponse.json({ error: "request failed" }, { status: 400 });
  if (!key || (await limited(`tts:${s.id}`, 120))) return NextResponse.json({ error: "unavailable" }, { status: 503 });
  const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST", headers: { "x-goog-api-key": key, "content-type": "application/json" },
    body: JSON.stringify({ input: { text: p.data.text }, voice: { languageCode: "bn-IN" }, audioConfig: { audioEncoding: "MP3" } }),
  });
  if (!r.ok) return NextResponse.json({ error: "unavailable" }, { status: 502 });
  return NextResponse.json({ audio: (await r.json()).audioContent });
}
