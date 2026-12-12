import { beforeEach, describe, expect, test, vi } from "vitest";

const searchKnowledge = vi.fn(async () => [
  { source: "prices.md", content: "Whitening costs 350 EUR.", similarity: 0.6 },
]);
const saveLead = vi.fn(async () => {});
const updateTranscript = vi.fn(async () => {});
vi.mock("@/lib/rag/search", () => ({ searchKnowledge }));
vi.mock("@/lib/leads/save", () => ({ saveLead, updateTranscript }));

const SECRET = "webhook-secret";
const SID = "3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b";
process.env.VAPI_WEBHOOK_SECRET = SECRET;

const { POST } = await import("@/app/api/vapi/route");
const { issueTicket } = await import("@/lib/voice/ticket");

function webhook(message: object) {
  return POST(
    new Request("https://x.test/api/vapi", {
      method: "POST",
      headers: { "x-vapi-secret": SECRET, "content-type": "application/json" },
      body: JSON.stringify({ message }),
    }),
  );
}

const toolCalls = (metadata: object) => ({
  type: "tool-calls",
  call: { id: "call-1", assistantOverrides: { metadata } },
  toolCallList: [
    {
      id: "t1",
      function: {
        name: "search_knowledge",
        arguments: { query: "whitening price" },
      },
    },
    {
      id: "t2",
      function: {
        name: "save_lead",
        arguments: {
          name: "Anna Weber",
          contact: "+49 151 23456789",
          service: "whitening",
          consent: true,
        },
      },
    },
  ],
});

beforeEach(() => vi.clearAllMocks());

describe("Vapi webhook only serves calls started through the call gate", () => {
  test("with a valid ticket, tools run", async () => {
    const res = await webhook(
      toolCalls({ session_id: SID, ticket: issueTicket(SID, SECRET) }),
    );
    const { results } = await res.json();
    expect(results[0].result).toContain("Whitening costs 350 EUR.");
    expect(saveLead).toHaveBeenCalledOnce();
  });

  test("without a ticket, nothing is searched or saved", async () => {
    const res = await webhook(toolCalls({ session_id: SID }));
    const { results } = await res.json();
    expect(results).toHaveLength(2);
    for (const r of results)
      expect(r.result).toMatch(/not started from the clinic website/);
    expect(searchKnowledge).not.toHaveBeenCalled();
    expect(saveLead).not.toHaveBeenCalled();
  });

  test("a ticket issued for another visitor doesn't count", async () => {
    const other = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
    await webhook(
      toolCalls({ session_id: SID, ticket: issueTicket(other, SECRET) }),
    );
    expect(saveLead).not.toHaveBeenCalled();
  });

  test("an unticketed call can't write a transcript into a visitor's request", async () => {
    await webhook({
      type: "end-of-call-report",
      call: { assistantOverrides: { metadata: { session_id: SID } } },
      artifact: { messages: [{ role: "user", message: "hello" }] },
    });
    expect(updateTranscript).not.toHaveBeenCalled();
  });

  test("a ticketed call's transcript is saved", async () => {
    await webhook({
      type: "end-of-call-report",
      call: {
        assistantOverrides: {
          metadata: { session_id: SID, ticket: issueTicket(SID, SECRET) },
        },
      },
      artifact: { messages: [{ role: "user", message: "hello" }] },
    });
    expect(updateTranscript).toHaveBeenCalledOnce();
  });
});
