import { config } from "dotenv";
config({ path: ".env.local" });

import { buildSystemPrompt } from "../lib/prompt";
import { VAPI_TOOLS } from "../lib/vapi/tools";

const API = "https://api.vapi.ai";

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} in .env.local first`);
  return v;
}

async function main() {
  const privateKey = need("VAPI_PRIVATE_KEY");
  const secret = need("VAPI_WEBHOOK_SECRET");
  const baseUrl = need("PUBLIC_BASE_URL").replace(/\/$/, "");
  if (baseUrl.includes("localhost")) {
    throw new Error("PUBLIC_BASE_URL must be reachable from the internet (a tunnel URL locally, the Vercel URL in production)");
  }
  const existingId = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;

  const assistant = {
    name: "Northwind Dental Assistant",
    firstMessage: "Hi, you've reached the Northwind Dental assistant. How can I help you today?",
    maxDurationSeconds: 180,
    // Callers go quiet while typing into the confirmation card; don't hang up on them.
    silenceTimeoutSeconds: 90,
    model: {
      provider: "openai",
      model: "gpt-4.1-mini",
      temperature: 0.3,
      messages: [{ role: "system", content: buildSystemPrompt({ channel: "voice" }) }],
      tools: VAPI_TOOLS,
    },
    transcriber: { provider: "deepgram", model: "nova-3", language: "en", numerals: true, smartFormat: true },
    voice: { provider: "vapi", voiceId: "Elliot" },
    server: { url: `${baseUrl}/api/vapi`, headers: { "x-vapi-secret": secret } },
    serverMessages: ["tool-calls", "end-of-call-report"],
    clientMessages: ["transcript", "speech-update", "status-update", "tool-calls"],
  };

  const res = await fetch(existingId ? `${API}/assistant/${existingId}` : `${API}/assistant`, {
    method: existingId ? "PATCH" : "POST",
    headers: { Authorization: `Bearer ${privateKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(assistant),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`Vapi API ${res.status}: ${JSON.stringify(data)}`);

  console.log(existingId ? "Updated assistant" : "Created assistant");
  console.log(`NEXT_PUBLIC_VAPI_ASSISTANT_ID=${data.id}`);
  console.log(`Webhook: ${assistant.server.url}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
