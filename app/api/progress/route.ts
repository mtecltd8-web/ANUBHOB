import { NextResponse } from "next/server";
import { z } from "zod";
import { connect, getSession, Practice, Progress } from "../../../lib/server";

const schema = z.union([
  z.object({ week: z.number().int().min(1).max(6) }),
  z.object({ signId: z.string().max(20), score: z.number().int().min(0).max(100) }),
]);
const deny = (status: number) => NextResponse.json({ error: "request failed" }, { status });

export async function GET() {
  const s = await getSession();
  if (!s) return deny(401);
  await connect();
  const row = await Progress.findOne({ userId: s.id });
  return NextResponse.json({ weeks: row?.weeks ?? [] });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return deny(401);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return deny(400);
  await connect();
  if ("week" in p.data) await Progress.updateOne({ userId: s.id }, { $addToSet: { weeks: p.data.week } }, { upsert: true });
  else await Practice.create({ userId: s.id, ...p.data });
  return NextResponse.json({ ok: true });
}
