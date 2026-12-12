import { describe, expect, test } from "vitest";
import { appendCaption, buildTimeline, MAX_CAPTIONS } from "@/lib/voice/timeline";

describe("appendCaption", () => {
  test("adds a trimmed caption", () => {
    expect(appendCaption([], { role: "user", text: "  hi  " })).toEqual([{ role: "user", text: "hi" }]);
  });
  test("drops an exact repeat of the last caption", () => {
    const list = [{ role: "assistant" as const, text: "Hello" }];
    expect(appendCaption(list, { role: "assistant", text: "Hello" })).toBe(list);
  });
  test("ignores empty text", () => {
    const list = [{ role: "user" as const, text: "a" }];
    expect(appendCaption(list, { role: "user", text: "   " })).toBe(list);
  });
  test("keeps at most MAX_CAPTIONS", () => {
    let list: { role: "user"; text: string }[] = [];
    for (let i = 0; i < MAX_CAPTIONS + 5; i++) list = appendCaption(list, { role: "user", text: `m${i}` }) as typeof list;
    expect(list).toHaveLength(MAX_CAPTIONS);
    expect(list[list.length - 1].text).toBe(`m${MAX_CAPTIONS + 4}`);
  });
});

describe("buildTimeline", () => {
  test("calls appear after the chat messages that came before them", () => {
    const calls = [{ id: 1, at: 0 }, { id: 2, at: 2 }];
    expect(buildTimeline(3, calls)).toEqual([
      { kind: "call", id: 1 },
      { kind: "message", index: 0 },
      { kind: "message", index: 1 },
      { kind: "call", id: 2 },
      { kind: "message", index: 2 },
    ]);
  });
  test("a call started after the last message goes at the end", () => {
    expect(buildTimeline(1, [{ id: 7, at: 1 }])).toEqual([
      { kind: "message", index: 0 },
      { kind: "call", id: 7 },
    ]);
  });
  test("no messages, no calls", () => {
    expect(buildTimeline(0, [])).toEqual([]);
  });
});
