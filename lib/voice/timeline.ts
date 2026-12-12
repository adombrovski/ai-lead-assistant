export type Caption = { role: "user" | "assistant"; text: string };
export type TimelineItem = { kind: "message"; index: number } | { kind: "call"; id: number };

export const MAX_CAPTIONS = 100;

/** Adds a final transcript line, skipping blanks and exact repeats of the previous line. */
export function appendCaption(list: Caption[], caption: Caption): Caption[] {
  const text = caption.text.trim();
  if (!text) return list;
  const last = list[list.length - 1];
  if (last && last.role === caption.role && last.text === text) return list;
  return [...list, { role: caption.role, text }].slice(-MAX_CAPTIONS);
}

/** Interleaves chat messages and voice calls: a call sits after the `at` messages sent before it started. */
export function buildTimeline(messageCount: number, calls: { id: number; at: number }[]): TimelineItem[] {
  const items: TimelineItem[] = [];
  for (let i = 0; i <= messageCount; i++) {
    for (const call of calls) if (call.at === i) items.push({ kind: "call", id: call.id });
    if (i < messageCount) items.push({ kind: "message", index: i });
  }
  return items;
}
