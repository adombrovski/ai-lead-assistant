import { describe, expect, test } from "vitest";
import { bookingError, newBooking, showWelcome } from "@/lib/chat/booking";

describe("showWelcome: the welcome card belongs to an empty chat", () => {
  test("nothing yet: shown", () => {
    expect(showWelcome({ messages: 0, calls: 0, booking: false })).toBe(true);
  });

  test("a message, a call or an open booking form: hidden", () => {
    expect(showWelcome({ messages: 1, calls: 0, booking: false })).toBe(false);
    expect(showWelcome({ messages: 0, calls: 1, booking: false })).toBe(false);
    expect(showWelcome({ messages: 0, calls: 0, booking: true })).toBe(false);
  });
});

describe("newBooking: an empty form", () => {
  test("blank fields, the chat's consent carried over", () => {
    expect(newBooking(true)).toEqual({
      details: { name: "", contact: "", service: "", urgency: "flexible", preferred_time: "", summary: "" },
      consent: true,
      status: "editing",
    });
  });
});

describe("bookingError: what the form says when sending fails", () => {
  test("bad phone or email", () => {
    expect(bookingError(400, { error: "invalid_input" })).toBe("Please check the phone number or email.");
  });
  test("missing tick", () => {
    expect(bookingError(400, { error: "consent_required" })).toBe("Please tick the consent box.");
  });
  test("a limit passes its own message through", () => {
    expect(bookingError(429, { error: "Daily limit reached." })).toBe("Daily limit reached.");
  });
  test("anything else", () => {
    expect(bookingError(500, {})).toBe("Could not send. Please try again.");
  });
});
