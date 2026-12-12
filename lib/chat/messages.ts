import type { TranscriptMessage } from "@/lib/leads/types";

export const MAX_MESSAGE_CHARS = 1000;
export const MAX_HISTORY = 20;
export const MAX_MESSAGES = 40;
export const MAX_ASSISTANT_CHARS = 4000;
const ALLOWED_PARTS = new Set(["text", "step-start", "reasoning", "tool-save_lead"]);

type Part = { type?: string; text?: string };
type LooseMessage = { role?: string; parts?: Part[] };

function textOf(message: LooseMessage): string {
  return (message.parts ?? [])
    .filter((p) => p?.type === "text" && typeof p.text === "string")
    .map((p) => p.text as string)
    .join("\n");
}

export function toTranscript(messages: LooseMessage[]): TranscriptMessage[] {
  return messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role as TranscriptMessage["role"], content: textOf(m).trim() }))
    .filter((m) => m.content.length > 0);
}

export function lastUserText(messages: LooseMessage[]): string {
  const last = [...messages].reverse().find((m) => m.role === "user");
  return last ? textOf(last).trim() : "";
}

/** Search query for the knowledge base: the last two user messages, so follow-ups keep their context. */
export function retrievalQuery(messages: LooseMessage[]): string {
  return messages
    .filter((m) => m.role === "user")
    .slice(-2)
    .map((m) => textOf(m).trim())
    .filter(Boolean)
    .join("\n");
}

/** Returns an error message for an unacceptable request, or null if fine. */
export function checkMessages(messages: unknown): string | null {
  if (!Array.isArray(messages) || messages.length === 0) return "messages must be a non-empty array";
  if (messages.length > MAX_MESSAGES) return `conversations are limited to ${MAX_MESSAGES} messages`;
  for (const m of messages as LooseMessage[]) {
    if (m?.role !== "user" && m?.role !== "assistant") return "unsupported message role";
    if (!Array.isArray(m.parts) || m.parts.some((p) => !ALLOWED_PARTS.has(String(p?.type)))) {
      return "unsupported message part";
    }
    if (m.role === "assistant" && textOf(m).length > MAX_ASSISTANT_CHARS) {
      return `assistant messages are limited to ${MAX_ASSISTANT_CHARS} characters`;
    }
    if (m.role === "user" && textOf(m).length > MAX_MESSAGE_CHARS) {
      return `messages are limited to ${MAX_MESSAGE_CHARS} characters`;
    }
  }
  const last = messages[messages.length - 1] as LooseMessage;
  if (last.role !== "user" || !textOf(last).trim()) return "the last message is empty";
  return null;
}
