import { NextResponse } from "next/server";
import { z } from "zod";
import { connect, getSession, isAdmin, Sign } from "../../../lib/server";

const n = z.number().min(-7).max(7);
const hand = z.tuple([n, n, n, z.string().regex(/^[0-2]{5}s?$/), n, n, n]);
const schema = z.object({
  signId: z.string().regex(/^[a-z0-9_-]{1,40}$/),
  bn: z.string().min(1).max(80).optional(),
  words: z.array(z.string().min(1).max(60)).max(20).optional(),
  frames: z.array(z.object({ r: hand, l: hand.nullish(), ms: z.number().min(100).max(2000).optional() })).min(1).max(30).optional(),
  sample: z.array(z.number().finite()).length(63).optional(),
  videoUrl: z.string().url().startsWith("https://").optional(),
});
const deny = (status: number) => NextResponse.json({ error: "request failed" }, { status });

export async function GET() {
  const s = await getSession();
  if (!s) return deny(401);
  await connect();
  return NextResponse.json({ signs: await Sign.find({}, "-_id signId videoUrl samples bn words frames").lean(), admin: await isAdmin(s) });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || !(await isAdmin(s))) return deny(403);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return deny(400);
  const { signId, sample, videoUrl, bn, words, frames } = p.data;
  await connect();
  await Sign.updateOne({ signId }, {
    $set: { signId, ...(videoUrl && { videoUrl }), ...(bn && { bn }), ...(words && { words }), ...(frames && { frames }) },
    ...(sample && { $push: { samples: { $each: [sample], $slice: -40 } } }),
  }, { upsert: true });
  return NextResponse.json({ ok: true });
}
