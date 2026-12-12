import { describe, expect, test } from "vitest";
import { clientIp, rateLimit } from "@/lib/limits/rate-limit";

describe("rateLimit", () => {
  test("allows 20 requests per minute, blocks the 21st", () => {
    const key = `ip-${Math.random()}`;
    const t0 = 1_000_000;
    for (let i = 0; i < 20; i++) expect(rateLimit(key, 20, 60_000, t0 + i).ok).toBe(true);
    const blocked = rateLimit(key, 20, 60_000, t0 + 20);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterMs).toBeGreaterThan(0);
  });

  test("window slides: allowed again after a minute", () => {
    const key = `ip-${Math.random()}`;
    const t0 = 2_000_000;
    for (let i = 0; i < 20; i++) rateLimit(key, 20, 60_000, t0);
    expect(rateLimit(key, 20, 60_000, t0 + 60_001).ok).toBe(true);
  });

  test("keys are independent", () => {
    const a = `a-${Math.random()}`;
    const b = `b-${Math.random()}`;
    for (let i = 0; i < 20; i++) rateLimit(a, 20, 60_000, 3_000_000);
    expect(rateLimit(a, 20, 60_000, 3_000_000).ok).toBe(false);
    expect(rateLimit(b, 20, 60_000, 3_000_000).ok).toBe(true);
  });

  test("blocked requests do not extend the window", () => {
    const key = `ip-${Math.random()}`;
    const t0 = 4_000_000;
    for (let i = 0; i < 25; i++) rateLimit(key, 20, 60_000, t0 + i * 1000);
    expect(rateLimit(key, 20, 60_000, t0 + 60_000 + 20_000).ok).toBe(true);
  });
});

describe("clientIp", () => {
  test("first x-forwarded-for entry, trimmed", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": " 1.2.3.4 , 10.0.0.1" } });
    expect(clientIp(req)).toBe("1.2.3.4");
  });
  test("falls back to x-real-ip", () => {
    expect(clientIp(new Request("http://x", { headers: { "x-real-ip": "5.6.7.8" } }))).toBe("5.6.7.8");
  });
  test("falls back to local", () => {
    expect(clientIp(new Request("http://x"))).toBe("local");
  });
});
