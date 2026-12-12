import { isEmail } from "@/lib/leads/validate";
import type { LeadRow, LeadView } from "@/lib/leads/types";

const EMAIL_IN_TEXT_RE = /[^\s@<>()[\]"',;:]+@[^\s@<>()[\]"',;:]+\.[a-z]{2,}/gi;
// A run of digits and phone separators starting and ending with a digit; checked for ≥ 7 digits.
const PHONE_IN_TEXT_RE = /\+?\(?\d[\d\s\-().\/]{4,}\d/g;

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

export function redactText(text: string, name?: string | null): string {
  let out = text
    .replace(EMAIL_IN_TEXT_RE, "[email]")
    .replace(PHONE_IN_TEXT_RE, (match) => (match.replace(/\D/g, "").length >= 7 ? "[phone]" : match));

  if (name && name.trim()) {
    const replacement = initials(name);
    const parts = [name.trim(), ...name.trim().split(/\s+/)].filter((p) => p.length >= 3);
    for (const part of parts) {
      out = out.replace(new RegExp(`\\b${escapeRegExp(part)}\\b`, "gi"), replacement);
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
