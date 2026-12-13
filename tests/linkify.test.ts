import { describe, expect, test } from "vitest";
import { linkify } from "@/lib/chat/linkify";

describe("linkify: links in chat replies", () => {
  test("plain text stays one text segment", () => {
    expect(linkify("Whitening costs 350 EUR 😊")).toEqual([{ type: "text", text: "Whitening costs 350 EUR 😊" }]);
  });

  test("a web address becomes a link", () => {
    expect(linkify("See https://northwind-dental.example/prices for details")).toEqual([
      { type: "text", text: "See " },
      { type: "link", text: "https://northwind-dental.example/prices", href: "https://northwind-dental.example/prices" },
      { type: "text", text: " for details" },
    ]);
  });

  test("www. addresses get https", () => {
    expect(linkify("www.northwind-dental.example")).toEqual([
      { type: "link", text: "www.northwind-dental.example", href: "https://www.northwind-dental.example" },
    ]);
  });

  test("punctuation after a link is not part of it", () => {
    const parts = linkify("Prices: https://x.example/prices. Or (https://x.example/faq)!");
    expect(parts.filter((p) => p.type === "link").map((p) => p.href)).toEqual([
      "https://x.example/prices",
      "https://x.example/faq",
    ]);
    expect(parts.map((p) => p.text).join("")).toBe("Prices: https://x.example/prices. Or (https://x.example/faq)!");
  });

  test("an email becomes a mailto link", () => {
    expect(linkify("Write to hello@northwind-dental.example.")).toEqual([
      { type: "text", text: "Write to " },
      { type: "link", text: "hello@northwind-dental.example", href: "mailto:hello@northwind-dental.example" },
      { type: "text", text: "." },
    ]);
  });

  test("a markdown link shows its text and opens its address", () => {
    expect(linkify("Open [our prices](https://x.example/prices) page")).toEqual([
      { type: "text", text: "Open " },
      { type: "link", text: "our prices", href: "https://x.example/prices" },
      { type: "text", text: " page" },
    ]);
  });

  test("unsafe schemes never become links", () => {
    for (const bad of ["[click](javascript:alert(1))", "javascript:alert(1)", "[x](data:text/html,hi)"]) {
      expect(linkify(bad).every((p) => p.type === "text")).toBe(true);
    }
  });
});
