import { describe, expect, test } from "vitest";
import { isKeyboardOpen, isTextEntry, panelAboveKeyboard } from "@/lib/chat/keyboard";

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

describe("panelAboveKeyboard: the open chat fits what is visible above the keyboard", () => {
  test("fills the visible area with a margin", () => {
    expect(panelAboveKeyboard({ visibleHeight: 400, visibleTop: 0 })).toEqual({ top: 12, height: 376 });
  });

  test("follows the visible area when the page is scrolled up by the keyboard (iPhone)", () => {
    expect(panelAboveKeyboard({ visibleHeight: 400, visibleTop: 300 })).toEqual({ top: 312, height: 376 });
  });

  test("never taller than the normal panel; stays just above the keyboard", () => {
    expect(panelAboveKeyboard({ visibleHeight: 900, visibleTop: 0 })).toEqual({ top: 248, height: 640 });
  });
});
