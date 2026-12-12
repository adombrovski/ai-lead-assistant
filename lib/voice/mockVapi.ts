/**
 * A scripted stand-in for the Vapi web client, for local development only
 * (NEXT_PUBLIC_VAPI_MOCK=1). It plays a short call without a microphone,
 * network or Vapi account, so the call UI can be checked on localhost.
 */
type Handler = (payload?: unknown) => void;

const say = (role: "user" | "assistant", transcript: string) => ({
  type: "transcript",
  transcriptType: "final",
  role,
  transcript,
});

const showDetails = (args: Record<string, string>) => ({
  type: "tool-calls",
  toolCallList: [
    {
      id: `mock-tool-${Date.now()}`,
      function: { name: "show_details", arguments: args },
    },
  ],
});

export class MockVapi {
  private handlers = new Map<string, Handler[]>();
  private timers: ReturnType<typeof setTimeout>[] = [];
  private live = false;

  on(event: string, handler: Handler) {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    return this;
  }

  private emit(event: string, payload?: unknown) {
    for (const h of this.handlers.get(event) ?? []) h(payload);
  }

  private at(ms: number, fn: () => void) {
    this.timers.push(setTimeout(() => this.live && fn(), ms));
  }

  private speak(from: number, text: string) {
    this.at(from, () => this.emit("speech-start"));
    this.at(from + 300, () => this.emit("message", say("assistant", text)));
    this.at(from + 1500, () => this.emit("speech-end"));
  }

  async start(): Promise<{ id: string }> {
    this.live = true;
    this.at(800, () => this.emit("call-start"));
    this.speak(
      1200,
      "Hi, you've reached Northwind Dental. How can I help you today?",
    );
    this.at(4500, () =>
      this.emit(
        "message",
        say("user", "I'd like a cleaning. Can I type my details?"),
      ),
    );
    this.speak(
      5500,
      "Of course. I've put your details on the screen. Fill them in and press Confirm and send.",
    );
    this.at(5800, () =>
      this.emit("message", showDetails({ service: "Cleaning" })),
    );
    return { id: `mock-${Date.now()}` };
  }

  send(message?: { type: string; message: { role: string; content: string } }) {
    void message;
    if (!this.live) return;
    this.speak(
      600,
      "Thank you, I have your request. The front desk will contact you.",
    );
  }

  async stop() {
    if (!this.live) return;
    this.live = false;
    this.timers.forEach(clearTimeout);
    this.timers = [];
    this.emit("call-end");
  }
}
