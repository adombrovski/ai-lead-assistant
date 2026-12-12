// Server side: the show_details webhook result. Kept apart from details.ts so the browser bundle does not pull in zod.
import { validateSaveLead } from "@/lib/leads/validate";
import { toCardDetails } from "@/lib/vapi/details";

/** Webhook result for show_details. Nothing is stored here. */
export function showDetailsResult(args: Record<string, unknown>): string {
  const d = toCardDetails(args);
  const missing = (["name", "contact", "service"] as const).filter((k) => !d[k]);
  if (missing.length) {
    return JSON.stringify({
      shown: true,
      saved: false,
      missing,
      next: "The card is on the caller's screen. They can fill in the missing details there (name, phone or email, service), tick the consent box and press Confirm and send — or tell you, and you call show_details again.",
    });
  }
  const check = validateSaveLead(args, true);
  if (!check.ok) {
    return JSON.stringify({
      shown: true,
      saved: false,
      error: check.error,
      issues: check.issues ?? [],
      next: "Some details look wrong. Tell the caller which one, and ask them to repeat it once. If it is still wrong after that, stop asking: ask them to type it into the card on screen and press Confirm and send.",
    });
  }
  return JSON.stringify({
    shown: true,
    saved: false,
    next: "The details are on the caller's screen. Ask them to check them: they can correct anything by voice, or press Confirm and send on the screen. If they confirm by voice and agree to storing their details, call save_lead.",
  });
}
