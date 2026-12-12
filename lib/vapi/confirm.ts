import { isUuid } from "@/lib/http";
import { validateSaveLead, type SaveLeadInput } from "@/lib/leads/validate";

export type ConfirmBody =
  | { ok: true; sessionId: string; input: SaveLeadInput; callId?: string }
  | { ok: false; error: "invalid_session" | "consent_required" | "invalid_input"; issues?: string[] };

/** Validates the "Confirm and send" request from the voice confirmation card. */
export function parseConfirmBody(body: unknown): ConfirmBody {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  if (!isUuid(b.sessionId)) return { ok: false, error: "invalid_session" };
  const check = validateSaveLead(b.details, b.consent === true);
  if (!check.ok) return { ok: false, error: check.error, issues: check.issues };
  const callId = typeof b.callId === "string" && b.callId.length <= 100 ? b.callId : undefined;
  return { ok: true, sessionId: b.sessionId, input: check.data, callId };
}
