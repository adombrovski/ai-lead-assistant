import { describe, expect, test } from "vitest";
import { widgetCorsHeaders } from "@/lib/embed/cors";

const rules = widgetCorsHeaders();
const sources = rules.map((r) => r.source);
const header = (source: string, key: string) =>
  rules.find((r) => r.source === source)?.headers.find((h) => h.key === key)
    ?.value;

describe("CORS for the embedded widget", () => {
  test("opens exactly the widget's files and the five endpoints it calls", () => {
    expect(sources.sort()).toEqual(
      [
        "/api/chat",
        "/api/delete",
        "/api/request",
        "/api/voice/confirm",
        "/api/voice/start",
        "/widget/:path*",
      ].sort(),
    );
  });

  test("never opens the Vapi webhook or the dashboard's leads API", () => {
    expect(sources).not.toContain("/api/vapi");
    expect(sources).not.toContain("/api/leads");
    expect(sources.some((s) => s.startsWith("/api/:"))).toBe(false);
  });

  test("API rules allow JSON POST preflights, no cookies", () => {
    expect(header("/api/chat", "Access-Control-Allow-Origin")).toBe("*");
    expect(header("/api/chat", "Access-Control-Allow-Methods")).toBe(
      "POST, OPTIONS",
    );
    expect(header("/api/chat", "Access-Control-Allow-Headers")).toBe(
      "Content-Type",
    );
    expect(
      header("/api/chat", "Access-Control-Allow-Credentials"),
    ).toBeUndefined();
  });
});
