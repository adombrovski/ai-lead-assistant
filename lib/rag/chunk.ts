export type Chunk = { source: string; chunkIndex: number; content: string };

type ChunkOptions = { maxChars?: number; overlap?: number };

/** Splits a section into heading-led blocks; a heading starts a new section. */
function splitSections(markdown: string): string[] {
  const sections: string[] = [];
  let current: string[] = [];
  for (const line of markdown.split("\n")) {
    if (/^#{1,6}\s/.test(line) || /^#{1,6}$/.test(line)) {
      if (current.length) sections.push(current.join("\n"));
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length) sections.push(current.join("\n"));
  return sections;
}

function hasText(block: string): boolean {
  return block.replace(/^#{1,6}/gm, "").trim().length > 0;
}

function hardSplit(text: string, maxChars: number, overlap: number): string[] {
  const step = Math.max(1, maxChars - overlap);
  const parts: string[] = [];
  for (let start = 0; start < text.length; start += step) {
    parts.push(text.slice(start, start + maxChars));
    if (start + maxChars >= text.length) break;
  }
  return parts;
}

export function chunkMarkdown(markdown: string, source: string, opts: ChunkOptions = {}): Chunk[] {
  const maxChars = opts.maxChars ?? 800;
  const overlap = opts.overlap ?? 100;
  const pieces: string[] = [];

  for (const section of splitSections(markdown)) {
    if (!hasText(section)) continue;
    const paragraphs = section
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

    let buffer = "";
    const flush = () => {
      if (buffer && hasText(buffer)) pieces.push(buffer);
      buffer = "";
    };

    for (const paragraph of paragraphs) {
      if (paragraph.length > maxChars) {
        flush();
        pieces.push(...hardSplit(paragraph, maxChars, overlap));
        continue;
      }
      const candidate = buffer ? `${buffer}\n\n${paragraph}` : paragraph;
      if (candidate.length > maxChars) {
        flush();
        buffer = paragraph;
      } else {
        buffer = candidate;
      }
    }
    flush();
  }

  return pieces.map((content, chunkIndex) => ({ source, chunkIndex, content }));
}
