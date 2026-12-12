import { describe, expect, test } from "vitest";
import { initials, maskContact, redactText, viewLead } from "@/lib/leads/redact";
import type { LeadRow } from "@/lib/leads/types";

const row: LeadRow = {
  id: "11111111-1111-4111-8111-111111111111",
  created_at: "2026-12-12T10:00:00Z",
  updated_at: null,
  session_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  source: "chat",
  vapi_call_id: null,
  name: "Jane Doe",
  contact: "jane.doe@mail.com",
  service: "Whitening",
  urgency: "soon",
  preferred_time: "Tuesday",
  summary: "Jane Doe wants whitening; reach her at jane.doe@mail.com.",
  consent: true,
  score: 80,
  label: "hot",
  reason: "Specific service and time",
  followup_draft: "Hi Jane, thanks for contacting us. Call +49 30 0000 0000 if needed.",
  transcript: [
    { role: "user", content: "I'm Jane Doe, my phone is 0170-123 45 67" },
    { role: "assistant", content: "Thanks Jane!" },
  ],
};

describe("maskContact", () => {
  test("email keeps first letter and domain", () => {
    expect(maskContact("jane.doe@mail.com")).toBe("j***@mail.com");
  });
  test("phone keeps country code and last two digits", () => {
    const masked = maskContact("+49 170 1234567");
    expect(masked.startsWith("+49")).toBe(true);
    expect(masked.endsWith("67")).toBe(true);
    expect(masked).toContain("•");
    expect(masked.slice(3, -2).replace(/\D/g, "")).toBe("");
  });
  test("phone without country code shows only last two digits", () => {
    const masked = maskContact("0170-123 45 67");
    expect(masked.replace(/\D/g, "")).toBe("67");
  });
});

describe("initials", () => {
  test("two names", () => expect(initials("Jane Doe")).toBe("J. D."));
  test("one name", () => expect(initials("cher")).toBe("C."));
  test("blank", () => expect(initials("  ")).toBe(""));
});

describe("redactText", () => {
  test("removes emails, phones and the name", () => {
    const out = redactText(
      "I'm Jane Doe, mail jane.doe@mail.com or call 0170-123 45 67 (or +49 (30) 123 4567)",
      "Jane Doe",
    );
    for (const leaked of ["Jane", "Doe", "jane.doe", "0170", "4567"]) expect(out).not.toContain(leaked);
    expect(out).toContain("[email]");
    expect(out).toContain("[phone]");
  });

  test("name match is case-insensitive", () => {
    expect(redactText("thanks JANE", "Jane Doe")).not.toMatch(/jane/i);
  });

  test("keeps prices and times", () => {
    const text = "Whitening is 350 EUR, Tuesday at 10:30";
    expect(redactText(text)).toBe(text);
  });

  test("ignores name parts shorter than 3 characters", () => {
    expect(redactText("Al is here at 10", "Al B")).toBe("Al is here at 10");
  });
});

describe("viewLead", () => {
  test("own lead is shown in full", () => {
    const view = viewLead(row, row.session_id);
    expect(view.isMine).toBe(true);
    expect(view.name).toBe("Jane Doe");
    expect(view.contact).toBe("jane.doe@mail.com");
    expect(view.transcript).toEqual(row.transcript);
    expect("session_id" in view).toBe(false);
    expect("consent" in view).toBe(false);
    expect("vapi_call_id" in view).toBe(false);
  });

  test("someone else's lead is redacted everywhere", () => {
    const view = viewLead(row, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(view.isMine).toBe(false);
    expect(view.name).toBe("J. D.");
    expect(view.contact).toBe("j***@mail.com");
    const all = JSON.stringify(view);
    for (const leaked of ["Jane", "Doe", "jane.doe@mail.com", "0170", "+49 30 0000 0000", "session_id"]) {
      expect(all).not.toContain(leaked);
    }
    expect(view.summary).toContain("[email]");
    expect(view.transcript[0].content).toContain("[phone]");
  });

  test("null viewer is treated as someone else", () => {
    expect(viewLead(row, null).name).toBe("J. D.");
  });

  test("handles missing name and contact", () => {
    const view = viewLead({ ...row, name: null, contact: null }, null);
    expect(view.name).toBeNull();
    expect(view.contact).toBeNull();
  });
});
