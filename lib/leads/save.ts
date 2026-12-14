import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { broadcastLeadChange } from "@/lib/leads/notify";
import { draftFollowup } from "@/lib/leads/followup";
import { scoreLead, type LeadScore } from "@/lib/leads/score";
import type { LeadRow, LeadSource, ScoreLabel, TranscriptMessage } from "@/lib/leads/types";
import type { SaveLeadInput } from "@/lib/leads/validate";

export type SaveLeadContext = {
  source: LeadSource;
  sessionId: string;
  transcript: TranscriptMessage[];
  vapiCallId?: string;
  /** Leave the stored transcript as it is (a request from the booking form has none of its own). */
  keepTranscript?: boolean;
};

export type SaveLeadDeps = {
  upsert(row: Partial<LeadRow>): Promise<LeadRow>;
  update(id: string, patch: Partial<LeadRow>): Promise<void>;
  score(input: SaveLeadInput): Promise<LeadScore>;
  followup(input: SaveLeadInput): Promise<string>;
  notify(leadId: string): Promise<void>;
};

const defaultDeps: SaveLeadDeps = {
  async upsert(row) {
    const { data, error } = await supabaseAdmin()
      .from("leads")
      .upsert(row, { onConflict: "session_id,source" })
      .select()
      .single();
    if (error) throw new Error(`Saving lead failed: ${error.message}`);
    return data as LeadRow;
  },
  async update(id, patch) {
    const { error } = await supabaseAdmin().from("leads").update(patch).eq("id", id);
    if (error) throw new Error(`Updating lead failed: ${error.message}`);
  },
  score: scoreLead,
  followup: draftFollowup,
  notify: broadcastLeadChange,
};

/** Stores the request and scores it; the reply waits for both. */
export async function saveLead(
  input: SaveLeadInput,
  ctx: SaveLeadContext,
  deps: SaveLeadDeps = defaultDeps,
): Promise<{ id: string; label: ScoreLabel | null }> {
  const saved = await storeLead(input, ctx, deps);
  return scoreStoredLead(saved.id, input, deps);
}

/** Stores the request with no model call, so it can be confirmed at once. */
export async function storeLead(
  input: SaveLeadInput,
  ctx: SaveLeadContext,
  deps: Pick<SaveLeadDeps, "upsert"> = defaultDeps,
): Promise<LeadRow> {
  const row: Partial<LeadRow> = {
    session_id: ctx.sessionId,
    source: ctx.source,
    consent: true,
    name: input.name,
    contact: input.contact,
    service: input.service,
    urgency: input.urgency,
    preferred_time: input.preferred_time ?? null,
    summary: input.summary ?? null,
    updated_at: new Date().toISOString(),
  };
  if (ctx.vapiCallId) row.vapi_call_id = ctx.vapiCallId;
  // Voice transcripts arrive later with the end-of-call report; don't wipe one that is already there.
  if (!ctx.keepTranscript && (ctx.source === "chat" || ctx.transcript.length > 0)) row.transcript = ctx.transcript;

  return deps.upsert(row);
}

/** Scores a stored request, drafts a reply for a hot one and tells the dashboard. */
export async function scoreStoredLead(
  id: string,
  input: SaveLeadInput,
  deps: Omit<SaveLeadDeps, "upsert"> = defaultDeps,
): Promise<{ id: string; label: ScoreLabel | null }> {
  let score: LeadScore | null = null;
  try {
    score = await deps.score(input);
  } catch (err) {
    console.error("Lead scoring failed", err);
  }

  // A failed (re-)score changes nothing: an updated request keeps its previous score and draft.
  if (score) {
    const patch: Partial<LeadRow> = { score: score.score, label: score.label, reason: score.reason };
    if (score.label === "hot") {
      try {
        patch.followup_draft = await deps.followup(input);
      } catch (err) {
        // Keep the previous draft rather than wiping it.
        console.error("Follow-up draft failed", err);
      }
    } else {
      patch.followup_draft = null; // Drafts are only for hot requests.
    }
    try {
      await deps.update(id, patch);
    } catch (err) {
      console.error("Storing lead score failed", err);
    }
  }

  await deps.notify(id).catch((err) => console.error("Lead notify failed", err));
  return { id, label: score?.label ?? null };
}

/** Keeps a saved lead's transcript current. No-op when the session has no lead for this source. */
export async function updateTranscript(
  sessionId: string,
  source: LeadSource,
  transcript: TranscriptMessage[],
): Promise<void> {
  // A silent or failed call reports an empty transcript; keep the one already saved.
  if (transcript.length === 0) return;
  const { data, error } = await supabaseAdmin()
    .from("leads")
    .update({ transcript, updated_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .eq("source", source)
    .select("id");
  if (error) throw new Error(`Updating transcript failed: ${error.message}`);
  for (const lead of data ?? []) await broadcastLeadChange(lead.id);
}
