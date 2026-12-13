import { describe, expect, test } from "vitest";
import { lockPageScroll, scrollsInside } from "@/lib/chat/pageLock";

const KEYS = ["overflow", "overscrollBehavior", "position", "top", "left", "right", "width"] as const;
type Style = Record<(typeof KEYS)[number], string>;
const blank = (): Style => Object.fromEntries(KEYS.map((k) => [k, ""])) as Style;

function fakePage(scrollY = 0, body: Partial<Style> = {}) {
  const win = {
    scrollY,
    scrollTo(_x: number, y: number) {
      win.scrollY = y;
    },
  };
  const doc = { documentElement: { style: blank() }, body: { style: { ...blank(), ...body } } };
  return { doc, win };
}

describe("lockPageScroll: the site behind an open chat stays still, on iPhone too", () => {
  test("pins the page where it was (iPhone ignores overflow: hidden alone)", () => {
    const { doc, win } = fakePage(300);
    lockPageScroll(doc, win);
    expect(doc.body.style.position).toBe("fixed");
    expect(doc.body.style.top).toBe("-300px");
    expect(doc.body.style.width).toBe("100%");
    expect(doc.documentElement.style.overflow).toBe("hidden");
    expect(doc.documentElement.style.overscrollBehavior).toBe("none");
  });

  test("unlocking puts back the site's own styles and its scroll position", () => {
    const { doc, win } = fakePage(300, { position: "relative", overscrollBehavior: "contain" });
    const unlock = lockPageScroll(doc, win);
    win.scrollY = 0; // a pinned page reports 0
    unlock();
    expect(doc.body.style).toEqual({ ...blank(), position: "relative", overscrollBehavior: "contain" });
    expect(doc.documentElement.style).toEqual(blank());
    expect(win.scrollY).toBe(300);
  });

  test("unlocking twice is harmless", () => {
    const { doc, win } = fakePage(300);
    const unlock = lockPageScroll(doc, win);
    unlock();
    doc.body.style.position = "sticky"; // the site changed it since
    win.scrollY = 50;
    unlock();
    expect(doc.body.style.position).toBe("sticky");
    expect(win.scrollY).toBe(50);
  });
});

describe("scrollsInside: a swipe in the chat moves the chat, never the page", () => {
  type Node = { parentElement: Node | null; scrolls?: boolean };
  const panel: Node = { parentElement: null };
  const list: Node = { parentElement: panel, scrolls: true };
  const bubble: Node = { parentElement: list };
  const header: Node = { parentElement: panel };
  const can = (n: Node) => !!n.scrolls;

  test("inside a list that has more to show: allowed", () => {
    expect(scrollsInside(bubble, panel, can)).toBe(true);
  });

  test("on the header or anything that cannot scroll: blocked", () => {
    expect(scrollsInside(header, panel, can)).toBe(false);
    expect(scrollsInside(bubble, panel, () => false)).toBe(false);
  });
});
