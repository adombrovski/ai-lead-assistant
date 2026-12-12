import { config } from "dotenv";
config({ path: ".env.local" });

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { embedMany } from "ai";
import { createClient } from "@supabase/supabase-js";
import { chunkMarkdown, type Chunk } from "../lib/rag/chunk";
import { embeddingModel } from "../lib/ai/models";

async function main() {
  const dir = path.join(process.cwd(), "knowledge");
  const files = (await readdir(dir)).filter((f) => f.endsWith(".md")).sort();
  const chunks: Chunk[] = [];
  for (const file of files) {
    chunks.push(...chunkMarkdown(await readFile(path.join(dir, file), "utf8"), file));
  }
  console.log(`Chunked ${files.length} files into ${chunks.length} chunks`);

  const { embeddings, usage } = await embedMany({
    model: embeddingModel(),
    values: chunks.map((c) => c.content),
  });
  console.log(`Embedded (${usage.tokens} tokens)`);

  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const del = await supabase.from("documents").delete().gte("id", 0);
  if (del.error) throw del.error;

  const rows = chunks.map((c, i) => ({
    source: c.source,
    chunk_index: c.chunkIndex,
    content: c.content,
    embedding: embeddings[i],
  }));
  const ins = await supabase.from("documents").insert(rows);
  if (ins.error) throw ins.error;
  console.log(`Stored ${rows.length} chunks in documents`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
