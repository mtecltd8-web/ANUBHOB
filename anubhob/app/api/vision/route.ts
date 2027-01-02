import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, getFeatures, limited } from "../../../lib/server";

const fail = (status: number) => NextResponse.json({ error: "unavailable" }, { status });
const unit = z.number().min(0).max(1);
const answer = z.object({ type: z.enum(["document", "object"]), text: z.string(), box: z.tuple([unit, unit, unit, unit]) });
const PROMPT = `A blind person took this photo. Decide whether its main subject is a document (paper, page, sign, label) or an object or scene.
Reply with JSON only: {"type":"document"|"object","text":string,"box":[x,y,width,height]}.
box is the main subject as fractions of the image. For a document, text is exactly the writing on that document only, ignoring surroundings.
For an object, text is a short description in Bangla of that object only.`;

export async function POST(req: Request) {
  const s = await getSession(), key = process.env.ANTHROPIC_API_KEY;
  const p = z.object({ image: z.string().min(100).max(3_000_000).regex(/^[A-Za-z0-9+/=]+$/) }).safeParse(await req.json().catch(() => null));
  if (!s || !p.success) return fail(400);
  if (!key || !(await getFeatures()).ai || (await limited(`vision:${s.id}`, 40))) return fail(503);
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: "claude-haiku-5-5", max_tokens: 2000, messages: [{ role: "user", content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: p.data.image } }, { type: "text", text: PROMPT }] }] }),
    });
    if (!r.ok) return fail(502);
    const text: string = (await r.json()).content.map((c: any) => c.text ?? "").join("");
    return NextResponse.json(answer.parse(JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1))));
  } catch { return fail(502); }
}
