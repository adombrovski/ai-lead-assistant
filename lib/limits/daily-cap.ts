import "server-only";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const DAILY_CAPS = { chat: 300, voice: 20 } as const;
export const LIMIT_MESSAGE = "The demo has reached today's limit, please try again tomorrow.";

/** Atomically counts one use; false when today's cap is reached. */
export async function consumeDaily(kind: "chat" | "voice"): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("increment_usage", { kind, max_count: DAILY_CAPS[kind] });
  if (error) throw new Error(`Daily cap check failed: ${error.message}`);
  return data === true;
}
