import { describe, expect, test } from "vitest";
import { labelFromScore, normalizeScore } from "@/lib/leads/score";

describe("labelFromScore", () => {
  test.each([
    [100, "hot"],
    [70, "hot"],
    [69, "warm"],
    [40, "warm"],
    [39, "cold"],
    [0, "cold"],
  ])("%i → %s", (score, label) => {
    expect(labelFromScore(score)).toBe(label);
  });
});

describe("normalizeScore", () => {
  test("label follows the score, not the model", () => {
    expect(normalizeScore({ score: 85, label: "cold", reason: "x" })).toEqual({ score: 85, label: "hot", reason: "x" });
  });
  test("clamps above 100", () => {
    expect(normalizeScore({ score: 140, label: "hot", reason: "x" })?.score).toBe(100);
  });
  test("clamps below 0", () => {
    expect(normalizeScore({ score: -5, label: "cold", reason: "x" })).toMatchObject({ score: 0, label: "cold" });
  });
  test("rounds fractional scores", () => {
    expect(normalizeScore({ score: 69.6, label: "warm", reason: "x" })).toMatchObject({ score: 70, label: "hot" });
  });
  test("truncates reason to 140 characters", () => {
    expect(normalizeScore({ score: 50, label: "warm", reason: "r".repeat(300) })?.reason).toHaveLength(140);
  });
  test.each([{}, "nope", null, { score: "high", reason: "x" }, { score: Number.NaN, reason: "x" }])(
    "invalid shape %j → null",
    (raw) => {
      expect(normalizeScore(raw)).toBeNull();
    },
  );
});
