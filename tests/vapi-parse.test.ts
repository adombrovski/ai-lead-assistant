import { describe, expect, test } from "vitest";
import { extractCallId, extractSessionId, extractTranscript, parseToolCalls } from "@/lib/vapi/parse";

const SID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

describe("parseToolCalls", () => {
  test("arguments as an object", () => {
    const calls = parseToolCalls({
      toolCallList: [{ id: "t1", function: { name: "save_lead", arguments: { name: "Jane", consent: true } } }],
    });
    expect(calls).toEqual([{ id: "t1", name: "save_lead", args: { name: "Jane", consent: true } }]);
  });

  test("arguments as a JSON string", () => {
    const calls = parseToolCalls({
      toolCallList: [{ id: "t2", function: { name: "search_knowledge", arguments: '{"query":"prices"}' } }],
    });
    expect(calls[0].args).toEqual({ query: "prices" });
  });

  test("malformed JSON becomes empty args", () => {
    const calls = parseToolCalls({ toolCallList: [{ id: "t3", function: { name: "save_lead", arguments: "{oops" } }] });
    expect(calls[0].args).toEqual({});
  });

  test("falls back to toolCalls", () => {
    const calls = parseToolCalls({ toolCalls: [{ id: "t4", function: { name: "x", arguments: {} } }] });
    expect(calls.map((c) => c.id)).toEqual(["t4"]);
  });

  test("ignores entries without id or name, and non-objects", () => {
    expect(parseToolCalls({ toolCallList: [{ function: { name: "x" } }, { id: "y" }, null] })).toEqual([]);
    expect(parseToolCalls("nope")).toEqual([]);
  });
});

describe("extractSessionId", () => {
  test("from call.assistantOverrides.metadata", () => {
    expect(extractSessionId({ call: { assistantOverrides: { metadata: { session_id: SID } } } })).toBe(SID);
  });
  test("from call.metadata", () => {
    expect(extractSessionId({ call: { metadata: { session_id: SID } } })).toBe(SID);
  });
  test("from assistant.metadata", () => {
    expect(extractSessionId({ assistant: { metadata: { session_id: SID } } })).toBe(SID);
  });
  test("null when absent or not a UUID", () => {
    expect(extractSessionId({})).toBeNull();
    expect(extractSessionId({ call: { metadata: { session_id: "drop table" } } })).toBeNull();
  });
});

describe("extractCallId", () => {
  test("reads call.id", () => expect(extractCallId({ call: { id: "call-1" } })).toBe("call-1"));
  test("undefined when missing", () => expect(extractCallId({})).toBeUndefined());
});

describe("extractTranscript", () => {
  test("maps roles from artifact.messages and drops system/tool", () => {
    const transcript = extractTranscript({
      artifact: {
        messages: [
          { role: "system", message: "prompt" },
          { role: "bot", message: "Hi, how can I help?" },
          { role: "user", message: "Prices please" },
          { role: "tool_calls", toolCalls: [] },
          { role: "assistant", message: "Sure." },
        ],
      },
    });
    expect(transcript).toEqual([
      { role: "assistant", content: "Hi, how can I help?" },
      { role: "user", content: "Prices please" },
      { role: "assistant", content: "Sure." },
    ]);
  });

  test("falls back to top-level messages and skips empty text", () => {
    expect(extractTranscript({ messages: [{ role: "user", message: "  " }, { role: "user", message: "hi" }] })).toEqual([
      { role: "user", content: "hi" },
    ]);
  });
});
