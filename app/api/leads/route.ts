import { supabaseAdmin } from "@/lib/supabase/admin";
import { viewLead } from "@/lib/leads/redact";
import type { LeadRow } from "@/lib/leads/types";
import { isUuid, jsonError, limitByIp } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limited = limitByIp(req, "leads");
  if (limited) return limited;

  const sessionId = new URL(req.url).searchParams.get("session_id");
  const viewer = isUuid(sessionId) ? sessionId : null;

  const { data, error } = await supabaseAdmin()
    .from("leads")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return jsonError(500, "Could not load leads.");

  return Response.json({ leads: (data as LeadRow[]).map((row) => viewLead(row, viewer)) });
}
