const KEYS = ["overflow", "overscrollBehavior", "position", "top", "left", "right", "width"] as const;
type Styled = { style: Record<(typeof KEYS)[number], string> };
type Doc = { documentElement: Styled; body: Styled };
type Win = { scrollY: number; scrollTo(x: number, y: number): void };

/**
 * Keeps the site behind the open chat from scrolling. iPhone Safari ignores overflow: hidden for
 * touch scrolling, so the body is also pinned in place (position: fixed at the current offset).
 * Returns the undo, which restores the site's own styles and scroll position once.
 */
export function lockPageScroll(doc: Doc, win: Win): () => void {
  const els = [doc.documentElement, doc.body];
  const saved = els.map((el) => Object.fromEntries(KEYS.map((k) => [k, el.style[k] ?? ""])));
  const y = win.scrollY;
  for (const el of els) {
    el.style.overflow = "hidden";
    el.style.overscrollBehavior = "none";
  }
  Object.assign(doc.body.style, { position: "fixed", top: `-${y}px`, left: "0", right: "0", width: "100%" });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    els.forEach((el, i) => Object.assign(el.style, saved[i]));
    win.scrollTo(0, y);
  };
}

/** Whether a swipe that starts at `target` has something inside `root` to scroll (else it would move the page). */
export function scrollsInside<N extends { parentElement: N | null }>(
  target: N | null,
  root: N,
  canScroll: (el: N) => boolean,
): boolean {
  for (let el = target; el && el !== root; el = el.parentElement) if (canScroll(el)) return true;
  return false;
}

/** Phone widths, where the open chat covers the site (matches Tailwind's sm breakpoint). */
export const PHONE_QUERY = "(max-width: 639px)";
