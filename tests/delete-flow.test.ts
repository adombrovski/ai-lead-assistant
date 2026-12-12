import { describe, expect, test } from "vitest";
import { nextDeleteState, type DeleteState } from "@/lib/deleteFlow";

const run = (
  from: DeleteState,
  ...events: Parameters<typeof nextDeleteState>[1][]
) => events.reduce(nextDeleteState, from);

describe("Delete my data", () => {
  test("ask, confirm, deleted", () => {
    expect(run("idle", "ask")).toBe("confirm");
    expect(run("idle", "ask", "start")).toBe("deleting");
    expect(run("idle", "ask", "start", "succeeded")).toBe("done");
    expect(run("idle", "ask", "cancel")).toBe("idle");
  });

  test("after deleting, ticking consent or sending again brings the button back", () => {
    expect(run("done", "activity")).toBe("idle");
    expect(run("done", "timeout")).toBe("idle");
    expect(run("done", "activity", "ask", "start", "succeeded")).toBe("done");
  });

  test("a failed delete can be retried", () => {
    expect(run("deleting", "failed")).toBe("error");
    expect(run("error", "ask")).toBe("confirm");
    expect(run("error", "activity")).toBe("idle");
  });

  test("activity doesn't interrupt a confirmation or a running delete", () => {
    expect(run("confirm", "activity")).toBe("confirm");
    expect(run("deleting", "activity")).toBe("deleting");
    expect(run("deleting", "ask")).toBe("deleting");
  });
});
