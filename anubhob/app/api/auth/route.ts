import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { clientIp } from "../../../lib/security";
import { connect, User, limited, setSession, getSession, getGuest, setGuest, clearGuest } from "../../../lib/server";

const schema = z.object({
  mode: z.enum(["login", "register"]),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(72),
  name: z.string().trim().max(60).optional(),
  profile: z.enum(["blind", "deaf"]).optional(),
});
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

const profiles = z.enum(["blind", "deaf"]);

// a guest keeps the same account, and so all progress, by adding an email and password
export async function PUT(req: Request) {
  const s = await getSession();
  const p = z.object({ name: z.string().trim().min(1).max(60), email: z.string().email().max(120), password: z.string().min(8).max(72) }).safeParse(await req.json().catch(() => null));
  if (!s || !p.success) return fail("সব ঘর ঠিকভাবে পূরণ করুন।");
  await connect();
  if (await limited(`upgrade:${s.id}`, 10)) return fail("পরে আসুন।", 429);
  const email = p.data.email.toLowerCase();
  if (await User.exists({ email })) return fail("এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।", 409);
  const r = await User.updateOne({ _id: s.id, email: /@demo\.invalid$/ }, { name: p.data.name, email, passwordHash: await bcrypt.hash(p.data.password, 10) });
  if (!r.modifiedCount) return fail("এই অ্যাকাউন্ট গেস্ট নয়।", 403);
  await clearGuest();
  await setSession({ id: s.id, name: p.data.name, profile: s.profile });
  return NextResponse.json({ ok: true });
}

export async function PATCH(req: Request) {
  const s = await getSession(), p = profiles.safeParse((await req.json().catch(() => null))?.profile);
  if (!s || !p.success) return fail("অনুরোধটি সঠিক নয়।", 401);
  await User.updateOne({ _id: s.id }, { profile: p.data });
  await setSession({ id: s.id, name: s.name, profile: p.data });
  return NextResponse.json({ ok: true });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  // one tap guest account for demos; it can never become the admin
  if (body?.mode === "demo") {
    const profile = profiles.safeParse(body.profile);
    if (!profile.success) return fail("অনুরোধটি সঠিক নয়।");
    await connect();
    if (await limited(`demo:${clientIp(req.headers.get("x-forwarded-for"))}`, 40)) return fail("পরে আসুন।", 429);
    const saved = await getGuest();
    let user = saved ? await User.findOne({ _id: saved, email: /@demo\.invalid$/ }) : null;
    if (user) { user.profile = profile.data; await user.save(); }
    else user = await User.create({ name: "গেস্ট", email: `demo-${crypto.randomUUID()}@demo.invalid`, profile: profile.data });
    await setGuest(String(user._id));
    await setSession({ id: String(user._id), name: user.name, profile: profile.data });
    return NextResponse.json({ ok: true });
  }
  const p = schema.safeParse(body);
  if (!p.success) return fail("সঠিক ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।");
  const { mode, email, password, name, profile } = p.data;
  try {
    await connect();
    const ip = clientIp(req.headers.get("x-forwarded-for"));
    const blocked = await Promise.all([limited(`auth:${email}`, 10), limited(`ip:${ip}`, 60)]);
    if (blocked.includes(true)) return fail("অনেকবার চেষ্টা হয়েছে। পরে আসুন।", 429);
    let user = await User.findOne({ email });
    if (mode === "register") {
      if (user) return fail("এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।", 409);
      if (!name || !profile) return fail("নাম ও প্রোফাইল দিন।");
      user = await User.create({ name, email, profile, passwordHash: await bcrypt.hash(password, 10) });
    } else if (!user || !user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
      return fail("ইমেইল বা পাসওয়ার্ড ভুল।", 401);
    } else if (bcrypt.getRounds(user.passwordHash) > 10) {
      // older accounts used a slower setting: upgrade once so later logins are quicker
      await User.updateOne({ _id: user._id }, { passwordHash: await bcrypt.hash(password, 10) });
    }
    // no admin yet: the first person to sign in becomes the admin
    if (!(await User.exists({ admin: true }))) await User.updateOne({ _id: user._id }, { admin: true });
    await setSession({ id: String(user._id), name: user.name, profile: user.profile });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return fail("সার্ভারে সমস্যা হয়েছে।", 500);
  }
}

export async function DELETE() {
  (await cookies()).delete("session");
  return NextResponse.json({ ok: true });
}
