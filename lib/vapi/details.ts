// The on-screen confirmation card for voice requests. Client-safe: used by the
// browser (Vapi client messages) and by the webhook (show_details tool result).
import { validateSaveLead } from "@/lib/leads/validate";
import { parseToolCalls } from "@/lib/vapi/parse";

export type CardDetails = {
  name: string;
  contact: string;
  service: string;
  urgency: "emergency" | "soon" | "flexible";
  preferred_time: string;
  summary: string;
};

export type CardEvent = { kind: "show"; details: CardDetails } | { kind: "saved" };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const URGENCIES = ["emergency", "soon", "flexible"] as const;

export function toCardDetails(args: Record<string, unknown>): CardDetails {
  const urgency = URGENCIES.find((u) => u === args.urgency) ?? "flexible";
  return {
    name: text(args.name, 80),
    contact: text(args.contact, 80),
    service: text(args.service, 80),
    urgency,
    preferred_time: text(args.preferred_time, 80),
    summary: text(args.summary, 500),
  };
}

/** Updates the card from a new show_details call without wiping what the caller already typed. */
export function mergeCardDetails(prev: CardDetails | undefined, next: CardDetails): CardDetails {
  if (!prev) return next;
  return {
    name: next.name || prev.name,
    contact: next.contact || prev.contact,
    service: next.service || prev.service,
    urgency: next.urgency,
    preferred_time: next.preferred_time || prev.preferred_time,
    summary: next.summary || prev.summary,
  };
}

/** Reads a Vapi "tool-calls" client message: show_details opens the card, save_lead marks it sent. */
export function cardEventFromMessage(message: unknown): CardEvent | null {
  let event: CardEvent | null = null;
  for (const call of parseToolCalls(message)) {
    if (call.name === "show_details") event = { kind: "show", details: toCardDetails(call.args) };
    if (call.name === "save_lead") event = { kind: "saved" };
  }
  return event;
}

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
