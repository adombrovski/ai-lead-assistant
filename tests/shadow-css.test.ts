import { describe, expect, test } from "vitest";
import { toShadowCss } from "@/lib/embed/shadowCss";

describe("widget CSS for a shadow root", () => {
  test("rem becomes px, so the host page's root font size can't resize the widget", () => {
    expect(
      toShadowCss(
        ".p-4{padding:1rem}.mt-1{margin-top:.25rem}.x{width:calc(var(--spacing)*-0.5rem)}",
      ),
    ).toBe(
      ".p-4{padding:16px}.mt-1{margin-top:4px}.x{width:calc(var(--spacing)*-8px)}",
    );
  });

  test("@property defaults move to :host, since @property is ignored in a shadow root", () => {
    const out = toShadowCss(
      '@property --tw-shadow{syntax:"*";inherits:false;initial-value:0 0 #0000}@property --tw-ring-inset{syntax:"*";inherits:false}.a{color:red}',
    );
    expect(out).not.toContain("@property");
    expect(out).toContain(
      ":host,*,::before,::after{--tw-shadow:0 0 #0000;--tw-ring-inset:initial}",
    );
    expect(out).toContain(".a{color:red}");
  });

  test("leaves words containing rem alone", () => {
    expect(toShadowCss(".remark{content:'2rem'}")).toBe(
      ".remark{content:'2rem'}",
    );
  });

  test("class names with escaped rem values stay intact; only the values change", () => {
    expect(
      toShadowCss(
        ".w-\\[calc\\(100vw-2\\.5rem\\)\\]{width:calc(100vw - 2.5rem)}",
      ),
    ).toBe(".w-\\[calc\\(100vw-2\\.5rem\\)\\]{width:calc(100vw - 40px)}");
  });

  test("a rem right after a dash in a class name is part of the selector, not a value", () => {
    expect(
      toShadowCss(".h-\\[calc\\(100dvh-7rem\\)\\]{height:calc(100dvh - 7rem)}"),
    ).toBe(".h-\\[calc\\(100dvh-7rem\\)\\]{height:calc(100dvh - 112px)}");
  });

  test("values inside media blocks are converted too", () => {
    expect(toShadowCss("@media (hover:hover){.a:hover{padding:.5rem}}")).toBe(
      "@media (hover:hover){.a:hover{padding:8px}}",
    );
  });
});
