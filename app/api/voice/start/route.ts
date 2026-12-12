import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { isUuid, jsonError, limitByIp } from "@/lib/http";
import { env } from "@/lib/env.server";
import { issueTicket } from "@/lib/voice/ticket";

/**
 * Called by the browser right before starting a Vapi call; enforces the daily call cap.
 * The returned ticket goes into the call's metadata: the webhook serves only ticketed calls.
 */
export async function POST(req: Request) {
  const limited = limitByIp(req, "voice");
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  if (!isUuid(body?.sessionId)) return jsonError(400, "A valid sessionId is required.");
  const ok = await consumeDaily("voice").catch(() => false);
  if (!ok) return Response.json({ ok: false, message: LIMIT_MESSAGE });
  return Response.json({ ok: true, ticket: issueTicket(body.sessionId, env.vapiWebhookSecret) });
}
