"use client";

import { requestCall, VOICE_CONFIGURED } from "@/components/voice/useVoiceCall";

export function PhoneIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2">
      <path
        d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Landing-page call button: the call itself runs inside the chat widget. */
export function CallButton() {
  if (!VOICE_CONFIGURED) {
    return <p className="text-sm text-ink-soft">Voice calls are not configured on this deployment.</p>;
  }
  return (
    <div>
      <button
        type="button"
        onClick={requestCall}
        className="flex items-center gap-2 rounded-full border-2 border-ink px-6 py-3 font-semibold transition hover:bg-ink hover:text-porcelain"
      >
        <PhoneIcon />
        Call the assistant
      </button>
      <p className="mt-1.5 pl-1 text-xs text-ink-soft">Voice: English</p>
    </div>
  );
}
