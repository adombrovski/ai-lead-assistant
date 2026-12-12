import { describe, expect, test } from "vitest";
import { isEmail, isPhone, validateSaveLead } from "@/lib/leads/validate";
import { redactText } from "@/lib/leads/redact";

const valid = {
  name: "Jane Doe",
  contact: "jane.doe@mail.com",
  service: "Teeth whitening",
  urgency: "soon",
  preferred_time: "Tuesday morning",
  summary: "Wants in-office whitening before a wedding.",
};

describe("validateSaveLead", () => {
  test("rejects without consent", () => {
    expect(validateSaveLead(valid, false)).toEqual({ ok: false, error: "consent_required" });
  });

  test("the same payload is accepted once consent is given", () => {
    const first = validateSaveLead(valid, false);
    const second = validateSaveLead(valid, true);
    expect(first.ok).toBe(false);
    expect(second).toMatchObject({ ok: true, data: { name: "Jane Doe", urgency: "soon" } });
  });

  test("checks consent before field validation", () => {
    expect(validateSaveLead({}, false)).toEqual({ ok: false, error: "consent_required" });
  });

  test.each(["name", "contact", "service"])("requires %s", (field) => {
    const input: Record<string, unknown> = { ...valid };
    delete input[field];
    const result = validateSaveLead(input, true);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toBe("invalid_input");
      expect(result.issues?.join(" ")).toContain(field);
    }
  });

  test.each(["+49 170 1234567", "0170-123 45 67", "(030) 123-4567", "Jane.DOE@Mail.com"])(
    "accepts contact %s",
    (contact) => {
      expect(validateSaveLead({ ...valid, contact }, true).ok).toBe(true);
    },
  );

  test.each(["call me", "12", "a@b"])("rejects non-contact %s", (contact) => {
    expect(validateSaveLead({ ...valid, contact }, true)).toMatchObject({ ok: false, error: "invalid_input" });
  });

  test("urgency defaults to flexible", () => {
    const { urgency: _omit, ...rest } = valid;
    const result = validateSaveLead(rest, true);
    expect(result).toMatchObject({ ok: true, data: { urgency: "flexible" } });
  });

  test("rejects unknown urgency", () => {
    expect(validateSaveLead({ ...valid, urgency: "asap" }, true)).toMatchObject({ ok: false, error: "invalid_input" });
  });

  test("trims fields and rejects over-long names", () => {
    expect(validateSaveLead({ ...valid, name: "  Jane Doe  " }, true)).toMatchObject({ ok: true, data: { name: "Jane Doe" } });
    expect(validateSaveLead({ ...valid, name: "x".repeat(81) }, true)).toMatchObject({ ok: false, error: "invalid_input" });
  });

  test("rejects whitespace-only required fields", () => {
    expect(validateSaveLead({ ...valid, service: "   " }, true)).toMatchObject({ ok: false, error: "invalid_input" });
  });

  test("treats null optional fields as absent", () => {
    expect(validateSaveLead({ ...valid, preferred_time: null, summary: null }, true).ok).toBe(true);
  });
});

describe("contact helpers", () => {
  test("isEmail", () => {
    expect(isEmail("Jane.DOE@Mail.com")).toBe(true);
    expect(isEmail("a@b")).toBe(false);
  });
  test("isPhone counts 7–15 digits", () => {
    expect(isPhone("+49 170 1234567")).toBe(true);
    expect(isPhone("123456")).toBe(false);
    expect(isPhone("1234567890123456")).toBe(false);
    expect(isPhone("call 0170 123")).toBe(false);
  });
});

describe("one phone rule for saving and for hiding", () => {
  const accepted = ["+49 170 1234567", "030/1234567", "+49 (0)30 / 123 45 67", "0151-234 56 78", "030.123.4567"];
  const rejected = ["123456", "1234567890123456", "call 0170 123", "12+34567890", "------"];

  test.each(accepted)("accepts %s", (v) => expect(isPhone(v)).toBe(true));
  test.each(rejected)("rejects %s", (v) => expect(isPhone(v)).toBe(false));

  test.each(accepted)("a number accepted as a contact is hidden in text: %s", (v) => {
    expect(redactText(`reach me at ${v} please`)).toBe("reach me at [phone] please");
  });
});
