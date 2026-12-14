# Booking card in the chat — design

## Intent
A visitor can book in two taps without chatting: the empty chat greets them with a card that has a
"Make an appointment" button; it opens a form in the chat. Sent requests go straight to the clinic's
dashboard (no assistant in between). For the portfolio demo this shows a fast, deterministic path
next to the conversational one.

## Goals
- Empty chat (no messages, no calls, no booking yet): welcome card with "Make an appointment";
  the three suggestion chips stay under it.
- The button opens a form card in the chat: name, phone or email (+49 code field), service (dropdown
  from the clinic's price list), preferred time (optional), consent tick (hidden if consent was
  already given), "Send request" and "Cancel".
- "Send request" stores the lead at once (score, follow-up draft for hot leads, realtime dashboard),
  then the card turns into "✓ Request sent to the front desk…".
- The sent card stays at the top of the chat when the visitor goes on chatting; the assistant is told
  the request is already sent, so it does not ask for the details again.

## Non-goals
- No new lead source in the database: the form saves as a chat lead (source "chat"), so no schema
  change. One chat lead per visitor: details given later in the conversation update the same row.
- No booking calendar or real slots.

## Constraints
- Same protections as the voice card's endpoint, minus the call ticket: consent required, per-IP
  rate limit, daily cap (scoring calls the model), the shared validation (`validateSaveLead`).
- Saving from the form must not wipe an existing chat transcript.
- The note to the assistant carries only a service name from the clinic's own list (nothing typed by
  the visitor reaches the prompt).
- "Delete my data" removes it like any chat lead (already true for source "chat").

## Approaches
1. Reuse the voice confirmation card (made configurable) + a small `/api/request` endpoint — picked:
   least new code, same look and validation.
2. Hand the form data to the assistant as a chat message — rejected: slower, the model may alter it,
   the user wants it sent straight to the clinic.
3. A brand-new form component — rejected: duplicates the voice card.

## Left to the builder
Exact copy, spacing, the summary text stored with the lead.
