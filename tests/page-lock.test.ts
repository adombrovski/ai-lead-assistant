import { describe, expect, test } from "vitest";
import { lockPageScroll } from "@/lib/chat/pageLock";

type Style = { overflow: string; overscrollBehavior: string };
const blank: Style = { overflow: "", overscrollBehavior: "" };
function fakeDoc(html: Partial<Style> = {}, body: Partial<Style> = {}) {
  return { documentElement: { style: { ...blank, ...html } }, body: { style: { ...blank, ...body } } };
}

describe("lockPageScroll: the site behind an open chat stays still", () => {
  test("stops the page from scrolling", () => {
    const doc = fakeDoc();
    lockPageScroll(doc);
    expect(doc.documentElement.style.overflow).toBe("hidden");
    expect(doc.body.style.overflow).toBe("hidden");
    expect(doc.documentElement.style.overscrollBehavior).toBe("none");
  });

  test("unlocking puts back exactly what the site had", () => {
    const doc = fakeDoc({ overflow: "auto" }, { overflow: "", overscrollBehavior: "contain" });
    const unlock = lockPageScroll(doc);
    unlock();
    expect(doc.documentElement.style).toEqual({ overflow: "auto", overscrollBehavior: "" });
    expect(doc.body.style).toEqual({ overflow: "", overscrollBehavior: "contain" });
  });

  test("unlocking twice is harmless", () => {
    const doc = fakeDoc({ overflow: "auto" });
    const unlock = lockPageScroll(doc);
    unlock();
    doc.documentElement.style.overflow = "scroll"; // the site changed it since
    unlock();
    expect(doc.documentElement.style.overflow).toBe("scroll");
  });
});
