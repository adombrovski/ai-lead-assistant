import type { TranscriptMessage } from "@/lib/leads/types";

export const MAX_MESSAGE_CHARS = 1000;
export const MAX_HISTORY = 20;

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

/** Returns an error message for an unacceptable request, or null if fine. */
export function checkMessages(messages: unknown): string | null {
  if (!Array.isArray(messages) || messages.length === 0) return "messages must be a non-empty array";
  for (const m of messages as LooseMessage[]) {
    if (m?.role !== "user" && m?.role !== "assistant") return "unsupported message role";
    if (m.role === "user" && textOf(m).length > MAX_MESSAGE_CHARS) {
      return `messages are limited to ${MAX_MESSAGE_CHARS} characters`;
    }
  }
  const last = messages[messages.length - 1] as LooseMessage;
  if (last.role !== "user" || !textOf(last).trim()) return "the last message is empty";
  return null;
}
