/** A chat reply split into plain text and links, rendered as React elements (never as HTML). */
export type Segment = { type: "text"; text: string } | { type: "link"; text: string; href: string };

// [text](https://…) as the model sometimes writes it; plain web addresses; email addresses.
// Only http(s) and mailto ever become links.
const LINK_RE = new RegExp(
  [
    String.raw`\[([^\]\n]{1,200})\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)`,
    String.raw`((?:https?:\/\/|www\.)[^\s<>"]+)`,
    String.raw`([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})`,
  ].join("|"),
  "g",
);

/** Drops sentence punctuation and an unmatched ")" from the end of a bare address. */
function trimUrl(url: string): string {
  let out = url;
  for (;;) {
    if (/[.,;:!?'"]$/.test(out)) out = out.slice(0, -1);
    else if (out.endsWith(")") && (out.match(/\(/g)?.length ?? 0) < (out.match(/\)/g)?.length ?? 0)) out = out.slice(0, -1);
    else return out;
  }
}

export function linkify(text: string): Segment[] {
  const out: Segment[] = [];
  const pushText = (t: string) => {
    if (!t) return;
    const last = out.at(-1);
    if (last?.type === "text") last.text += t;
    else out.push({ type: "text", text: t });
  };

  let at = 0;
  for (const m of text.matchAll(LINK_RE)) {
    const start = m.index;
    let end = start + m[0].length;
    let link: Segment;
    if (m[1] !== undefined) {
      link = { type: "link", text: m[1], href: m[2] };
    } else if (m[3] !== undefined) {
      const url = trimUrl(m[3]);
      end = start + url.length;
      link = { type: "link", text: url, href: url.startsWith("www.") ? `https://${url}` : url };
    } else {
      link = { type: "link", text: m[4], href: `mailto:${m[4]}` };
    }
    pushText(text.slice(at, start));
    out.push(link);
    at = end;
  }
  pushText(text.slice(at));
  return out;
}
