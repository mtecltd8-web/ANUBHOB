import { describe, expect, it } from "vitest";
import { SIGNS, translate } from "../lib/signs";
import { findNumber } from "../lib/voice";
import { allowedOrigin, clientIp } from "../lib/security";

describe("signs", () => {
  it("has unique ids and at least one frame each", () => {
    expect(new Set(SIGNS.map((s) => s.id)).size).toBe(SIGNS.length);
    expect(SIGNS.every((s) => s.frames.length > 0)).toBe(true);
  });
  it("translates a Bangla question and reports unknown words", () => {
    expect(translate("কেমন আছেন", SIGNS).ids.length).toBeGreaterThan(0);
    expect(translate("ঝঝঝ", SIGNS).missed).toContain("ঝঝঝ");
  });
});
describe("voice commands", () => {
  it.each([["২ নম্বর পেজ থেকে পড়ো", 2], ["দুই নম্বর পেজ", 2], ["page 15", 15], ["একটু পড়ো", null]])("%s", (t, n) => expect(findNumber(t)).toBe(n));
});
describe("request security", () => {
  it("blocks writes from another site only", () => {
    expect(allowedOrigin("POST", "https://evil.example", "app.example")).toBe(false);
    expect(allowedOrigin("POST", "https://app.example", "app.example")).toBe(true);
    expect(allowedOrigin("GET", "https://evil.example", "app.example")).toBe(true);
    expect(allowedOrigin("DELETE", "null", "app.example")).toBe(false);
  });
  it("reads the first forwarded address", () => expect(clientIp("1.2.3.4, 5.6.7.8")).toBe("1.2.3.4"));
});
