import { afterEach, describe, expect, test, vi } from "vitest";
import { MockVapi } from "@/lib/voice/mockVapi";
import { cardEventFromMessage } from "@/lib/vapi/details";

afterEach(() => vi.useRealTimers());

function record(vapi: MockVapi) {
  const events: { name: string; payload?: unknown }[] = [];
  for (const name of [
    "call-start",
    "speech-start",
    "speech-end",
    "call-end",
    "message",
  ] as const)
    vapi.on(name, (payload?: unknown) => events.push({ name, payload }));
  return events;
}

describe("MockVapi (local calls without Vapi)", () => {
  test("a scripted call connects, greets, then opens the details card", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    const call = await vapi.start();
    expect(call.id).toMatch(/^mock-/);
    await vi.runAllTimersAsync();
    const names = events.map((e) => e.name);
    expect(names[0]).toBe("call-start");
    expect(names).toContain("speech-start");
    const card = events.find(
      (e) =>
        e.name === "message" &&
        cardEventFromMessage(e.payload)?.kind === "show",
    );
    expect(card).toBeDefined();
  });

  test("typed text gets a spoken reply, and stop ends the call once", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    await vapi.start();
    await vi.runAllTimersAsync();
    const events = record(vapi);
    vapi.send({
      type: "add-message",
      message: {
        role: "system",
        content: "The caller pressed Confirm and send.",
      },
    });
    await vi.runAllTimersAsync();
    expect(
      events.some(
        (e) =>
          e.name === "message" &&
          (e.payload as { role?: string }).role === "assistant",
      ),
    ).toBe(true);
    await vapi.stop();
    await vapi.stop();
    expect(events.filter((e) => e.name === "call-end")).toHaveLength(1);
  });
});
