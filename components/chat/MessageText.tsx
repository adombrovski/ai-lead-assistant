import { linkify } from "@/lib/chat/linkify";

/** A chat bubble's text with web addresses, emails and [text](url) links made clickable. */
export function MessageText({ text, onDark = false }: { text: string; onDark?: boolean }) {
  return linkify(text).map((s, i) =>
    s.type === "text" ? (
      <span key={i}>{s.text}</span>
    ) : (
      <a
        key={i}
        href={s.href}
        target="_blank"
        rel="noopener noreferrer"
        className={`break-words underline underline-offset-2 ${onDark ? "text-porcelain" : "text-fjord hover:text-ink"}`}
      >
        {s.text}
      </a>
    ),
  );
}
