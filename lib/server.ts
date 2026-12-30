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
}, { timestamps: true }));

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
  try { return (await jwtVerify(token, secret())).payload as unknown as Session; } catch { return null; }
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
}, { timestamps: true, collection: "practice" }));
export const Progress = mongoose.models.Progress || mongoose.model("Progress", new mongoose.Schema({
  userId: { type: String, unique: true }, weeks: [Number],
}));
export const isAdmin = (s: Session) => (process.env.ADMIN_USER_IDS ?? "").split(",").includes(s.id);
