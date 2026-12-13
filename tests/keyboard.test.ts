import { describe, expect, test } from "vitest";
import { isKeyboardOpen, isTextEntry } from "@/lib/chat/keyboard";

describe("isKeyboardOpen", () => {
  test("typing on a phone: the visible height shrinks, so the keyboard is open", () => {
    expect(isKeyboardOpen({ typing: true, heightBefore: 800, heightNow: 450 })).toBe(true);
  });

  test("typing on a computer: nothing shrinks, so no keyboard", () => {
    expect(isKeyboardOpen({ typing: true, heightBefore: 900, heightNow: 900 })).toBe(false);
  });

  test("keyboard hidden with the back button while the field keeps focus: closed", () => {
    expect(isKeyboardOpen({ typing: true, heightBefore: 800, heightNow: 795 })).toBe(false);
  });

  test("not typing: closed, whatever the height", () => {
    expect(isKeyboardOpen({ typing: false, heightBefore: 800, heightNow: 450 })).toBe(false);
  });
});

describe("isTextEntry", () => {
  const el = (tag: string, type?: string) => ({ tagName: tag, type }) as unknown as EventTarget;
  test("text fields and the message box bring up a keyboard", () => {
    expect(isTextEntry(el("TEXTAREA"))).toBe(true);
    expect(isTextEntry(el("INPUT", "text"))).toBe(true);
    expect(isTextEntry(el("INPUT", "tel"))).toBe(true);
  });
  test("buttons and checkboxes don't", () => {
    expect(isTextEntry(el("BUTTON"))).toBe(false);
    expect(isTextEntry(el("INPUT", "checkbox"))).toBe(false);
    expect(isTextEntry(null)).toBe(false);
  });
});
