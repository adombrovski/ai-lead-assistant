import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env.server";
import { searchKnowledge } from "@/lib/rag/search";
import { knowledgeToolResult } from "@/lib/prompt";
import { verifyTicket } from "@/lib/voice/ticket";
import { validateSaveLead } from "@/lib/leads/validate";
import { saveLead, updateTranscript } from "@/lib/leads/save";
import { showDetailsResult } from "@/lib/vapi/showDetails";
import { extractCallId, extractSessionId, extractTicket, extractTranscript, parseToolCalls, type VapiToolCall } from "@/lib/vapi/parse";

export const maxDuration = 30;

function validSecret(req: Request): boolean {
  const given = Buffer.from(req.headers.get("x-vapi-secret") ?? "");
  const expected = Buffer.from(env.vapiWebhookSecret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** True for calls started through /api/voice/start, which enforces the daily call cap. */
function startedThroughGate(message: unknown): boolean {
  return verifyTicket(extractTicket(message), extractSessionId(message), env.vapiWebhookSecret);
}

const NOT_FROM_SITE =
  "This call was not started from the clinic website, so no clinic information or requests are available on it. Tell the caller to start the call from the website, and end the call.";

async function runTool(call: VapiToolCall, message: unknown): Promise<string> {
  if (call.name === "search_knowledge") {
    const query = typeof call.args.query === "string" ? call.args.query.slice(0, 500) : "";
    if (!query) return "No question given.";
    const hits = await searchKnowledge(query, 4);
    return knowledgeToolResult(hits);
  }

  if (call.name === "show_details") return showDetailsResult(call.args);

  if (call.name === "save_lead") {
    const sessionId = extractSessionId(message);
    if (!sessionId) return JSON.stringify({ saved: false, error: "missing_session" });
    const check = validateSaveLead(call.args, call.args.consent === true);
    if (!check.ok) return JSON.stringify({ saved: false, error: check.error, issues: check.issues });
    await saveLead(check.data, { source: "voice", sessionId, transcript: [], vapiCallId: extractCallId(message) });
    return JSON.stringify({ saved: true });
  }

  return JSON.stringify({ error: "unknown_tool" });
}

export async function POST(req: Request) {
  if (!validSecret(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const message = body?.message;
  const type = message?.type;

  if (type === "tool-calls") {
    const calls = parseToolCalls(message);
    if (!startedThroughGate(message)) {
      return Response.json({ results: calls.map((call) => ({ toolCallId: call.id, result: NOT_FROM_SITE })) });
    }
    const results = await Promise.all(
      calls.map(async (call) => {
        try {
          return { toolCallId: call.id, result: await runTool(call, message) };
        } catch (err) {
          console.error("Vapi tool failed", call.name, err);
          return { toolCallId: call.id, result: JSON.stringify({ error: "tool_failed" }) };
        }
      }),
    );
    return Response.json({ results });
  }

  if (type === "end-of-call-report") {
    const sessionId = extractSessionId(message);
    if (sessionId && startedThroughGate(message)) {
      await updateTranscript(sessionId, "voice", extractTranscript(message)).catch((err) => console.error(err));
    }
  }

  return Response.json({});
}
