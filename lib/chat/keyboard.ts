/**
 * An on-screen keyboard is open when the visitor is typing in the widget and the visible
 * height has shrunk since they started (phones). On a computer the height doesn't change.
 */
export const KEYBOARD_MIN_PX = 120;

export function isKeyboardOpen({
  typing,
  heightBefore,
  heightNow,
}: {
  typing: boolean;
  heightBefore: number;
  heightNow: number;
}): boolean {
  return typing && heightBefore - heightNow >= KEYBOARD_MIN_PX;
}

const NO_KEYBOARD = new Set(["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"]);

/** A field that brings up a keyboard: the message box or a text input. */
export function isTextEntry(target: EventTarget | null): boolean {
  const el = target as { tagName?: string; type?: string } | null;
  if (!el?.tagName) return false;
  if (el.tagName === "TEXTAREA") return true;
  return el.tagName === "INPUT" && !NO_KEYBOARD.has(el.type ?? "text");
}

export const PANEL_MARGIN_PX = 12;
export const PANEL_MAX_PX = 640;

/**
 * Where the open chat goes while the keyboard is up: inside the visible area (on iPhone the
 * keyboard covers the page without shrinking it, and may scroll it), just above the keyboard.
 */
export function panelAboveKeyboard({ visibleHeight, visibleTop }: { visibleHeight: number; visibleTop: number }) {
  const height = Math.min(PANEL_MAX_PX, visibleHeight - 2 * PANEL_MARGIN_PX);
  const top = visibleTop + visibleHeight - PANEL_MARGIN_PX - height;
  return { top, height };
}

/**
 * The visible height with no keyboard: the largest seen at this width. A keyboard only ever makes
 * the visible area smaller, so a smaller reading never replaces it; turning the phone starts over.
 */
export function fullHeight({ known, knownWidth, height, width }: { known: number; knownWidth: number; height: number; width: number }) {
  return width !== knownWidth ? height : Math.max(known, height);
}

/**
 * Whether the open chat puts the cursor in its field by itself. Not on a phone: that would raise the
 * keyboard (and hide Close chat) before the visitor asked to type.
 */
export function shouldFocusInput({ open, onCall, phone }: { open: boolean; onCall: boolean; phone: boolean }) {
  return open && !onCall && !phone;
}
