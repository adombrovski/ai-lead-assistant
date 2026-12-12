"use client";

import { useEffect, useState } from "react";
import {
  CALL_STATE_LABEL,
  type CallState,
} from "@/components/voice/useVoiceCall";

function elapsed(since: number | null, now: number): string {
  if (!since) return "0:00";
  const s = Math.max(0, Math.floor((now - since) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** The in-call control: status, call timer and a round hang-up button. */
export function CallPill({
  state,
  startedAt,
  onHangUp,
}: {
  state: CallState;
  startedAt: number | null;
  onHangUp: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div
      role="status"
      className="flex w-72 max-w-full items-center gap-3 rounded-full bg-ink py-1.5 pr-1.5 pl-5 text-porcelain"
    >
      <span
        aria-hidden
        className={`size-2.5 rounded-full ${state === "connecting" ? "bg-amber" : "animate-pulse bg-hot"}`}
      />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {CALL_STATE_LABEL[state]}
      </span>
      <span className="text-sm text-porcelain/60 tabular-nums">
        {elapsed(startedAt, now)}
      </span>
      <button
        type="button"
        onClick={onHangUp}
        aria-label="End call"
        title="End call"
        className="grid size-10 shrink-0 place-items-center rounded-full bg-hot text-paper transition hover:brightness-110"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5 rotate-[135deg]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}
