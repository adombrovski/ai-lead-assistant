import "server-only";
import { embed } from "ai";
import { embeddingModel } from "@/lib/ai/models";
import { supabaseAdmin } from "@/lib/supabase/admin";

export type KnowledgeHit = { source: string; content: string; similarity: number };

// Tuned on the seed knowledge base: on-topic questions score 0.4–0.7, off-topic ~0.2.
export const MIN_SIMILARITY = 0.25;

export async function embedQuery(text: string): Promise<number[]> {
  const { embedding } = await embed({ model: embeddingModel(), value: text });
  return embedding;
}

export async function searchKnowledge(query: string, k = 5): Promise<KnowledgeHit[]> {
  const embedding = await embedQuery(query);
  const { data, error } = await supabaseAdmin().rpc("match_documents", {
    query_embedding: embedding,
    match_count: k,
    min_similarity: MIN_SIMILARITY,
  });
  if (error) throw new Error(`Knowledge search failed: ${error.message}`);
  return (data ?? []).map((row: { source: string; content: string; similarity: number }) => ({
    source: row.source,
    content: row.content,
    similarity: row.similarity,
  }));
}
