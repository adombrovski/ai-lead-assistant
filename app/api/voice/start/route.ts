import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { isUuid, jsonError, limitByIp } from "@/lib/http";

/** Called by the browser right before starting a Vapi call; enforces the daily call cap. */
export async function POST(req: Request) {
  const limited = limitByIp(req, "voice");
  if (limited) return limited;
  const body = await req.json().catch(() => null);
  if (!isUuid(body?.sessionId)) return jsonError(400, "A valid sessionId is required.");
  const ok = await consumeDaily("voice").catch(() => false);
  return Response.json(ok ? { ok: true } : { ok: false, message: LIMIT_MESSAGE });
}
