export const CONSENT_COPY =
  "I agree that Northwind Dental may store my contact details to contact me";

/**
 * One consent choice shared by the chat and the call card, kept in this browser.
 * "yes": ticked, not yet sent; can still be unticked.
 * "given": sent with a message or a confirmed card; the tick is no longer shown.
 */
const KEY = "nw-consent";

type ConsentStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function browserStorage(): ConsentStorage | undefined {
  return typeof window === "undefined" ? undefined : window.localStorage;
}

function read(storage: ConsentStorage | undefined): string | null {
  try {
    return storage?.getItem(KEY) ?? null;
  } catch {
    return null;
  }
}

function write(storage: ConsentStorage | undefined, value: string | null) {
  try {
    if (value) storage?.setItem(KEY, value);
    else storage?.removeItem(KEY);
  } catch {
    // Storage blocked: the choice still works for this page, it just isn't remembered.
  }
}

export function loadConsent(
  storage: ConsentStorage | undefined = browserStorage(),
): boolean {
  const v = read(storage);
  return v === "yes" || v === "given";
}

export function isConsentGiven(
  storage: ConsentStorage | undefined = browserStorage(),
): boolean {
  return read(storage) === "given";
}

/** Tick or untick. Unticking (or Delete my data) also withdraws consent already given. */
export function saveConsent(
  value: boolean,
  storage: ConsentStorage | undefined = browserStorage(),
): void {
  if (!value) return write(storage, null);
  if (read(storage) !== "given") write(storage, "yes");
}

export function markConsentGiven(
  storage: ConsentStorage | undefined = browserStorage(),
): void {
  write(storage, "given");
}
