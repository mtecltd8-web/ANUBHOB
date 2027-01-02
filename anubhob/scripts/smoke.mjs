// End-to-end check against a running server with an empty database: node scripts/smoke.mjs
const base = process.env.BASE_URL ?? "http://localhost:3000";
let failed = 0;
const check = (name, ok) => { console.log(ok ? "PASS" : "FAIL", name); if (!ok) failed++; };
const call = (path, { cookie = "", body, method = body ? "POST" : "GET", headers = {} } = {}) =>
  fetch(base + path, { method, redirect: "manual", headers: { cookie, ...headers }, body: body && JSON.stringify(body) });
async function register(name) {
  const r = await call("/api/auth", { body: { mode: "register", name, email: `${name}@test.dev`, password: "password123", profile: "deaf" } });
  return { status: r.status, cookie: (r.headers.get("set-cookie") ?? "").split(";")[0] };
}

check("health", (await call("/api/health")).status === 200);
const a = await register("first"), b = await register("second");
check("register", a.status === 200 && b.status === 200);
check("dashboard", (await call("/dashboard", a)).status === 200);
check("signs need a session", (await call("/api/signs")).status >= 401);
check("first user is admin", (await call("/api/admin", a)).status === 200);
check("others are not", (await call("/api/admin", b)).status === 403);
check("save progress", (await call("/api/progress", { ...a, body: { week: 1 } })).status === 200);
check("read progress", (await (await call("/api/progress", a)).json()).weeks.includes(1));
check("reading history", (await call("/api/history", { ...a, body: { doc: "book.pdf:1", page: 2 } })).status === 200);
check("cross-site write blocked", (await call("/api/progress", { ...a, body: { week: 2 }, headers: { origin: "https://evil.example" } })).status === 403);
check("security headers", !!(await call("/")).headers.get("content-security-policy"));
const demo = await call("/api/auth", { body: { mode: "demo", profile: "deaf" } });
const d = { cookie: demo.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ") };
check("demo login", demo.status === 200 && (await call("/dashboard", d)).status === 200);
check("demo is not admin", (await call("/api/admin", d)).status === 403);
const jar = (r) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const g1 = await call("/api/auth", { body: { mode: "demo", profile: "deaf" } }), c1 = jar(g1);
await call("/api/progress", { cookie: c1, body: { week: 1 } });
const g2 = await call("/api/auth", { cookie: c1.split("; ").find((c) => c.startsWith("guest=")), body: { mode: "demo", profile: "deaf" } });
check("guest progress survives logout", (await (await call("/api/progress", { cookie: jar(g2) })).json()).weeks.includes(1));
const up = await call("/api/auth", { cookie: jar(g2), method: "PUT", body: { name: "Kept", email: "kept@test.dev", password: "password123" } });
check("guest can keep the account", up.status === 200 && (await (await call("/api/progress", { cookie: jar(up) })).json()).weeks.includes(1));
check("others cannot see it", !(await (await call("/api/progress", b)).json()).weeks.includes(1));
check("switch profile", (await call("/api/auth", { ...d, method: "PATCH", body: { profile: "blind" } })).status === 200);
let last = 0;
for (let i = 0; i < 12; i++) last = (await call("/api/auth", { body: { mode: "login", email: "second@test.dev", password: "wrong-password" } })).status;
check("password guessing is rate limited", last === 429);
process.exit(failed ? 1 : 0);
