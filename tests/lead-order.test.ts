import { describe, expect, test } from "vitest";
import { lastActivity, sortByLastActivity } from "@/lib/leads/order";

const lead = (id: string, created_at: string, updated_at: string | null) => ({ id, created_at, updated_at });

describe("dashboard order", () => {
  test("a request updated by a later call or message moves to the top", () => {
    const rows = [
      lead("new-chat", "2026-12-12T10:51:00Z", null),
      lead("old-voice", "2026-12-12T09:00:00Z", "2026-12-12T20:02:11Z"),
    ];
    expect(sortByLastActivity(rows).map((r) => r.id)).toEqual(["old-voice", "new-chat"]);
  });

  test("a request never updated counts from when it was created", () => {
    expect(lastActivity(lead("a", "2026-12-12T10:00:00Z", null))).toBe("2026-12-12T10:00:00Z");
    const rows = [lead("older", "2026-12-12T08:00:00Z", null), lead("newer", "2026-12-12T11:00:00Z", null)];
    expect(sortByLastActivity(rows).map((r) => r.id)).toEqual(["newer", "older"]);
  });

  test("timestamps in different formats compare as times, not text", () => {
    const rows = [
      lead("z", "2026-12-12T14:00:04.498699+00:00", null),
      lead("ms", "2026-12-12T14:00:05.1Z", null),
    ];
    expect(sortByLastActivity(rows).map((r) => r.id)).toEqual(["ms", "z"]);
  });

  test("doesn't change the input", () => {
    const rows = [lead("a", "2026-12-12T08:00:00Z", null), lead("b", "2026-12-12T09:00:00Z", null)];
    sortByLastActivity(rows);
    expect(rows.map((r) => r.id)).toEqual(["a", "b"]);
  });
});
