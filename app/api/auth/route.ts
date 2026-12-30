import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { connect, User, Usage, setSession } from "../../../lib/server";

const schema = z.object({
  mode: z.enum(["login", "register"]),
  email: z.string().email().toLowerCase(),
  password: z.string().min(8).max(72),
  name: z.string().trim().max(60).optional(),
  profile: z.enum(["blind", "deaf"]).optional(),
});
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export async function POST(req: Request) {
  const p = schema.safeParse(await req.json().catch(() => null));
  if (!p.success) return fail("সঠিক ইমেইল ও কমপক্ষে ৮ অক্ষরের পাসওয়ার্ড দিন।");
  const { mode, email, password, name, profile } = p.data;
  try {
    await connect();
    const tries = await Usage.findOneAndUpdate({ key: `auth:${email}:${Math.floor(Date.now() / 3600000)}` }, { $inc: { count: 1 } }, { upsert: true, new: true });
    if (tries.count > 10) return fail("অনেকবার চেষ্টা হয়েছে। পরে আসুন।", 429);
    let user = await User.findOne({ email });
    if (mode === "register") {
      if (user) return fail("এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।", 409);
      if (!name || !profile) return fail("নাম ও প্রোফাইল দিন।");
      user = await User.create({ name, email, profile, passwordHash: await bcrypt.hash(password, 12) });
    } else if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return fail("ইমেইল বা পাসওয়ার্ড ভুল।", 401);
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
