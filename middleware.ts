import { NextResponse, type NextRequest } from "next/server";
import { allowedOrigin } from "./lib/security";

// another website must not be able to change data with a signed-in person's cookie
export function middleware(req: NextRequest) {
  if (allowedOrigin(req.method, req.headers.get("origin"), req.headers.get("host"))) return NextResponse.next();
  return NextResponse.json({ error: "cross-origin request blocked" }, { status: 403 });
}
export const config = { matcher: "/api/:path*" };
