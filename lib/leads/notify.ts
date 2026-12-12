import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const LEADS_CHANNEL = "leads";
export const LEADS_EVENT = "change";

/** Tells dashboards to refetch. Carries only the lead id — never personal data. */
export async function broadcastLeadChange(leadId: string): Promise<void> {
  const result = await supabaseAdmin().channel(LEADS_CHANNEL).httpSend(LEADS_EVENT, { lead_id: leadId });
  if (!result.success) console.error("Lead broadcast failed", result.status, result.error);
}
