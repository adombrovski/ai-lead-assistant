import type { CardState } from "@/components/voice/ConfirmCard";

/** The welcome card with "Make an appointment" belongs to an empty chat. */
export function showWelcome({ messages, calls, booking }: { messages: number; calls: number; booking: boolean }) {
  return messages === 0 && calls === 0 && !booking;
}

/** A blank booking form; a tick already set in the chat carries over. */
export function newBooking(consent: boolean): CardState {
  return {
    details: { name: "", contact: "", service: "", urgency: "flexible", preferred_time: "", summary: "" },
    consent,
    status: "editing",
  };
}

/** What the form says when sending fails. */
export function bookingError(status: number, data: { error?: unknown }): string {
  if (data.error === "invalid_input") return "Please check the phone number or email.";
  if (data.error === "consent_required") return "Please tick the consent box.";
  if (status === 429 && typeof data.error === "string") return data.error;
  return "Could not send. Please try again.";
}
