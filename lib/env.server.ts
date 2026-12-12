import "server-only";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

/** Server-only configuration. Never import this from a client component. */
export const env = {
  get openaiApiKey() {
    return required("OPENAI_API_KEY");
  },
  get supabaseUrl() {
    return required("NEXT_PUBLIC_SUPABASE_URL");
  },
  get supabaseServiceRoleKey() {
    return required("SUPABASE_SERVICE_ROLE_KEY");
  },
  get vapiPrivateKey() {
    return required("VAPI_PRIVATE_KEY");
  },
  get vapiWebhookSecret() {
    return required("VAPI_WEBHOOK_SECRET");
  },
  get publicBaseUrl() {
    return required("PUBLIC_BASE_URL");
  },
};
