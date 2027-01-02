import { NextResponse } from "next/server";
import { connect } from "../../../lib/server";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await (await connect()).connection.db!.admin().ping();
    return NextResponse.json({ ok: true });
  } catch { return NextResponse.json({ ok: false }, { status: 503 }); }
}
