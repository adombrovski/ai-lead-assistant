import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A call ticket proves a voice call went through /api/voice/start (and its
 * daily cap). The browser passes it in the call's metadata; the Vapi webhook
 * runs tools only for calls that carry a valid one. Covers connecting plus
 * the assistant's 3-minute maximum call length, with room to spare.
 */
export const TICKET_TTL_MS = 10 * 60 * 1000;

const sign = (sessionId: string, exp: string, secret: string) =>
  createHmac("sha256", secret)
    .update(`voice-ticket:${sessionId}:${exp}`)
    .digest("base64url");

export function issueTicket(
  sessionId: string,
  secret: string,
  now = Date.now(),
): string {
  const exp = String(now + TICKET_TTL_MS);
  return `${exp}.${sign(sessionId, exp, secret)}`;
}

export function verifyTicket(
  ticket: unknown,
  sessionId: string | null,
  secret: string,
  now = Date.now(),
): boolean {
  if (typeof ticket !== "string" || !sessionId) return false;
  const parts = ticket.split(".");
  if (parts.length !== 2 || !/^\d{1,15}$/.test(parts[0])) return false;
  const [exp, sig] = parts;
  if (Number(exp) < now) return false;
  const given = Buffer.from(sig);
  const expected = Buffer.from(sign(sessionId, exp, secret));
  return given.length === expected.length && timingSafeEqual(given, expected);
}
