type Styled = { style: { overflow: string; overscrollBehavior: string } };
type Doc = { documentElement: Styled; body: Styled };

/** Keeps the site behind the open chat from scrolling. Returns the undo, which restores the site's own values once. */
export function lockPageScroll(doc: Doc): () => void {
  const els = [doc.documentElement, doc.body];
  const saved = els.map((el) => ({ overflow: el.style.overflow ?? "", overscrollBehavior: el.style.overscrollBehavior ?? "" }));
  for (const el of els) {
    el.style.overflow = "hidden";
    el.style.overscrollBehavior = "none";
  }
  let done = false;
  return () => {
    if (done) return;
    done = true;
    els.forEach((el, i) => Object.assign(el.style, saved[i]));
  };
}

/** Phone widths, where the open chat covers the site (matches Tailwind's sm breakpoint). */
export const PHONE_QUERY = "(max-width: 639px)";
