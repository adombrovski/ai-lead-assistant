import { beforeEach, describe, expect, test, vi } from "vitest";

const storeLead = vi.fn(async () => ({ id: "lead-1" }));
const scoreStoredLead = vi.fn(async () => ({ id: "lead-1", label: null }));
let capOk = true;
vi.mock("@/lib/leads/save", () => ({ storeLead, scoreStoredLead }));
// Work scheduled to run after the reply is collected here and run by the test.
const later: (() => unknown)[] = [];
vi.mock("next/server", () => ({ after: (task: () => unknown) => later.push(task) }));
vi.mock("@/lib/limits/daily-cap", () => ({
  consumeDaily: async () => capOk,
  LIMIT_MESSAGE: "Daily limit reached.",
}));

const SID = "3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b";
const { POST } = await import("@/app/api/request/route");

let ip = 0;
const send = (extra: object = {}) =>
  POST(
    new Request("https://x.test/api/request", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${++ip}` },
      body: JSON.stringify({
        sessionId: SID,
        consent: true,
        details: { name: "Anna Weber", contact: "+49 151 23456789", service: "In-office whitening" },
        ...extra,
      }),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  later.length = 0;
  capOk = true;
});

describe("the booking form sends a request straight to the front desk", () => {
  test("a complete request with consent is saved as a chat lead, keeping any transcript", async () => {
    const res = await send();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ saved: true });
    expect(storeLead).toHaveBeenCalledOnce();
    const [input, ctx] = storeLead.mock.calls[0] as unknown as [{ service: string; summary?: string }, object];
    expect(input.service).toBe("In-office whitening");
    expect(input.summary).toMatch(/booking form/i);
    expect(ctx).toMatchObject({ source: "chat", sessionId: SID, keepTranscript: true });
  });

  test("the visitor gets the reply before the request is scored; scoring runs after it", async () => {
    await send();
    expect(scoreStoredLead).not.toHaveBeenCalled();
    expect(later).toHaveLength(1);
    await later[0]();
    expect(scoreStoredLead).toHaveBeenCalledWith("lead-1", expect.objectContaining({ service: "In-office whitening" }));
  });

  test("without consent nothing is saved", async () => {
    const res = await send({ consent: false });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("consent_required");
    expect(storeLead).not.toHaveBeenCalled();
  });

  test("a contact that is neither phone nor email is refused", async () => {
    const res = await send({ details: { name: "Anna", contact: "hello", service: "Fillings" } });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_input");
  });

  test("when the daily limit is reached, the visitor gets the limit message", async () => {
    capOk = false;
    const res = await send();
    expect(res.status).toBe(429);
    expect(storeLead).not.toHaveBeenCalled();
  });
});
