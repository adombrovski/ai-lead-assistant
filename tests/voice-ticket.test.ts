import { describe, expect, test } from "vitest";
import { issueTicket, verifyTicket, TICKET_TTL_MS } from "@/lib/voice/ticket";
import { extractTicket } from "@/lib/vapi/parse";

const SECRET = "test-secret";
const SID = "3f2b8c1e-7a4d-4e5f-9b6a-1c2d3e4f5a6b";
const OTHER = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";
const T0 = 1_800_000_000_000;

describe("call tickets", () => {
  test("a ticket issued by the call gate is valid for that visitor", () => {
    expect(
      verifyTicket(issueTicket(SID, SECRET, T0), SID, SECRET, T0 + 1000),
    ).toBe(true);
  });

  test("it can't be used for another visitor", () => {
    expect(verifyTicket(issueTicket(SID, SECRET, T0), OTHER, SECRET, T0)).toBe(
      false,
    );
  });

  test("it expires", () => {
    const t = issueTicket(SID, SECRET, T0);
    expect(verifyTicket(t, SID, SECRET, T0 + TICKET_TTL_MS - 1)).toBe(true);
    expect(verifyTicket(t, SID, SECRET, T0 + TICKET_TTL_MS + 1)).toBe(false);
  });

  test("an edited expiry or signature is rejected", () => {
    const [exp, sig] = issueTicket(SID, SECRET, T0).split(".");
    expect(
      verifyTicket(`${Number(exp) + 3_600_000}.${sig}`, SID, SECRET, T0),
    ).toBe(false);
    expect(verifyTicket(`${exp}.${sig.slice(0, -2)}AA`, SID, SECRET, T0)).toBe(
      false,
    );
  });

  test("a ticket signed with another secret is rejected", () => {
    expect(verifyTicket(issueTicket(SID, "other", T0), SID, SECRET, T0)).toBe(
      false,
    );
  });

  test("missing or malformed tickets are rejected", () => {
    for (const bad of [undefined, null, "", "abc", "1.2.3", 42, {}])
      expect(verifyTicket(bad, SID, SECRET, T0)).toBe(false);
    expect(verifyTicket(issueTicket(SID, SECRET, T0), null, SECRET, T0)).toBe(
      false,
    );
  });
});

describe("extractTicket", () => {
  test("reads the ticket from the call's metadata", () => {
    expect(
      extractTicket({
        call: { assistantOverrides: { metadata: { ticket: "1.abc" } } },
      }),
    ).toBe("1.abc");
    expect(extractTicket({ call: { metadata: { ticket: "2.def" } } })).toBe(
      "2.def",
    );
    expect(extractTicket({ call: {} })).toBeNull();
  });
});
