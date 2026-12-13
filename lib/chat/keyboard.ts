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
