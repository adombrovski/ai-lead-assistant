"use client";

import { openChat } from "@/lib/session";

export function OpenChatButton() {
  return (
    <button
      type="button"
      onClick={openChat}
      className="rounded-full bg-amber px-6 py-3.5 font-semibold text-ink transition hover:bg-amber-deep hover:text-paper"
    >
      Ask the assistant
    </button>
  );
}
