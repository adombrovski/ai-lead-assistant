/** European ringback: one 425 Hz tone, 1 s on and 4 s off. Made in the browser, so there is no file to load. */
export const RING = { freq: 425, onSec: 1, offSec: 4, volume: 0.08, maxSec: 60, fadeSec: 0.02 };

type Param = {
  value: number;
  setValueAtTime(v: number, t: number): unknown;
  linearRampToValueAtTime(v: number, t: number): unknown;
  cancelScheduledValues(t: number): unknown;
};
type AudioLike = {
  currentTime: number;
  destination: unknown;
  createOscillator(): {
    type: string;
    frequency: Param;
    connect(to: unknown): unknown;
    start(t: number): void;
    stop(t: number): void;
  };
  createGain(): { gain: Param; connect(to: unknown): unknown };
  resume?(): Promise<void>;
  close(): Promise<void>;
};

function browserAudio(): AudioLike | null {
  const w = window as unknown as { AudioContext?: new () => AudioLike; webkitAudioContext?: new () => AudioLike };
  const Ctx = w.AudioContext ?? w.webkitAudioContext;
  return Ctx ? new Ctx() : null;
}

/**
 * Starts the ring; returns the stop. Call it straight from the click, since phones only allow sound
 * that a tap started. Any failure leaves it silent: the call goes on either way.
 */
export function startRingback(makeAudio: () => AudioLike | null = browserAudio): () => void {
  let ctx: AudioLike | null = null;
  let gain: { gain: Param } | null = null;
  try {
    ctx = makeAudio();
    if (!ctx) return () => {};
    void ctx.resume?.().catch(() => {});
    const osc = ctx.createOscillator();
    const node = ctx.createGain();
    gain = node;
    osc.type = "sine";
    osc.frequency.value = RING.freq;
    osc.connect(node);
    node.connect(ctx.destination);

    const t0 = ctx.currentTime;
    const g = gain.gain;
    g.setValueAtTime(0, t0);
    const period = RING.onSec + RING.offSec;
    for (let t = t0; t < t0 + RING.maxSec; t += period) {
      // Short fades on both ends, so each ring starts and stops without a click.
      g.setValueAtTime(0, t);
      g.linearRampToValueAtTime(RING.volume, t + RING.fadeSec);
      g.setValueAtTime(RING.volume, t + RING.onSec - RING.fadeSec);
      g.linearRampToValueAtTime(0, t + RING.onSec);
    }
    osc.start(t0);
    osc.stop(t0 + RING.maxSec);
  } catch {
    // No sound then; nothing else depends on it.
  }

  let stopped = false;
  return () => {
    if (stopped || !ctx) return;
    stopped = true;
    try {
      const now = ctx.currentTime;
      gain?.gain.cancelScheduledValues(now);
      gain?.gain.setValueAtTime(0, now);
    } catch {}
    void ctx.close().catch(() => {});
  };
}
