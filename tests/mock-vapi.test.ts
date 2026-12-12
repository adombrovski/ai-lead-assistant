import { afterEach, describe, expect, test, vi } from "vitest";
import { MockVapi } from "@/lib/voice/mockVapi";

afterEach(() => vi.useRealTimers());

function record(vapi: MockVapi) {
  const events: string[] = [];
  for (const name of [
    "call-start",
    "speech-start",
    "call-end",
    "message",
  ] as const)
    vapi.on(name, () => events.push(name));
  return events;
}

describe("MockVapi (local call UI without Vapi)", () => {
  test("start connects and then stays silent until hang-up", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    const call = await vapi.start();
    expect(call.id).toMatch(/^mock-/);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(events).toEqual(["call-start"]);
  });

  test("stop ends the call once", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    await vapi.start();
    await vi.runAllTimersAsync();
    await vapi.stop();
    await vapi.stop();
    expect(events).toEqual(["call-start", "call-end"]);
  });
});
