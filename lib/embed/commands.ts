/**
 * The host page's single entry point: nw("init", {...}), nw("open"), nw("close"),
 * nw("call"), nw("send", "text"). The snippet queues calls in nw.q until this
 * script loads; installQueue drains them, then runs new calls right away.
 * A bad command only logs a warning: the host page must never break.
 */
export type InitOptions = { open?: boolean };

export type WidgetHandlers = {
  init: (options?: InitOptions) => void;
  open: () => void;
  close: () => void;
  call: () => void;
  send: (text: string) => void;
};

function run(h: WidgetHandlers, args: unknown[]) {
  const [command, arg] = args;
  try {
    switch (command) {
      case "init":
        return h.init(
          arg && typeof arg === "object" ? (arg as InitOptions) : undefined,
        );
      case "open":
        return h.open();
      case "close":
        return h.close();
      case "call":
        return h.call();
      case "send":
        if (typeof arg !== "string" || !arg.trim())
          throw new Error('nw("send") needs a text');
        return h.send(arg);
      default:
        throw new Error(`unknown command ${JSON.stringify(command)}`);
    }
  } catch (err) {
    console.warn(
      "[Northwind widget]",
      err instanceof Error ? err.message : err,
    );
  }
}

type Queued = ((...args: unknown[]) => void) & { q?: unknown[][] };

export function installQueue(
  w: Record<string, unknown>,
  name: string,
  h: WidgetHandlers,
) {
  const queued = (w[name] as Queued | undefined)?.q ?? [];
  w[name] = (...args: unknown[]) => run(h, args);
  for (const args of queued) run(h, args);
}

export function emitWidgetEvent(
  target: EventTarget,
  name: "ready" | "lead-saved",
  detail?: unknown,
) {
  target.dispatchEvent(new CustomEvent(`northwind:${name}`, { detail }));
}
