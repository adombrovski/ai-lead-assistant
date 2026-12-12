import { isUuid } from "@/lib/http";
import type { TranscriptMessage } from "@/lib/leads/types";

export type VapiToolCall = { id: string; name: string; args: Record<string, unknown> };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const get = (v: unknown, ...path: string[]): unknown =>
  path.reduce<unknown>((acc, key) => (isObj(acc) ? acc[key] : undefined), v);

function parseArgs(raw: unknown): Record<string, unknown> {
  if (isObj(raw)) return raw;
  if (typeof raw === "string") {
    try {
      const parsed = JSON.parse(raw);
      return isObj(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

export function parseToolCalls(message: unknown): VapiToolCall[] {
  const list = get(message, "toolCallList") ?? get(message, "toolCalls");
  if (!Array.isArray(list)) return [];
  return list.flatMap((entry) => {
    const id = get(entry, "id");
    const name = get(entry, "function", "name");
    if (typeof id !== "string" || typeof name !== "string") return [];
    return [{ id, name, args: parseArgs(get(entry, "function", "arguments")) }];
  });
}

export function extractSessionId(message: unknown): string | null {
  const candidates = [
    get(message, "call", "assistantOverrides", "metadata", "session_id"),
    get(message, "call", "metadata", "session_id"),
    get(message, "assistant", "metadata", "session_id"),
  ];
  return (candidates.find(isUuid) as string | undefined) ?? null;
}

/** The call ticket from /api/voice/start, passed by the browser in the call's metadata. */
export function extractTicket(message: unknown): string | null {
  const candidates = [
    get(message, "call", "assistantOverrides", "metadata", "ticket"),
    get(message, "call", "metadata", "ticket"),
  ];
  const found = candidates.find((c) => typeof c === "string" && c.length <= 200);
  return typeof found === "string" ? found : null;
}

export function extractCallId(message: unknown): string | undefined {
  const id = get(message, "call", "id");
  return typeof id === "string" ? id : undefined;
}

export function extractTranscript(message: unknown): TranscriptMessage[] {
  const list = get(message, "artifact", "messages") ?? get(message, "messages");
  if (!Array.isArray(list)) return [];
  return list.flatMap((m): TranscriptMessage[] => {
    const role = get(m, "role");
    const text = get(m, "message");
    if (typeof text !== "string" || !text.trim()) return [];
    if (role === "user") return [{ role: "user", content: text.trim() }];
    if (role === "bot" || role === "assistant") return [{ role: "assistant", content: text.trim() }];
    return [];
  });
}
