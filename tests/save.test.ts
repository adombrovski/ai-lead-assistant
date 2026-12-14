import { beforeEach, describe, expect, test, vi } from "vitest";
import { saveLead, scoreStoredLead, storeLead, type SaveLeadDeps } from "@/lib/leads/save";
import type { LeadRow } from "@/lib/leads/types";
import type { SaveLeadInput } from "@/lib/leads/validate";

const input: SaveLeadInput = {
  name: "Jane Doe",
  contact: "jane@mail.com",
  service: "Whitening",
  urgency: "soon",
  preferred_time: "Tuesday",
  summary: "Wants whitening",
};
const ctx = {
  source: "chat" as const,
  sessionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  transcript: [{ role: "user" as const, content: "hi" }],
};

function makeDeps(overrides: Partial<SaveLeadDeps> = {}) {
  const upserted: Partial<LeadRow>[] = [];
  const updated: Partial<LeadRow>[] = [];
  const deps: SaveLeadDeps = {
    upsert: vi.fn(async (row) => {
      upserted.push(row);
      return { id: "lead-1", ...row } as LeadRow;
    }),
    update: vi.fn(async (_id, patch) => {
      updated.push(patch);
    }),
    score: vi.fn(async () => ({ score: 82, label: "hot" as const, reason: "Specific and soon" })),
    followup: vi.fn(async () => "Hi Jane, ..."),
    notify: vi.fn(async () => {}),
    ...overrides,
  };
  return { deps, upserted, updated };
}

describe("saveLead", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));

  test("saves with consent, scores, drafts follow-up for hot, notifies", async () => {
    const { deps, upserted, updated } = makeDeps();
    const result = await saveLead(input, ctx, deps);
    expect(result).toEqual({ id: "lead-1", label: "hot" });
    expect(upserted[0]).toMatchObject({
      consent: true,
      source: "chat",
      session_id: ctx.sessionId,
      name: "Jane Doe",
      transcript: ctx.transcript,
    });
    expect(deps.followup).toHaveBeenCalledTimes(1);
    expect(updated.at(-1)).toMatchObject({ score: 82, label: "hot", followup_draft: "Hi Jane, ..." });
    expect(deps.notify).toHaveBeenCalledWith("lead-1");
  });

  test("warm lead gets no follow-up draft", async () => {
    const { deps, updated } = makeDeps({ score: vi.fn(async () => ({ score: 55, label: "warm" as const, reason: "ok" })) });
    const result = await saveLead(input, ctx, deps);
    expect(result.label).toBe("warm");
    expect(deps.followup).not.toHaveBeenCalled();
    expect(updated.at(-1)).toMatchObject({ followup_draft: null });
  });

  test("scoring failure keeps the lead unscored", async () => {
    const { deps, upserted } = makeDeps({ score: vi.fn(async () => Promise.reject(new Error("OpenAI down"))) });
    const result = await saveLead(input, ctx, deps);
    expect(result).toEqual({ id: "lead-1", label: null });
    expect(upserted).toHaveLength(1);
    expect(deps.followup).not.toHaveBeenCalled();
    expect(deps.notify).toHaveBeenCalledWith("lead-1");
  });

  test("a failed re-score keeps the previous score, reason and draft", async () => {
    const { deps, upserted } = makeDeps({ score: vi.fn(async () => Promise.reject(new Error("OpenAI down"))) });
    await saveLead(input, ctx, deps);
    expect(deps.update).not.toHaveBeenCalled();
    for (const key of ["score", "label", "reason", "followup_draft"]) expect(upserted[0]).not.toHaveProperty(key);
  });

  test("follow-up failure keeps the score", async () => {
    const { deps, updated } = makeDeps({ followup: vi.fn(async () => Promise.reject(new Error("timeout"))) });
    const result = await saveLead(input, ctx, deps);
    expect(result.label).toBe("hot");
    expect(updated.at(-1)).toMatchObject({ score: 82, label: "hot" });
    // The previous draft stays rather than being wiped by a failed retry.
    expect(updated.at(-1)).not.toHaveProperty("followup_draft");
  });

  test("passes the Vapi call id for voice leads", async () => {
    const { deps, upserted } = makeDeps();
    await saveLead(input, { ...ctx, source: "voice", transcript: [], vapiCallId: "call-9" }, deps);
    expect(upserted[0]).toMatchObject({ source: "voice", vapi_call_id: "call-9" });
  });

  test("a request from the booking form keeps the chat transcript already stored", async () => {
    const { deps, upserted } = makeDeps();
    await saveLead(input, { ...ctx, transcript: [], keepTranscript: true }, deps);
    expect("transcript" in upserted[0]).toBe(false);
    expect(upserted[0].source).toBe("chat");
  });

  test("a voice lead does not overwrite a transcript already attached to the call", async () => {
    const { deps, upserted } = makeDeps();
    await saveLead(input, { ...ctx, source: "voice", transcript: [], vapiCallId: "call-9" }, deps);
    expect("transcript" in upserted[0]).toBe(false);
  });
});

describe("storing a request now and scoring it after the reply", () => {
  beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => {}));

  test("storeLead stores the request without calling the model", async () => {
    const { deps, upserted } = makeDeps();
    const saved = await storeLead(input, { ...ctx, transcript: [], keepTranscript: true }, deps);
    expect(saved.id).toBe("lead-1");
    expect(upserted[0]).toMatchObject({ name: "Jane Doe", consent: true });
    expect(deps.score).not.toHaveBeenCalled();
    expect(deps.notify).not.toHaveBeenCalled();
  });

  test("scoreStoredLead scores the stored request, drafts a reply for a hot one and tells the dashboard", async () => {
    const { deps, updated } = makeDeps();
    const result = await scoreStoredLead("lead-7", input, deps);
    expect(result).toEqual({ id: "lead-7", label: "hot" });
    expect(updated[0]).toMatchObject({ score: 82, label: "hot", followup_draft: "Hi Jane, ..." });
    expect(deps.update).toHaveBeenCalledWith("lead-7", expect.anything());
    expect(deps.notify).toHaveBeenCalledWith("lead-7");
  });
});
