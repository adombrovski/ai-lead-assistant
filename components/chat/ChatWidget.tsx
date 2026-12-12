"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getSessionId, OPEN_CHAT_EVENT } from "@/lib/session";
import { PhoneIcon } from "@/components/voice/CallButton";
import { ConfirmCard } from "@/components/voice/ConfirmCard";
import {
  CALL_STATE_LABEL,
  START_CALL_EVENT,
  useVoiceCall,
  VOICE_CONFIGURED,
} from "@/components/voice/useVoiceCall";
import { CONSENT_COPY } from "@/lib/consent";
import { buildTimeline } from "@/lib/voice/timeline";

const MAX_CHARS = 1000;
const SUGGESTIONS = [
  "What are your opening hours?",
  "How much is whitening?",
  "I have a toothache",
];

type ToolOutput = { saved?: boolean; error?: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [consent, setConsent] = useState(false);
  const [deleteState, setDeleteState] = useState<
    "idle" | "confirm" | "done" | "error"
  >("idle");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const [transport] = useState(
    () => new DefaultChatTransport({ api: "/api/chat" }),
  );
  const { messages, sendMessage, status, error } = useChat({ transport });
  const voice = useVoiceCall();

  // Page buttons open the widget and start the call here, so chat and call share one interface.
  const startCallRef = useRef<() => void>(() => {});
  useEffect(() => {
    startCallRef.current = () => {
      setOpen(true);
      void voice.start(messages.length);
    };
  });
  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onCall = () => startCallRef.current();
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    window.addEventListener(START_CALL_EVENT, onCall);
    return () => {
      window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
      window.removeEventListener(START_CALL_EVENT, onCall);
    };
  }, []);

  useEffect(() => {
    if (open && !voice.active) inputRef.current?.focus();
  }, [open, voice.active]);

  // Follow the conversation; while the confirmation card is open, keep it in view.
  const cardStatus = voice.card?.status;
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const cardEl =
      cardStatus === "editing"
        ? el.querySelector<HTMLElement>("[data-confirm-card]")
        : null;
    el.scrollTo({
      top: cardEl ? cardEl.offsetTop - 12 : el.scrollHeight,
      behavior: "smooth",
    });
  }, [messages, status, voice.calls, voice.notice, cardStatus]);

  const lastCallId = voice.calls[voice.calls.length - 1]?.id;
  const timeline = buildTimeline(messages.length, voice.calls);

  const busy = status === "submitted" || status === "streaming";
  const askedForConsent = messages.some((m) =>
    m.parts.some(
      (p) =>
        p.type === "tool-save_lead" &&
        "output" in p &&
        (p.output as ToolOutput)?.error === "consent_required",
    ),
  );

  function send(text: string) {
    const value = text.trim();
    if (!value || value.length > MAX_CHARS) return;
    if (voice.active) {
      if (voice.sendText(value)) setInput("");
      return;
    }
    if (busy) return;
    // Consent and session are sent with each request, so ticking the box applies to the very next message.
    sendMessage(
      { text: value },
      { body: { sessionId: getSessionId(), consent } },
    );
    setInput("");
  }

  async function deleteData() {
    try {
      const res = await fetch("/api/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: getSessionId() }),
      });
      setDeleteState(res.ok ? "done" : "error");
    } catch {
      setDeleteState("error");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="nw-chat"
        className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full bg-ink px-5 py-3.5 font-medium text-porcelain transition hover:bg-fjord"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path
            d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z"
            strokeLinejoin="round"
          />
        </svg>
        {voice.active && !open ? (
          <>
            <span
              aria-hidden
              className="size-2 animate-pulse rounded-full bg-hot"
            />
            On a call
          </>
        ) : open ? (
          "Close chat"
        ) : (
          "Ask the assistant"
        )}
      </button>

      {open && (
        <section
          id="nw-chat"
          aria-label="Chat with the Northwind Dental assistant"
          className="fixed right-5 bottom-22 z-40 flex h-[min(640px,calc(100dvh-7rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-mist bg-paper shadow-[0_32px_64px_-24px_rgba(23,42,58,0.45)]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-mist px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Northwind Dental assistant
              </h2>
            </div>
            {VOICE_CONFIGURED &&
              (voice.active ? (
                <button
                  type="button"
                  onClick={voice.stop}
                  className="shrink-0 rounded-full border border-hot px-3 py-1.5 text-sm font-medium text-hot"
                >
                  End call
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCallRef.current()}
                  className="flex shrink-0 items-center gap-1.5 rounded-full border border-mist px-3 py-1.5 text-sm font-medium hover:border-fjord hover:text-fjord"
                >
                  <PhoneIcon className="size-3.5" />
                  Call
                </button>
              ))}
          </header>

          <div
            ref={listRef}
            className="relative flex-1 space-y-3 overflow-y-auto px-5 py-4"
            aria-live="polite"
          >
            {messages.length === 0 && voice.calls.length === 0 && (
              <div className="space-y-3">
                <p className="text-ink-soft">
                  Hi! Ask about treatments, prices, hours or insurance — or tell
                  me what you need and I&apos;ll pass your request to our front
                  desk.
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="rounded-full border border-mist px-3 py-1.5 text-sm hover:border-fjord hover:text-fjord"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {timeline.map((item) => {
              if (item.kind === "call") {
                const call = voice.calls.find((c) => c.id === item.id)!;
                const isLast = call.id === lastCallId;
                const live = isLast && voice.active;
                return (
                  <div
                    key={`call-${call.id}`}
                    className="rounded-2xl border border-mist bg-porcelain/60 p-3"
                  >
                    <p className="flex items-center gap-2 text-xs font-medium text-ink-soft">
                      <PhoneIcon className="size-3.5" />
                      Voice call
                      {isLast && voice.state !== "idle" && (
                        <span
                          className={`flex items-center gap-1.5 ${live ? "text-hot" : ""}`}
                        >
                          ·{" "}
                          {live && (
                            <span
                              aria-hidden
                              className="size-1.5 animate-pulse rounded-full bg-hot"
                            />
                          )}
                          {CALL_STATE_LABEL[voice.state]}
                        </span>
                      )}
                    </p>
                    {call.captions.length === 0 && live && (
                      <p className="mt-2 text-sm text-ink-soft">
                        Say hello — the assistant is listening.
                      </p>
                    )}
                    <div className="mt-2 space-y-2">
                      {call.captions.map((c, i) => (
                        <div
                          key={i}
                          className={
                            c.role === "user"
                              ? "flex justify-end"
                              : "flex justify-start"
                          }
                        >
                          <p
                            className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm ${
                              c.role === "user"
                                ? "rounded-br-md bg-ink text-porcelain"
                                : "rounded-bl-md bg-paper"
                            }`}
                          >
                            {c.text}
                          </p>
                        </div>
                      ))}
                    </div>
                    {isLast && voice.card && (
                      <ConfirmCard
                        card={voice.card}
                        onChange={voice.setCard}
                        onSubmit={voice.confirmCard}
                      />
                    )}
                  </div>
                );
              }
              const m = messages[item.index];
              return (
                <div
                  key={m.id}
                  className={
                    m.role === "user"
                      ? "flex justify-end"
                      : "flex justify-start"
                  }
                >
                  <div className="max-w-[85%] space-y-2">
                    {m.parts.map((part, i) => {
                      if (part.type === "text" && part.text.trim()) {
                        return (
                          <p
                            key={i}
                            className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 ${
                              m.role === "user"
                                ? "rounded-br-md bg-ink text-porcelain"
                                : "rounded-bl-md bg-porcelain"
                            }`}
                          >
                            {part.text}
                          </p>
                        );
                      }
                      if (
                        part.type === "tool-save_lead" &&
                        part.state === "output-available"
                      ) {
                        const out = part.output as ToolOutput;
                        if (out?.saved) {
                          return (
                            <p
                              key={i}
                              className="text-sm font-medium text-fjord"
                            >
                              ✓ Request sent to the front desk
                            </p>
                          );
                        }
                      }
                      return null;
                    })}
                  </div>
                </div>
              );
            })}

            {voice.notice && (
              <p role="alert" className="text-sm text-hot">
                {voice.notice}
              </p>
            )}

            {status === "submitted" && (
              <p className="text-sm text-ink-soft">Typing…</p>
            )}
            {error && (
              <p role="alert" className="text-sm text-hot">
                The assistant could not reply. Check your connection and send
                the message again.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-mist px-5 py-3">
            {voice.active && (
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="size-2.5 animate-pulse rounded-full bg-hot"
                />
                <p className="text-sm">
                  <span className="font-semibold">On a call</span>
                  <span className="text-ink-soft">
                    {" "}
                    · {CALL_STATE_LABEL[voice.state]}
                  </span>
                </p>
                <button
                  type="button"
                  onClick={voice.stop}
                  className="ml-auto rounded-full bg-hot px-4 py-1.5 text-sm font-semibold text-paper"
                >
                  End call
                </button>
              </div>
            )}
            {!voice.active && (
              <label
                className={`flex items-start gap-2 text-sm ${askedForConsent && !consent ? "rounded-lg bg-amber/20 p-2" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-1 size-4 accent-fjord"
                />
                <span>
                  {CONSENT_COPY} (
                  <Link href="/privacy" className="underline" target="_blank">
                    privacy note
                  </Link>
                  ).
                </span>
              </label>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
              className="flex items-end gap-2"
            >
              <label htmlFor="nw-chat-input" className="sr-only">
                Your message
              </label>
              <textarea
                id="nw-chat-input"
                ref={inputRef}
                value={input}
                maxLength={MAX_CHARS}
                rows={1}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder={
                  voice.active
                    ? "Type to the assistant on the call…"
                    : "Type your question…"
                }
                className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-mist bg-porcelain px-4 py-2.5 outline-none focus:border-fjord"
              />
              <button
                type="submit"
                disabled={(busy && !voice.active) || !input.trim()}
                className="h-11 rounded-2xl bg-amber px-4 font-semibold text-ink transition hover:bg-amber-deep hover:text-paper disabled:opacity-40"
              >
                Send
              </button>
            </form>

            {!voice.active && (
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>
                  {input.length}/{MAX_CHARS}
                </span>
                {deleteState === "idle" && (
                  <button
                    type="button"
                    onClick={() => setDeleteState("confirm")}
                    className="underline"
                  >
                    Delete my data
                  </button>
                )}
                {deleteState === "confirm" && (
                  <span className="flex gap-3">
                    <span>Delete your saved requests?</span>
                    <button
                      type="button"
                      onClick={deleteData}
                      className="font-semibold text-hot underline"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteState("idle")}
                      className="underline"
                    >
                      Cancel
                    </button>
                  </span>
                )}
                {deleteState === "done" && (
                  <span role="status">Your data was deleted.</span>
                )}
                {deleteState === "error" && (
                  <span role="alert" className="text-hot">
                    Deleting failed. Try again in a minute.
                  </span>
                )}
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
