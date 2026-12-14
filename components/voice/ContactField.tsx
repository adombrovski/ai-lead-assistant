"use client";

import { useState } from "react";
import { composeContact, DEFAULT_CODE, looksLikeEmail, normalizeCode, splitContact } from "@/lib/phoneField";

/**
 * "Phone or email" on the confirmation card. For a phone, an editable country code (+49 by
 * default; tap it and type another) sits before the number. Typing an email hides the code.
 */
export function ContactField({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (contact: string) => void;
  disabled?: boolean;
}) {
  const parts = splitContact(value);
  const [code, setCode] = useState(parts.kind === "phone" && parts.code ? parts.code : DEFAULT_CODE);
  // When the assistant fills in a number with another country code, show that code.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    if (parts.kind === "phone" && parts.code && parts.code !== code) setCode(parts.code);
  }

  const emit = (next: string) => {
    setSeen(next); // our own edit: keep the code as typed
    onChange(next);
  };
  const national = parts.kind === "phone" ? parts.national : parts.text;
  const isEmail = parts.kind === "email";

  return (
    <div className="flex rounded-lg border border-mist bg-paper focus-within:border-fjord">
      {!isEmail && (
        <input
          aria-label="Country code"
          type="tel"
          inputMode="tel"
          value={code}
          onChange={(e) => {
            const next = normalizeCode(e.target.value);
            setCode(next);
            if (next.length > 1) emit(composeContact(next, national));
          }}
          disabled={disabled}
          className="w-14 shrink-0 rounded-l-lg border-r border-mist bg-transparent py-1.5 pl-3 text-ink-soft tabular-nums focus:text-ink focus:outline-none text-base sm:text-sm"
        />
      )}
      <input
        aria-label="Phone or email"
        value={national}
        onChange={(e) => {
          const typed = e.target.value;
          emit(looksLikeEmail(typed) ? typed : composeContact(code, typed));
        }}
        maxLength={80}
        disabled={disabled}
        placeholder={isEmail ? undefined : "170 1234567"}
        className="min-w-0 flex-1 rounded-lg bg-transparent px-3 py-1.5 focus:outline-none text-base sm:text-sm"
      />
    </div>
  );
}
