import { describe, expect, test } from "vitest";
import { chunkMarkdown } from "@/lib/rag/chunk";

const longParagraph = Array.from({ length: 40 }, (_, i) => `Sentence number ${i} about dental care.`).join(" ");

describe("chunkMarkdown", () => {
  test("splits on headings", () => {
    const chunks = chunkMarkdown("## A\ntext a\n## B\ntext b", "services.md");
    expect(chunks).toHaveLength(2);
    expect(chunks[0].content.startsWith("## A")).toBe(true);
    expect(chunks[1].content.startsWith("## B")).toBe(true);
    expect(chunks.map((c) => c.chunkIndex)).toEqual([0, 1]);
    expect(chunks.every((c) => c.source === "services.md")).toBe(true);
  });

  test("respects maxChars", () => {
    expect(longParagraph.length).toBeGreaterThan(1500);
    const chunks = chunkMarkdown(longParagraph, "long.md", { maxChars: 800 });
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks.every((c) => c.content.length <= 800)).toBe(true);
  });

  test("consecutive chunks of a long paragraph overlap", () => {
    const chunks = chunkMarkdown(longParagraph, "long.md", { maxChars: 800, overlap: 100 });
    for (let i = 1; i < chunks.length; i++) {
      const tail = chunks[i - 1].content.slice(-50);
      expect(chunks[i].content).toContain(tail);
    }
  });

  test("drops empty sections", () => {
    expect(chunkMarkdown("\n\n## \n\n", "empty.md")).toEqual([]);
  });

  test("keeps the heading with its paragraphs when they fit", () => {
    const chunks = chunkMarkdown("# Hours\n\nMon–Fri 8–18.\n\nSat 9–13.", "hours.md");
    expect(chunks).toHaveLength(1);
    expect(chunks[0].content).toContain("# Hours");
    expect(chunks[0].content).toContain("Sat 9–13.");
  });
});
