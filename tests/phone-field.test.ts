import { describe, expect, test } from "vitest";
import { composeContact, DEFAULT_CODE, normalizeCode, splitContact } from "@/lib/phoneField";

describe("splitContact: what the card shows for a contact", () => {
  test("an empty contact starts as a phone with no code of its own", () => {
    expect(splitContact("")).toEqual({ kind: "phone", code: null, national: "" });
  });

  test("an international number is split into code and number", () => {
    expect(splitContact("+49 170 1234567")).toEqual({ kind: "phone", code: "+49", national: "170 1234567" });
    expect(splitContact("+44 20 7946 0958")).toEqual({ kind: "phone", code: "+44", national: "20 7946 0958" });
    expect(splitContact("+1 (415) 555-2671")).toEqual({ kind: "phone", code: "+1", national: "(415) 555-2671" });
    expect(splitContact("+380671234567")).toEqual({ kind: "phone", code: "+380", national: "671234567" });
    expect(splitContact("0049 30 1234567")).toEqual({ kind: "phone", code: "+49", national: "30 1234567" });
  });

  test("a German number written without a country code gets +49 and loses its leading 0", () => {
    expect(splitContact("030/1234567")).toEqual({ kind: "phone", code: "+49", national: "30/1234567" });
    expect(splitContact("0170 1234567")).toEqual({ kind: "phone", code: "+49", national: "170 1234567" });
  });

  test("an email is shown as typed, with no code", () => {
    expect(splitContact("jane@mail.com")).toEqual({ kind: "email", text: "jane@mail.com" });
    expect(splitContact("jane")).toEqual({ kind: "email", text: "jane" });
  });
});

describe("composeContact: what is saved", () => {
  test("code and number become one international number", () => {
    expect(composeContact("+49", "170 1234567")).toBe("+49 170 1234567");
    expect(composeContact("+44", "20 7946 0958")).toBe("+44 20 7946 0958");
  });

  test("a leading 0 typed after the code is dropped (except Italy, where it is part of the number)", () => {
    expect(composeContact("+49", "030 1234567")).toBe("+49 30 1234567");
    expect(composeContact("+39", "06 1234 5678")).toBe("+39 06 1234 5678");
  });

  test("no number means no contact, whatever the code", () => {
    expect(composeContact("+49", "  ")).toBe("");
  });

  test("a number pasted with its own country code wins over the code field", () => {
    expect(composeContact("+49", "+44 20 7946 0958")).toBe("+44 20 7946 0958");
  });

  test("split and compose round-trip", () => {
    for (const c of ["+49 170 1234567", "+1 (415) 555-2671", "+39 06 1234 5678"]) {
      const s = splitContact(c);
      if (s.kind !== "phone" || !s.code) throw new Error("expected a phone");
      expect(composeContact(s.code, s.national)).toBe(c);
    }
  });
});

describe("normalizeCode: the editable code", () => {
  test("keeps a plus and up to 3 digits", () => {
    expect(normalizeCode("44")).toBe("+44");
    expect(normalizeCode("+4 4")).toBe("+44");
    expect(normalizeCode("+12345")).toBe("+123");
    expect(normalizeCode("")).toBe("+");
    expect(DEFAULT_CODE).toBe("+49");
  });
});
