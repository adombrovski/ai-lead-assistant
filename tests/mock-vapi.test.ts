import { afterEach, describe, expect, test, vi } from "vitest";
import { MockVapi, MOCK_START_MS } from "@/lib/voice/mockVapi";
import { cardEventFromMessage } from "@/lib/vapi/details";

afterEach(() => vi.useRealTimers());

function record(vapi: MockVapi) {
  const events: { name: string; payload?: unknown }[] = [];
  for (const name of [
    "call-start",
    "speech-start",
    "call-end",
    "message",
  ] as const)
    vapi.on(name, (payload?: unknown) => events.push({ name, payload }));
  return events;
}

/** Like the real client, start() resolves only once the call room is set up. */
async function started(vapi: MockVapi) {
  const call = vapi.start();
  await vi.advanceTimersByTimeAsync(MOCK_START_MS);
  return call;
}

describe("MockVapi (local call UI without Vapi)", () => {
  test("a second after connecting, an empty details card opens; nothing else happens", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    const call = await started(vapi);
    expect(call.id).toMatch(/^mock-/);
    await vi.advanceTimersByTimeAsync(700);
    expect(events.map((e) => e.name)).toEqual(["call-start"]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(events.map((e) => e.name)).toEqual(["call-start", "message"]);
    expect(cardEventFromMessage(events[1].payload)).toMatchObject({
      kind: "show",
      details: { name: "", contact: "", service: "" },
    });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(events).toHaveLength(2);
  });

  test("hanging up before the card shows cancels it and ends the call once", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    await started(vapi);
    await vi.advanceTimersByTimeAsync(700);
    await vapi.stop();
    await vapi.stop();
    await vi.runAllTimersAsync();
    expect(events.map((e) => e.name)).toEqual(["call-start", "call-end"]);
  });

  test("a second call can replace the first: listeners are cleared, the old call ends silently", async () => {
    vi.useFakeTimers();
    const first = new MockVapi();
    const events = record(first);
    await started(first);
    await vi.advanceTimersByTimeAsync(700);
    first.removeAllListeners();
    await first.stop();
    expect(events.map((e) => e.name)).toEqual(["call-start"]);
  });

  test("like the real client, stopping while the call is still starting does not stop it", async () => {
    vi.useFakeTimers();
    const vapi = new MockVapi();
    const events = record(vapi);
    const call = vapi.start();
    await vi.advanceTimersByTimeAsync(200);
    await vapi.stop();
    await vi.advanceTimersByTimeAsync(MOCK_START_MS);
    await call;
    await vi.advanceTimersByTimeAsync(700);
    expect(events.map((e) => e.name)).toEqual(["call-start"]);
  });
});
