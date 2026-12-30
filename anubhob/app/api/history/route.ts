import { NextResponse } from "next/server";
import { z } from "zod";
import { connect, getSession, History } from "../../../lib/server";

const schema = z.object({ doc: z.string().min(1).max(200), page: z.number().int().min(1).max(10000) });
const deny = (status: number) => NextResponse.json({ error: "request failed" }, { status });

export async function GET(req: Request) {
  const s = await getSession();
  if (!s) return deny(401);
  const doc = new URL(req.url).searchParams.get("doc") ?? "";
  await connect();
  if (!doc) return NextResponse.json({ docs: await History.find({ userId: s.id }, "-_id doc page").sort({ updatedAt: -1 }).limit(8).lean() });
  const row = await History.findOne({ userId: s.id, doc });
  return NextResponse.json({ page: row?.page ?? 1 });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s) return deny(401);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return deny(400);
  await connect();
  await History.updateOne({ userId: s.id, doc: p.data.doc }, { page: p.data.page }, { upsert: true });
  return NextResponse.json({ ok: true });
}
