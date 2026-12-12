import { openai } from "@ai-sdk/openai";

// Direct OpenAI provider (reads OPENAI_API_KEY); no gateway string ids.
export const chatModel = () => openai("gpt-4.1-mini");
export const embeddingModel = () => openai.embeddingModel("text-embedding-3-small");
