import { describe, expect, test } from "vitest";
import { fullHeight, isKeyboardOpen, isTextEntry, panelAboveKeyboard, shouldFocusInput } from "@/lib/chat/keyboard";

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

describe("fullHeight: the screen height without a keyboard is never forgotten", () => {
  test("a smaller height (keyboard up) never replaces the full one", () => {
    expect(fullHeight({ known: 800, knownWidth: 390, height: 450, width: 390 })).toBe(800);
  });

  test("a taller height (browser bars hidden) becomes the new full height", () => {
    expect(fullHeight({ known: 800, knownWidth: 390, height: 840, width: 390 })).toBe(840);
  });

  test("turning the phone starts over", () => {
    expect(fullHeight({ known: 800, knownWidth: 390, height: 360, width: 844 })).toBe(360);
  });
});

describe("shouldFocusInput: the chat puts the cursor in its field by itself only on computers", () => {
  test("computer: opening the chat is ready to type", () => {
    expect(shouldFocusInput({ open: true, onCall: false, phone: false })).toBe(true);
  });

  test("phone: the chat just opens; the keyboard waits for a tap on the field", () => {
    expect(shouldFocusInput({ open: true, onCall: false, phone: true })).toBe(false);
  });

  test("closed or on a call: never", () => {
    expect(shouldFocusInput({ open: false, onCall: false, phone: false })).toBe(false);
    expect(shouldFocusInput({ open: true, onCall: true, phone: false })).toBe(false);
  });
});
