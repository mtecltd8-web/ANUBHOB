// Pure request checks, kept apart from the framework so they can be unit tested.
export function allowedOrigin(method: string, origin: string | null, host: string | null) {
  if (["GET", "HEAD", "OPTIONS"].includes(method) || !origin) return true;
  try { return new URL(origin).host === host; } catch { return false; }
}
export const clientIp = (forwarded: string | null) => forwarded?.split(",")[0].trim() || "unknown";
