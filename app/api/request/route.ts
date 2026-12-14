import { after } from "next/server";
import { scoreStoredLead, storeLead } from "@/lib/leads/save";
import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { jsonError, limitByIp } from "@/lib/http";
import { parseConfirmBody } from "@/lib/vapi/confirm";

export const maxDuration = 30;

/** "Send request" on the booking form in the chat: stores the request straight away, no assistant in between. */
export async function POST(req: Request) {
  const limited = limitByIp(req, "request");
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const parsed = parseConfirmBody(body);
  if (!parsed.ok) return Response.json({ saved: false, error: parsed.error, issues: parsed.issues }, { status: 400 });

  // Scoring calls the model, so requests count against the daily chat cap.
  if (!(await consumeDaily("chat").catch(() => false))) return jsonError(429, LIMIT_MESSAGE);

  const input = { ...parsed.input, summary: parsed.input.summary ?? "Sent through the booking form in the chat." };
  const saved = await storeLead(input, { source: "chat", sessionId: parsed.sessionId, transcript: [], keepTranscript: true });
  // The visitor sees "Request sent" at once; scoring and the follow-up draft (model calls) run after the reply.
  after(() => scoreStoredLead(saved.id, input).catch((err) => console.error("Scoring a booking-form request failed", err)));
  return Response.json({ saved: true });
}
