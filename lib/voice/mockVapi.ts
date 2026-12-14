/**
 * A stand-in for the Vapi web client, for local development only
 * (NEXT_PUBLIC_VAPI_MOCK=1). The call connects, a second later opens an empty
 * details card (as the assistant's show_details tool would), and then stays
 * silent until hang-up. No microphone, network or Vapi account needed.
 */
type Handler = (payload?: unknown) => void;

const CARD_DELAY_MS = 1000;

const emptyCard = () => ({
  type: "tool-calls",
  toolCallList: [
    {
      id: `mock-tool-${Date.now()}`,
      function: { name: "show_details", arguments: {} },
    },
  ],
});

/** How long start() takes, like the real client setting up the call room. */
export const MOCK_START_MS = 1500;

export class MockVapi {
  private handlers = new Map<string, Handler[]>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private live = false;

  on(event: string, handler: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }

  removeAllListeners() {
    this.handlers.clear();
    return this;
  }

  private emit(event: string, payload?: unknown) {
    for (const h of this.handlers.get(event) ?? []) h(payload);
  }

  private at(ms: number, fn: () => void) {
    this.timers.push(setTimeout(() => this.live && fn(), ms));
  }

  async start(): Promise<{ id: string }> {
    // Like the real client: a stop() while the room is still being set up has nothing to stop.
    await new Promise((resolve) => setTimeout(resolve, MOCK_START_MS));
    this.live = true;
    this.at(600, () => {
      this.emit("call-start");
      this.at(CARD_DELAY_MS, () => this.emit("message", emptyCard()));
    });
    return { id: `mock-${Date.now()}` };
  }

  /** Messages into the call are ignored: the mock does not listen. */
  send(message?: unknown) {
    void message;
  }

  async stop() {
    if (!this.live) return;
    this.live = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.emit("call-end");
  }
}
