export type Urgency = "emergency" | "soon" | "flexible";
export type LeadSource = "chat" | "voice";
export type ScoreLabel = "hot" | "warm" | "cold";
export type TranscriptMessage = { role: "user" | "assistant"; content: string };

/** Row shape of public.leads (SPEC §7). */
export type LeadRow = {
  id: string;
  created_at: string;
  updated_at: string | null;
  session_id: string;
  source: LeadSource;
  vapi_call_id: string | null;
  name: string | null;
  contact: string | null;
  service: string | null;
  urgency: Urgency | null;
  preferred_time: string | null;
  summary: string | null;
  consent: boolean;
  score: number | null;
  label: ScoreLabel | null;
  reason: string | null;
  followup_draft: string | null;
  transcript: TranscriptMessage[];
};

/** What the dashboard receives: internal fields removed, PII redacted unless it's the viewer's own lead. */
export type LeadView = Omit<LeadRow, "session_id" | "consent" | "vapi_call_id"> & { isMine: boolean };
