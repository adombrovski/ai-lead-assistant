import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  tool,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { chatModel } from "@/lib/ai/models";
import { buildSystemPrompt } from "@/lib/prompt";
import { searchKnowledge, type KnowledgeHit } from "@/lib/rag/search";
import { validateSaveLead } from "@/lib/leads/validate";
import { saveLead, updateTranscript } from "@/lib/leads/save";
import { consumeDaily, LIMIT_MESSAGE } from "@/lib/limits/daily-cap";
import { checkMessages, MAX_HISTORY, retrievalQuery, toTranscript } from "@/lib/chat/messages";
import { isUuid, jsonError, limitByIp } from "@/lib/http";

export const maxDuration = 30;

/** A one-off assistant message (used when the daily cap is reached). */
function staticReply(text: string): Response {
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id: "limit" });
      writer.write({ type: "text-delta", id: "limit", delta: text });
      writer.write({ type: "text-end", id: "limit" });
      writer.write({ type: "finish" });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export async function POST(req: Request) {
  const limited = limitByIp(req, "chat");
  if (limited) return limited;

  const body = await req.json().catch(() => null);
  const messages = body?.messages as UIMessage[] | undefined;
  const sessionId = body?.sessionId;
  const consent = body?.consent === true;
  // Checked against the clinic's list inside buildSystemPrompt.
  const bookedService = typeof body?.bookedService === "string" ? body.bookedService : undefined;

  if (!isUuid(sessionId)) return jsonError(400, "A valid sessionId is required.");
  const problem = checkMessages(messages);
  if (problem || !messages) return jsonError(400, problem ?? "Invalid request.");

  if (!(await consumeDaily("chat").catch(() => false))) return staticReply(LIMIT_MESSAGE);

  let knowledge: KnowledgeHit[] = [];
  try {
    knowledge = await searchKnowledge(retrievalQuery(messages), 6);
  } catch (err) {
    console.error(err);
  }

  const history = messages.slice(-MAX_HISTORY);

  const result = streamText({
    model: chatModel(),
    instructions: buildSystemPrompt({ channel: "chat", knowledge, bookedService }),
    messages: await convertToModelMessages(history),
    stopWhen: isStepCount(4),
    tools: {
      save_lead: tool({
        description:
          "Save the visitor's appointment or callback request for the clinic's front desk. Call once you know name, contact and service.",
        inputSchema: z.object({
          name: z.string().describe("Visitor's full name"),
          contact: z.string().describe("Phone number or email address"),
          service: z.string().describe("Service they need, e.g. whitening, check-up, implant"),
          urgency: z.enum(["emergency", "soon", "flexible"]).optional(),
          preferred_time: z.string().optional().describe("Preferred day/time in their words"),
          summary: z.string().optional().describe("One sentence summarising the request"),
        }),
        execute: async (args) => {
          // Consent is read from this request's checkbox state — never cached.
          const check = validateSaveLead(args, consent);
          if (!check.ok) return { saved: false, error: check.error, issues: check.issues };
          try {
            await saveLead(check.data, { source: "chat", sessionId, transcript: toTranscript(messages) });
            return { saved: true };
          } catch (err) {
            console.error(err);
            return { saved: false, error: "save_failed" };
          }
        },
      }),
    },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      onEnd: async ({ messages: all }) => {
        await updateTranscript(sessionId, "chat", toTranscript(all)).catch((err) => console.error(err));
      },
    }),
  });
}
