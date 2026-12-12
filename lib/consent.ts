export const CONSENT_COPY =
  "I agree that Northwind Dental may store my contact details to contact me";

/** One consent tick shared by the chat and the call card, kept across reloads in this browser. */
const KEY = "nw-consent";

type ConsentStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): ConsentStorage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

export function loadConsent(
  storage: ConsentStorage | undefined = browserStorage(),
): boolean {
  try {
    return storage?.getItem(KEY) === "yes";
  } catch {
    return false;
  }
}

export function saveConsent(
  value: boolean,
  storage: ConsentStorage | undefined = browserStorage(),
): void {
  try {
    if (value) storage?.setItem(KEY, "yes");
    else storage?.removeItem(KEY);
  } catch {
    // Storage blocked: the tick still works for this page, it just isn't remembered.
  }
}
