import { isEmail } from "@/lib/leads/validate";
import { digitCount, MIN_PHONE_DIGITS, PHONE_IN_TEXT_RE } from "@/lib/leads/phone";
import type { LeadRow, LeadView } from "@/lib/leads/types";

const EMAIL_IN_TEXT_RE = /[^\s@<>()[\]"',;:]+@[^\s@<>()[\]"',;:]+\.[a-z]{2,}/gi;
// Calendar dates with a real month and day (2026-12-15, 14.12.2026, 15/12/2026). They have
// phone-like digit runs, so they are set aside before phones are hidden, then put back.
const DAY = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const MONTH = String.raw`(?:0?[1-9]|1[0-2])`;
const YEAR = String.raw`(?:19|20)\d{2}`;
const DATE_RE = new RegExp(
  String.raw`(?<![\d+])(?:${YEAR}-${MONTH}-${DAY}|${DAY}([./])${MONTH}\1${YEAR})(?!\d)`,
  "g",
);
// Speech-to-text forms: "john dot smith at gmail dot com", "zero one seven zero …" (7+ spoken digits).
const SPOKEN_EMAIL_RE = /[\p{L}\p{N}._-]+(?:\s+dot\s+[\p{L}\p{N}_-]+)*\s+at\s+[\p{L}\p{N}-]+(?:\s+dot\s+[\p{L}\p{N}-]+)+/giu;
const SPOKEN_DIGIT = "(?:plus|zero|oh|one|two|three|four|five|six|seven|eight|nine|double|triple)";
const SPOKEN_PHONE_RE = new RegExp(`\\b${SPOKEN_DIGIT}\\b(?:[\\s,-]+${SPOKEN_DIGIT}\\b){6,}`, "gi");

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => `${part[0].toUpperCase()}.`)
    .join(" ");
}

function maskDigits(value: string, keepLast: number): string {
  const total = value.replace(/\D/g, "").length;
  let seen = 0;
  return value.replace(/\d/g, (d) => (++seen > total - keepLast ? d : "•"));
}

export function maskContact(contact: string): string {
  const value = contact.trim();
  if (isEmail(value)) {
    const [local, domain] = value.split("@");
    return `${local[0]}***@${domain}`;
  }
  const countryCode = value.match(/^\+\d{1,3}/)?.[0];
  if (countryCode) return countryCode + maskDigits(value.slice(countryCode.length), 2);
  return maskDigits(value, 2);
}

/** Hides phone numbers (7+ digits). Dates are swapped for digit-free markers first, then restored. */
function hidePhonesKeepingDates(text: string): string {
  const dates: string[] = [];
  const marked = text.replace(DATE_RE, (date) => `\uE000${String.fromCharCode(0xe100 + dates.push(date) - 1)}\uE001`);
  return marked
    .replace(PHONE_IN_TEXT_RE, (match) => (digitCount(match) >= MIN_PHONE_DIGITS ? "[phone]" : match))
    .replace(/\uE000(.)\uE001/g, (_, ch: string) => dates[ch.charCodeAt(0) - 0xe100]);
}

export function redactText(text: string, name?: string | null): string {
  let out = text
    .replace(EMAIL_IN_TEXT_RE, "[email]")
    .replace(SPOKEN_EMAIL_RE, "[email]")
    .replace(SPOKEN_PHONE_RE, "[phone]");
  out = hidePhonesKeepingDates(out);

  if (name && name.trim()) {
    const replacement = initials(name);
    const parts = [name.trim(), ...name.trim().split(/\s+/)].filter((p) => p.length >= 3);
    for (const part of parts) {
      // Unicode-aware word boundaries: \b only understands ASCII letters.
      out = out.replace(new RegExp(`(?<![\\p{L}\\p{N}_])${escapeRegExp(part)}(?![\\p{L}\\p{N}_])`, "giu"), replacement);
    }
  }
  return out;
}

export function viewLead(row: LeadRow, viewerSessionId: string | null): LeadView {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { session_id, consent: _consent, vapi_call_id: _callId, ...rest } = row;
  if (viewerSessionId && viewerSessionId === session_id) {
    return { ...rest, isMine: true };
  }
  const redact = (text: string | null) => (text === null ? null : redactText(text, row.name));
  return {
    ...rest,
    isMine: false,
    name: row.name ? initials(row.name) : null,
    contact: row.contact ? maskContact(row.contact) : null,
    preferred_time: redact(row.preferred_time),
    summary: redact(row.summary),
    reason: redact(row.reason),
    followup_draft: redact(row.followup_draft),
    transcript: (row.transcript ?? []).map((m) => ({ ...m, content: redactText(m.content, row.name) })),
  };
}
