import { supabaseAdmin } from "@/lib/supabase/admin";
import { broadcastLeadChange } from "@/lib/leads/notify";
import { isUuid, jsonError, limitByIp } from "@/lib/http";

export async function POST(req: Request) {
  const limited = limitByIp(req, "delete");
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const sessionId = body?.session_id;
  if (!isUuid(sessionId)) return jsonError(400, "A valid session_id is required.");

  const { data, error } = await supabaseAdmin().from("leads").delete().eq("session_id", sessionId).select("id");
  if (error) return jsonError(500, "Could not delete data.");

  for (const lead of data ?? []) await broadcastLeadChange(lead.id);
  return Response.json({ deleted: data?.length ?? 0 });
}
