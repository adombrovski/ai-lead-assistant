import { saveLead } from "@/lib/leads/save";
import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { jsonError, limitByIp } from "@/lib/http";
import { parseConfirmBody } from "@/lib/vapi/confirm";

export const maxDuration = 30;

/** "Confirm and send" on the voice confirmation card: stores the request the caller checked on screen. */
export async function POST(req: Request) {
  const limited = limitByIp(req, "voice-confirm");
  if (limited) return limited;

  const parsed = parseConfirmBody(await req.json().catch(() => null));
  if (!parsed.ok) return Response.json({ saved: false, error: parsed.error, issues: parsed.issues }, { status: 400 });

  // Scoring calls the model, so confirmations count against the daily chat cap.
  if (!(await consumeDaily("chat").catch(() => false))) return jsonError(429, LIMIT_MESSAGE);

  await saveLead(parsed.input, { source: "voice", sessionId: parsed.sessionId, transcript: [], vapiCallId: parsed.callId });
  return Response.json({ saved: true });
}
