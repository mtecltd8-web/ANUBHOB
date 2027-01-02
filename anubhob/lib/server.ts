import mongoose from "mongoose";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export type Session = { id: string; name: string; profile: "blind" | "deaf" };

const g = globalThis as unknown as { db?: Promise<typeof mongoose> };
export function connect() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing");
  g.db ??= mongoose.connect(uri).catch((e) => { g.db = undefined; throw e; });
  return g.db;
}

export const User = mongoose.models.User || mongoose.model("User", new mongoose.Schema({
  name: String,
  email: { type: String, unique: true, required: true },
  passwordHash: String,
  profile: { type: String, enum: ["blind", "deaf"], required: true },
  admin: Boolean,
}, { timestamps: true }));

// counts attempts per key per hour; stored in the database so it also holds on serverless
export async function limited(key: string, max: number) {
  await connect();
  const row = await Usage.findOneAndUpdate({ key: `${key}:${Math.floor(Date.now() / 3600000)}` }, { $inc: { count: 1 } }, { upsert: true, returnDocument: "after" });
  return row.count > max;
}

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error("JWT_SECRET must be 32+ characters");
  return new TextEncoder().encode(s);
}

export async function setSession(s: Session) {
  const token = await new SignJWT(s).setProtectedHeader({ alg: "HS256" }).setExpirationTime("7d").sign(secret());
  (await cookies()).set("session", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 604800 });
}

export async function getSession(): Promise<Session | null> {
  const token = (await cookies()).get("session")?.value;
  if (!token) return null;
  try {
    const s = (await jwtVerify(token, secret())).payload as unknown as Session;
    await connect();
    return (await User.exists({ _id: s.id })) ? s : null; // deleted accounts lose access at once
  } catch { return null; }
}

export const History = mongoose.models.History || mongoose.model("History", new mongoose.Schema({
  userId: { type: String, required: true },
  doc: { type: String, required: true },
  page: { type: Number, default: 1 },
}, { timestamps: true, collection: "reading_history" }).index({ userId: 1, doc: 1 }, { unique: true }));

export const Usage = mongoose.models.Usage || mongoose.model("Usage", new mongoose.Schema({
  key: { type: String, unique: true },
  count: Number,
  createdAt: { type: Date, default: Date.now, expires: 7200 },
}));

export const Sign = mongoose.models.Sign || mongoose.model("Sign", new mongoose.Schema({
  signId: { type: String, unique: true }, videoUrl: String, samples: [[Number]], bn: String, words: [String], frames: [mongoose.Schema.Types.Mixed],
}));
export const Practice = mongoose.models.Practice || mongoose.model("Practice", new mongoose.Schema({
  userId: String, signId: String, score: Number,
}, { timestamps: true, collection: "practice" }).index({ userId: 1, createdAt: -1 }));
export const Progress = mongoose.models.Progress || mongoose.model("Progress", new mongoose.Schema({
  userId: { type: String, unique: true }, weeks: [Number],
}));
export async function isAdmin(s: Session) {
  if ((process.env.ADMIN_USER_IDS ?? "").split(",").includes(s.id)) return true;
  await connect();
  return !!(await User.exists({ _id: s.id, admin: true }));
}
export const Config = mongoose.models.Config || mongoose.model("Config", new mongoose.Schema({ key: { type: String, unique: true }, value: mongoose.Schema.Types.Mixed }));
export async function getFeatures() {
  await connect();
  const row = await Config.findOne({ key: "features" }).lean<{ value?: Record<string, boolean> }>();
  return { learn: true, practice: true, ai: true, ...row?.value };
}

// remembers which guest account belongs to this device, so a guest's progress survives logout
export async function setGuest(id: string) {
  const token = await new SignJWT({ guest: id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("180d").sign(secret());
  (await cookies()).set("guest", token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 180 * 86400 });
}
export async function getGuest() {
  const token = (await cookies()).get("guest")?.value;
  if (!token) return null;
  try { return (await jwtVerify(token, secret())).payload.guest as string; } catch { return null; }
}
export const clearGuest = async () => (await cookies()).delete("guest");
