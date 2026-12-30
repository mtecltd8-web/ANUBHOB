import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession, isAdmin, getFeatures, User, Sign, Config, History, Practice, Progress } from "../../../lib/server";

const deny = (status: number) => NextResponse.json({ error: "request failed" }, { status });
const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("admin"), id: z.string().regex(/^[a-f0-9]{24}$/), value: z.boolean() }),
  z.object({ action: z.literal("deleteUser"), id: z.string().regex(/^[a-f0-9]{24}$/) }),
  z.object({ action: z.literal("deleteSign"), signId: z.string().max(40) }),
  z.object({ action: z.literal("clearSamples"), signId: z.string().max(40) }),
  z.object({ action: z.literal("feature"), name: z.enum(["learn", "practice", "ai"]), value: z.boolean() }),
]);

export async function GET() {
  const s = await getSession();
  if (!s || !(await isAdmin(s))) return deny(403);
  const users = await User.find({}, "name email profile admin").sort({ createdAt: -1 }).limit(500).lean();
  const signs = await Sign.find({}, "-_id signId bn videoUrl samples frames").lean();
  return NextResponse.json({ me: s.id, users, signs, features: await getFeatures() });
}

export async function POST(req: Request) {
  const s = await getSession();
  if (!s || !(await isAdmin(s))) return deny(403);
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return deny(400);
  const d = p.data;
  if (d.action === "admin" || d.action === "deleteUser") {
    if (d.id === s.id) return deny(400); // so there is always one admin left
    if (d.action === "admin") await User.updateOne({ _id: d.id }, { admin: d.value });
    else await Promise.all([User.deleteOne({ _id: d.id }), History.deleteMany({ userId: d.id }), Practice.deleteMany({ userId: d.id }), Progress.deleteMany({ userId: d.id })]);
  } else if (d.action === "deleteSign") await Sign.deleteOne({ signId: d.signId });
  else if (d.action === "clearSamples") await Sign.updateOne({ signId: d.signId }, { samples: [] });
  else await Config.updateOne({ key: "features" }, { [`value.${d.name}`]: d.value }, { upsert: true });
  return NextResponse.json({ ok: true });
}
