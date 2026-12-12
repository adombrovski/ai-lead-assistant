import { describe, expect, test } from "vitest";
import {
  isConsentGiven,
  loadConsent,
  markConsentGiven,
  saveConsent,
} from "@/lib/consent";

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}

describe("remembered consent tick", () => {
  test("unticked by default", () => {
    expect(loadConsent(memoryStorage())).toBe(false);
  });

  test("a tick survives a reload; unticking forgets it", () => {
    const s = memoryStorage();
    saveConsent(true, s);
    expect(loadConsent(s)).toBe(true);
    saveConsent(false, s);
    expect(loadConsent(s)).toBe(false);
  });

  test("no storage (private mode, server) means unticked, never a crash", () => {
    const broken = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    };
    expect(loadConsent(broken)).toBe(false);
    expect(() => saveConsent(true, broken)).not.toThrow();
    expect(loadConsent(undefined)).toBe(false);
  });

  test("once a message is sent with the tick, consent is given: still ticked, no longer shown", () => {
    const s = memoryStorage();
    saveConsent(true, s);
    expect(isConsentGiven(s)).toBe(false);
    markConsentGiven(s);
    expect(isConsentGiven(s)).toBe(true);
    expect(loadConsent(s)).toBe(true);
  });

  test("withdrawing (Delete my data) clears given consent too", () => {
    const s = memoryStorage();
    markConsentGiven(s);
    saveConsent(false, s);
    expect(isConsentGiven(s)).toBe(false);
    expect(loadConsent(s)).toBe(false);
  });
});
