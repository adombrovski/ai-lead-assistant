import { supabaseAdmin } from "@/lib/supabase/admin";
import { viewLead } from "@/lib/leads/redact";
import type { LeadRow } from "@/lib/leads/types";
import { sortByLastActivity } from "@/lib/leads/order";
import { jsonError, limitByIp, sessionFromHeader } from "@/lib/http";

export async function GET(req: Request) {
  const limited = limitByIp(req, "leads");
  if (limited) return limited;

  const viewer = sessionFromHeader(req);

  const { data, error } = await supabaseAdmin()
    .from("leads")
    .select("*")
    .order("updated_at", { ascending: false, nullsFirst: false })
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return jsonError(500, "Could not load leads.");

  return Response.json({ leads: sortByLastActivity(data as LeadRow[]).map((row) => viewLead(row, viewer)) });
}
