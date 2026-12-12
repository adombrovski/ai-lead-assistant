/**
 * A stand-in for the Vapi web client, for local development only
 * (NEXT_PUBLIC_VAPI_MOCK=1). The call connects and then stays silent until
 * hang-up, so the in-call interface can be checked on localhost without
 * a microphone, network or Vapi account.
 */
type Handler = (payload?: unknown) => void;

export class MockVapi {
  private handlers = new Map<string, Handler[]>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private live = false;

  on(event: string, handler: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }

  private emit(event: string) {
    for (const h of this.handlers.get(event) ?? []) h();
  }

  async start(): Promise<{ id: string }> {
    this.live = true;
    this.timer = setTimeout(() => this.live && this.emit("call-start"), 600);
    return { id: `mock-${Date.now()}` };
  }

  /** Messages into the call are ignored: the mock does not listen. */
  send(message?: unknown) {
    void message;
  }

  async stop() {
    if (!this.live) return;
    this.live = false;
    clearTimeout(this.timer);
    this.emit("call-end");
  }
}
