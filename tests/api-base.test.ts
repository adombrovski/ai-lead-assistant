import { afterEach, describe, expect, test } from "vitest";
import { apiUrl, setApiBase } from "@/lib/embed/apiBase";

afterEach(() => setApiBase(""));

describe("widget API address", () => {
  test("on the clinic site, paths stay relative", () => {
    expect(apiUrl("/api/chat")).toBe("/api/chat");
  });

  test("embedded on another site, paths point at the assistant's own server", () => {
    setApiBase("https://ai-lead-assistant-seven.vercel.app/");
    expect(apiUrl("/api/chat")).toBe(
      "https://ai-lead-assistant-seven.vercel.app/api/chat",
    );
    expect(apiUrl("/privacy")).toBe(
      "https://ai-lead-assistant-seven.vercel.app/privacy",
    );
  });
});
