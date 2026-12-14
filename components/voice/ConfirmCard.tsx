"use client";

import { apiUrl } from "@/lib/embed/apiBase";
import { CONSENT_COPY } from "@/lib/consent";
import type { CardDetails } from "@/lib/vapi/details";
import { ContactField } from "@/components/voice/ContactField";

export type CardState = {
  details: CardDetails;
  consent: boolean;
  status: "editing" | "sending" | "sent";
  error?: string;
};

const FIELDS: {
  key: "name" | "contact" | "service" | "preferred_time";
  label: string;
}[] = [
  { key: "name", label: "Name" },
  { key: "contact", label: "Phone or email" },
  { key: "service", label: "Service" },
  { key: "preferred_time", label: "Preferred time" },
];

export function ConfirmCard({
  card,
  onChange,
  onSubmit,
  consentGiven = false,
  title = "Check your request",
  hint = "Fix anything we misheard, or tell the assistant.",
  submitLabel = "Confirm and send",
  services,
  onCancel,
}: {
  card: CardState;
  onChange: (next: CardState) => void;
  onSubmit: () => void;
  /** Consent was already given (in the chat or an earlier card): no tick to show. */
  consentGiven?: boolean;
  title?: string;
  hint?: string;
  submitLabel?: string;
  /** When given, the service is picked from this list instead of typed. */
  services?: string[];
  onCancel?: () => void;
}) {
  if (card.status === "sent") {
    return (
      <div
        data-confirm-card
        className="mt-4 rounded-2xl border border-fjord/40 bg-porcelain p-4 text-sm"
      >
        <p className="font-semibold text-fjord">
          ✓ Request sent to the front desk
        </p>
        <p className="mt-1 text-ink-soft">
          {card.details.name}, {card.details.service}. The front desk will
          confirm within one working day.
        </p>
      </div>
    );
  }

  const set = (key: keyof CardDetails, value: string) =>
    onChange({
      ...card,
      error: undefined,
      details: { ...card.details, [key]: value },
    });
  const sending = card.status === "sending";

  return (
    <form
      data-confirm-card
      className="mt-4 rounded-2xl border-2 border-amber bg-porcelain p-4 text-sm"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <p className="font-semibold">{title}</p>
      <p className="mt-0.5 text-ink-soft">{hint}</p>
      <div className="mt-3 grid gap-2">
        {FIELDS.map(({ key, label }) =>
          key === "contact" ? (
            <div key={key} className="grid gap-0.5">
              <span className="text-xs text-ink-soft">{label}</span>
              <ContactField
                value={card.details.contact}
                onChange={(contact) => set("contact", contact)}
                disabled={sending}
              />
            </div>
          ) : key === "service" && services ? (
            <label key={key} className="grid gap-0.5">
              <span className="text-xs text-ink-soft">{label}</span>
              <select
                value={card.details.service}
                onChange={(e) => set("service", e.target.value)}
                required
                disabled={sending}
                className="rounded-lg border border-mist bg-paper px-3 py-1.5 text-base focus:border-fjord focus:outline-none sm:text-sm"
              >
                <option value="" disabled>
                  Choose a service
                </option>
                {services.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label key={key} className="grid gap-0.5">
              <span className="text-xs text-ink-soft">{label}</span>
              <input
                value={card.details[key]}
                onChange={(e) => set(key, e.target.value)}
                maxLength={80}
                required={key === "name"}
                autoComplete={key === "name" ? "name" : undefined}
                placeholder={key === "preferred_time" ? "e.g. Tuesday morning" : undefined}
                disabled={sending}
                className="rounded-lg border border-mist bg-paper px-3 py-1.5 text-base focus:border-fjord focus:outline-none sm:text-sm"
              />
            </label>
          ),
        )}
      </div>
      {!consentGiven && (
        <label className="mt-3 flex items-start gap-2">
          <input
            type="checkbox"
            checked={card.consent}
            onChange={(e) =>
              onChange({ ...card, error: undefined, consent: e.target.checked })
            }
            disabled={sending}
            className="mt-1 size-4 accent-fjord"
          />
          <span>
            {CONSENT_COPY} (
            <a
              href={apiUrl("/privacy")}
              className="underline"
              target="_blank"
              rel="noopener"
            >
              privacy note
            </a>
            ).
          </span>
        </label>
      )}
      {card.error && (
        <p role="alert" className="mt-2 text-hot">
          {card.error}
        </p>
      )}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="submit"
          disabled={!card.consent || sending}
          className="rounded-full bg-amber px-5 py-2 font-semibold text-ink transition hover:bg-amber-deep disabled:opacity-50"
        >
          {sending ? "Sending…" : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={sending}
            className="rounded-full px-4 py-2 text-ink-soft hover:text-ink disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
