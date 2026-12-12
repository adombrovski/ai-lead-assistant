import { saveLead } from "@/lib/leads/save";
import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { jsonError, limitByIp } from "@/lib/http";
import { parseConfirmBody } from "@/lib/vapi/confirm";
import { env } from "@/lib/env.server";
import { verifyTicket } from "@/lib/voice/ticket";

/** The local mock call skips the call gate, so it has no ticket. Never in production. */
const mockCallsAllowed = () => process.env.NEXT_PUBLIC_VAPI_MOCK === "1" && process.env.NODE_ENV !== "production";

export const maxDuration = 30;

/** "Confirm and send" on the voice confirmation card: stores the request the caller checked on screen. */
export async function POST(req: Request) {
  const limited = limitByIp(req, "voice-confirm");
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const parsed = parseConfirmBody(body);
  if (!parsed.ok) return Response.json({ saved: false, error: parsed.error, issues: parsed.issues }, { status: 400 });

  // Only a call started through /api/voice/start (and its daily cap) can send a request this way.
  if (!mockCallsAllowed() && !verifyTicket(body?.ticket, parsed.sessionId, env.vapiWebhookSecret)) {
    return Response.json({ saved: false, error: "call_not_started" }, { status: 403 });
  }

  // Scoring calls the model, so confirmations count against the daily chat cap.
  if (!(await consumeDaily("chat").catch(() => false))) return jsonError(429, LIMIT_MESSAGE);

  await saveLead(parsed.input, { source: "voice", sessionId: parsed.sessionId, transcript: [], vapiCallId: parsed.callId });
  return Response.json({ saved: true });
}
