import { clientIp, rateLimit } from "@/lib/limits/rate-limit";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

export function jsonError(status: number, error: string, headers?: HeadersInit): Response {
  return Response.json({ error }, { status, headers });
}

/** Returns a 429 response when the caller's IP is over the limit for this route, else null. */
export function limitByIp(req: Request, route: string): Response | null {
  const { ok, retryAfterMs } = rateLimit(`${route}:${clientIp(req)}`);
  if (ok) return null;
  return jsonError(429, "Too many requests, please slow down.", {
    "Retry-After": String(Math.ceil(retryAfterMs / 1000)),
  });
}
