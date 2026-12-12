import { describe, expect, test } from "vitest";
import { cardEventFromMessage } from "@/lib/vapi/details";
import { showDetailsResult } from "@/lib/vapi/showDetails";
import { parseConfirmBody } from "@/lib/vapi/confirm";
import { VAPI_TOOLS } from "@/lib/vapi/tools";
import { buildSystemPrompt } from "@/lib/prompt";

const SID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const toolMsg = (name: string, args: unknown) => ({
  type: "tool-calls",
  toolCallList: [{ id: "t1", function: { name, arguments: typeof args === "string" ? args : JSON.stringify(args) } }],
});

describe("cardEventFromMessage", () => {
  test("show_details becomes a card with trimmed fields", () => {
    const ev = cardEventFromMessage(
      toolMsg("show_details", { name: " Max Test ", contact: "+49 170 1234567", service: "Cleaning", urgency: "soon", preferred_time: "next week", summary: "Wants a cleaning" }),
    );
    expect(ev).toEqual({
      kind: "show",
      details: { name: "Max Test", contact: "+49 170 1234567", service: "Cleaning", urgency: "soon", preferred_time: "next week", summary: "Wants a cleaning" },
    });
  });

  test("missing fields become empty strings and unknown urgency becomes flexible", () => {
    const ev = cardEventFromMessage(toolMsg("show_details", { name: "Max", urgency: "whenever" }));
    expect(ev).toEqual({
      kind: "show",
      details: { name: "Max", contact: "", service: "", urgency: "flexible", preferred_time: "", summary: "" },
    });
  });

  test("save_lead means the request was sent by voice", () => {
    expect(cardEventFromMessage(toolMsg("save_lead", { name: "Max" }))).toEqual({ kind: "saved" });
  });

  test("other messages are ignored", () => {
    expect(cardEventFromMessage(toolMsg("search_knowledge", { query: "hours" }))).toBeNull();
    expect(cardEventFromMessage({ type: "transcript", transcript: "hi" })).toBeNull();
    expect(cardEventFromMessage(null)).toBeNull();
  });
});

describe("showDetailsResult", () => {
  test("valid details: tells the assistant to ask the caller to check the screen, nothing is saved", () => {
    const r = JSON.parse(showDetailsResult({ name: "Max", contact: "+49 170 1234567", service: "Cleaning" }));
    expect(r.shown).toBe(true);
    expect(r.saved).toBe(false);
    expect(r.next).toMatch(/screen/i);
  });

  test("invalid contact: asks for a correction", () => {
    const r = JSON.parse(showDetailsResult({ name: "Max", contact: "12", service: "Cleaning" }));
    expect(r.shown).toBe(true);
    expect(r.error).toBe("invalid_input");
    expect(r.issues.join(" ")).toMatch(/contact/i);
    expect(r.next).toMatch(/type it into the card/i);
  });
});

describe("parseConfirmBody", () => {
  const details = { name: "Max Test", contact: "+49 170 1234567", service: "Cleaning", urgency: "soon", preferred_time: "", summary: "" };

  test("valid body with consent", () => {
    const r = parseConfirmBody({ sessionId: SID, consent: true, details, callId: "call-1" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.sessionId).toBe(SID);
      expect(r.callId).toBe("call-1");
      expect(r.input.name).toBe("Max Test");
    }
  });

  test("consent is required", () => {
    expect(parseConfirmBody({ sessionId: SID, consent: false, details })).toMatchObject({ ok: false, error: "consent_required" });
  });

  test("session id must be a uuid", () => {
    expect(parseConfirmBody({ sessionId: "x", consent: true, details })).toMatchObject({ ok: false, error: "invalid_session" });
  });

  test("bad contact is rejected", () => {
    expect(parseConfirmBody({ sessionId: SID, consent: true, details: { ...details, contact: "12" } })).toMatchObject({
      ok: false,
      error: "invalid_input",
    });
  });

  test("oversized or non-string call id is dropped", () => {
    const r = parseConfirmBody({ sessionId: SID, consent: true, details, callId: "x".repeat(200) });
    expect(r.ok && r.callId).toBeUndefined();
  });
});

describe("voice confirmation card wiring", () => {
  test("assistant has a show_details tool", () => {
    expect(VAPI_TOOLS.map((t) => t.function.name)).toContain("show_details");
  });

  test("voice prompt shows details on screen before saving", () => {
    const p = buildSystemPrompt({ channel: "voice" });
    expect(p).toContain("show_details");
    expect(p).toMatch(/before calling save_lead/i);
    expect(p).toContain("Confirm and send");
    expect(p).toMatch(/stop asking/i);
  });
});

describe("card on request", () => {
  test("show_details can be called with nothing collected yet", () => {
    const tool = VAPI_TOOLS.find((t) => t.function.name === "show_details")!;
    expect(tool.function.parameters.required).toEqual([]);
  });

  test("empty card: tells the assistant the caller can fill it in", () => {
    const r = JSON.parse(showDetailsResult({}));
    expect(r.shown).toBe(true);
    expect(r.saved).toBe(false);
    expect(r.error).toBeUndefined();
    expect(r.next).toMatch(/fill in/i);
  });

  test("voice prompt opens the card whenever the caller asks to type their details", () => {
    expect(buildSystemPrompt({ channel: "voice" })).toMatch(/asks to type/i);
  });
});

describe("mergeCardDetails", () => {
  test("assistant's non-empty values win, empty ones keep what the caller typed", async () => {
    const { mergeCardDetails } = await import("@/lib/vapi/details");
    const typed = { name: "Max Test", contact: "+49 170 1234567", service: "", urgency: "flexible" as const, preferred_time: "", summary: "" };
    const fromAssistant = { name: "", contact: "", service: "Cleaning", urgency: "soon" as const, preferred_time: "", summary: "Cleaning" };
    expect(mergeCardDetails(typed, fromAssistant)).toEqual({
      name: "Max Test", contact: "+49 170 1234567", service: "Cleaning", urgency: "soon", preferred_time: "", summary: "Cleaning",
    });
  });
  test("no previous card: takes the assistant's details", async () => {
    const { mergeCardDetails } = await import("@/lib/vapi/details");
    const d = { name: "A", contact: "", service: "", urgency: "flexible" as const, preferred_time: "", summary: "" };
    expect(mergeCardDetails(undefined, d)).toEqual(d);
  });
});
