import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const saveLead = vi.fn(async () => {});
vi.mock("@/lib/leads/save", () => ({ saveLead }));
vi.mock("@/lib/limits/daily-cap", () => ({
  consumeDaily: async () => true,
  LIMIT_MESSAGE: "limit",
}));

const SECRET = "webhook-secret";
const SID = "3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b";
process.env.VAPI_WEBHOOK_SECRET = SECRET;

const { POST } = await import("@/app/api/voice/confirm/route");
const { issueTicket } = await import("@/lib/voice/ticket");

let ip = 0;
const confirm = (extra: object) =>
  POST(
    new Request("https://x.test/api/voice/confirm", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-forwarded-for": `10.0.0.${++ip}`,
      },
      body: JSON.stringify({
        sessionId: SID,
        consent: true,
        details: {
          name: "Anna Weber",
          contact: "+49 151 23456789",
          service: "whitening",
        },
        ...extra,
      }),
    }),
  );

beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllEnvs());

describe("Confirm and send needs a call started through the call gate", () => {
  test("with the call's ticket, the request is saved", async () => {
    const res = await confirm({ ticket: issueTicket(SID, SECRET) });
    expect(res.status).toBe(200);
    expect(saveLead).toHaveBeenCalledOnce();
  });

  test("without a ticket, nothing is saved", async () => {
    const res = await confirm({});
    expect(res.status).toBe(403);
    expect(saveLead).not.toHaveBeenCalled();
  });

  test("the local mock call works without a ticket, outside production only", async () => {
    vi.stubEnv("NEXT_PUBLIC_VAPI_MOCK", "1");
    vi.stubEnv("NODE_ENV", "development");
    expect((await confirm({})).status).toBe(200);
    vi.stubEnv("NODE_ENV", "production");
    expect((await confirm({})).status).toBe(403);
  });
});
