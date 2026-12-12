import { describe, expect, test, vi } from "vitest";
import {
  emitWidgetEvent,
  installQueue,
  type WidgetHandlers,
} from "@/lib/embed/commands";

function handlers() {
  const calls: string[] = [];
  const h: WidgetHandlers = {
    init: (opts) => calls.push(`init:${JSON.stringify(opts ?? {})}`),
    open: () => calls.push("open"),
    close: () => calls.push("close"),
    call: () => calls.push("call"),
    send: (text) => calls.push(`send:${text}`),
  };
  return { h, calls };
}

type Win = Record<string, unknown>;

describe("nw() command queue", () => {
  test("commands called before the script loaded run in order once it loads", () => {
    const stub = Object.assign(
      (...args: unknown[]) => (stub.q ??= []).push(args),
      { q: undefined as unknown[][] | undefined },
    );
    stub("init", { lang: "en" });
    stub("open");
    stub("send", "hello");
    const w: Win = { nw: stub };
    const { h, calls } = handlers();
    installQueue(w, "nw", h);
    expect(calls).toEqual(['init:{"lang":"en"}', "open", "send:hello"]);
  });

  test("after loading, nw() runs commands right away", () => {
    const w: Win = {};
    const { h, calls } = handlers();
    installQueue(w, "nw", h);
    (w.nw as (...a: unknown[]) => void)("call");
    (w.nw as (...a: unknown[]) => void)("close");
    expect(calls).toEqual(["call", "close"]);
  });

  test("an unknown command or bad argument warns and never breaks the next one", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const w: Win = {};
    const { h, calls } = handlers();
    h.open = () => {
      throw new Error("boom");
    };
    installQueue(w, "nw", h);
    const nw = w.nw as (...a: unknown[]) => void;
    nw("explode");
    nw("send", 42);
    nw("open");
    nw("close");
    expect(calls).toEqual(["close"]);
    expect(warn).toHaveBeenCalledTimes(3);
    warn.mockRestore();
  });
});

describe("widget events for the host page", () => {
  test("are namespaced CustomEvents on window with a detail", () => {
    const target = new EventTarget();
    const seen: unknown[] = [];
    target.addEventListener("northwind:lead-saved", (e) =>
      seen.push((e as CustomEvent).detail),
    );
    emitWidgetEvent(target, "lead-saved", { source: "chat" });
    expect(seen).toEqual([{ source: "chat" }]);
  });
});
