# Booking card Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Welcome card with "Make an appointment" in the empty chat; a form card that sends a lead straight to the dashboard.
**Architecture:** `/api/request` reuses `parseConfirmBody` + `saveLead` (source chat, transcript kept); ConfirmCard gains props for title/hint/submit/service options/cancel; ChatWidget holds a `booking` card state; the chat request carries `bookedService` which the prompt turns into a note.
**Tech Stack:** Next.js 16 route handler, React 19, Vitest.
**Spec:** docs/superpowers/specs/2026-12-14-booking-card-design.md

## Global Constraints
- Do not push or deploy; commit on branch feat/booking-card.
- Consent required server-side; rate limit "request"; daily cap "chat".

## Review Focus
- Form sent while a chat lead with a transcript exists: transcript must survive.
- `bookedService` not in SERVICES: ignored, nothing reaches the prompt.
- Consent already given in chat: tick hidden, request still accepted (client sends consent=true).
- Daily cap reached: 429 message shown on the card.
- Cancel then reopen: empty form, welcome card back.

### Task 1: keep transcript + `/api/request`
Files: lib/leads/save.ts (ctx.keepTranscript), app/api/request/route.ts, tests/save.test.ts, tests/request-route.test.ts
- [ ] RED: saveLead with keepTranscript leaves `transcript` out of the upsert row
- [ ] RED: route 400 without consent, 200 + saveLead(source chat, keepTranscript) with valid body, 429 on cap
- [ ] GREEN, suite, commit

### Task 2: prompt note
Files: lib/prompt.ts (`bookedService` option, only SERVICES names), app/api/chat/route.ts, tests/prompt.test.ts
- [ ] RED: note present for a known service, absent for unknown text
- [ ] GREEN, commit

### Task 3: cards in the chat
Files: components/voice/ConfirmCard.tsx (props), components/chat/BookingCard.tsx? (welcome), components/chat/ChatWidget.tsx, lib/chat/booking.ts (+ tests/booking.test.ts for the send-error mapping and the "show welcome" rule)
- [ ] RED: `showWelcome({messages, calls, booking})`, `bookingError(status, data)`
- [ ] GREEN, UI wiring, tsc/eslint, commit

### Task 4: verify
Browser (desktop + phone emulation, dev mock), simulator, widget build, full suite.
