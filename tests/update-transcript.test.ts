import { describe, expect, test, vi } from "vitest";

const from = vi.fn();
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => ({ from }) }));
vi.mock("@/lib/leads/notify", () => ({ broadcastLeadChange: vi.fn() }));

describe("updateTranscript", () => {
  test("an empty transcript (e.g. a silent call) never wipes the saved one", async () => {
    const { updateTranscript } = await import("@/lib/leads/save");
    await updateTranscript("aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "voice", []);
    expect(from).not.toHaveBeenCalled();
  });
});
