/**
 * "Delete my data" in the chat footer. "done" and "error" are not final:
 * new activity (ticking consent, sending a message) or a short timeout brings
 * the button back, so a visitor can always delete what they saved since.
 */
export type DeleteState = "idle" | "confirm" | "deleting" | "done" | "error";
export type DeleteEvent =
  "ask" | "cancel" | "start" | "succeeded" | "failed" | "activity" | "timeout";

export function nextDeleteState(
  state: DeleteState,
  event: DeleteEvent,
): DeleteState {
  switch (state) {
    case "idle":
      return event === "ask" ? "confirm" : state;
    case "confirm":
      if (event === "cancel") return "idle";
      if (event === "start") return "deleting";
      return state;
    case "deleting":
      if (event === "succeeded") return "done";
      if (event === "failed") return "error";
      return state;
    case "done":
      return event === "activity" || event === "timeout" ? "idle" : state;
    case "error":
      if (event === "ask") return "confirm";
      return event === "activity" || event === "timeout" ? "idle" : state;
  }
}

/**
 * Data is stored only with consent, so before consent there is nothing to
 * delete. A delete in progress or just finished stays visible either way.
 */
export function canOfferDelete(
  consentGiven: boolean,
  state: DeleteState,
): boolean {
  return consentGiven || state !== "idle";
}
