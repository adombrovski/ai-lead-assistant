import { describe, expect, test } from "vitest";
import { RING, startRingback } from "@/lib/voice/ringback";

type Step = [string, number, number];
function fakeAudio() {
  const steps: Step[] = [];
  const log: string[] = [];
  const param = (name: string) => ({
    value: 0,
    setValueAtTime: (v: number, t: number) => steps.push([`${name}=`, v, t]),
    linearRampToValueAtTime: (v: number, t: number) => steps.push([`${name}~`, v, t]),
    cancelScheduledValues: (t: number) => steps.push([`${name}:cancel`, 0, t]),
  });
  const osc = {
    type: "",
    frequency: param("freq"),
    connect: () => log.push("osc->gain"),
    start: (t: number) => log.push(`start@${t}`),
    stop: (t: number) => log.push(`stop@${t}`),
  };
  const gain = { gain: param("gain"), connect: () => log.push("gain->out") };
  const ctx = {
    currentTime: 10,
    destination: {},
    createOscillator: () => osc,
    createGain: () => gain,
    resume: async () => void log.push("resume"),
    close: async () => void log.push("close"),
  };
  return { ctx, osc, steps, log };
}

describe("ringback: a soft ring while the call connects, no sound file", () => {
  test("rings at 425 Hz straight away, quietly", () => {
    const { ctx, osc, steps, log } = fakeAudio();
    startRingback(() => ctx);
    expect(osc.frequency.value).toBe(425);
    expect(log).toContain("start@10");
    const loud = steps.filter(([n, v]) => n.startsWith("gain") && v > 0);
    expect(loud[0][2]).toBeLessThan(10.1); // first ring begins at once
    expect(Math.max(...loud.map(([, v]) => v))).toBeLessThanOrEqual(0.1);
  });

  test("1 s ring, 4 s pause, for at most a minute", () => {
    const { ctx, steps, log } = fakeAudio();
    startRingback(() => ctx);
    const ringStarts = steps.filter(([n, v]) => n === "gain~" && v > 0).map(([, , t]) => t);
    expect(ringStarts.slice(0, 3).map((t) => Math.round((t - 10) * 100) / 100)).toEqual([0.02, 5.02, 10.02]);
    expect(ringStarts.length).toBe(RING.maxSec / (RING.onSec + RING.offSec));
    expect(log).toContain(`stop@${10 + RING.maxSec}`);
  });

  test("stopping silences it and frees the audio, once", () => {
    const { ctx, log } = fakeAudio();
    const stop = startRingback(() => ctx);
    stop();
    stop();
    expect(log.filter((l) => l === "close")).toHaveLength(1);
  });

  test("a browser without audio just stays quiet", () => {
    expect(() => startRingback(() => null)()).not.toThrow();
    expect(() =>
      startRingback(() => {
        throw new Error("no audio");
      })(),
    ).not.toThrow();
  });
});
