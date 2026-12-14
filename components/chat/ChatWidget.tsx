"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { apiUrl } from "@/lib/embed/apiBase";
import { useEffect, useRef, useState } from "react";
import {
  CLOSE_CHAT_EVENT,
  getSessionId,
  OPEN_CHAT_EVENT,
  SEND_TEXT_EVENT,
} from "@/lib/session";
import { emitWidgetEvent } from "@/lib/embed/commands";
import { PhoneIcon } from "@/components/voice/CallButton";
import { ConfirmCard, type CardState } from "@/components/voice/ConfirmCard";
import { bookingError, newBooking, showWelcome } from "@/lib/chat/booking";
import { SERVICES } from "@/lib/clinic";
import { CallPill } from "@/components/voice/CallPill";
import { MessageText } from "@/components/chat/MessageText";
import { useKeyboardOpen } from "@/components/chat/useKeyboardOpen";
import { panelAboveKeyboard, shouldFocusInput } from "@/lib/chat/keyboard";
import { lockPageScroll, PHONE_QUERY, scrollsInside } from "@/lib/chat/pageLock";
import {
  CALL_STATE_LABEL,
  START_CALL_EVENT,
  useVoiceCall,
  VOICE_CONFIGURED,
} from "@/components/voice/useVoiceCall";
import {
  CONSENT_COPY,
  isConsentGiven,
  loadConsent,
  markConsentGiven,
  saveConsent,
} from "@/lib/consent";
import { buildTimeline } from "@/lib/voice/timeline";
import {
  canOfferDelete,
  nextDeleteState,
  type DeleteEvent,
  type DeleteState,
} from "@/lib/deleteFlow";

const MAX_CHARS = 1000;
const SUGGESTIONS = [
  "What are your opening hours?",
  "How much is whitening?",
  "I have a toothache",
];

type ToolOutput = { saved?: boolean; error?: string };
const SERVICE_NAMES = SERVICES.map((s) => s.name);

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  // Safe to read on first render: the checkbox only renders once the widget is opened.
  const [consent, setConsentState] = useState(loadConsent);
  // The chat tick and the call card tick are one choice, remembered across reloads.
  const [consentGiven, setConsentGiven] = useState(isConsentGiven);
  const setConsent = (value: boolean) => {
    setConsentState(value);
    saveConsent(value);
    if (value) deleteStep("activity");
    if (!value) setConsentGiven(false);
  };
  // Sending a message (or a confirmed card) with the tick gives consent: the tick is no longer shown.
  const giveConsent = () => {
    markConsentGiven();
    setConsentGiven(true);
  };
  const [deleteState, setDeleteState] = useState<DeleteState>("idle");
  const deleteStep = (event: DeleteEvent) =>
    setDeleteState((s) => nextDeleteState(s, event));
  // The "deleted" note stays briefly, then the button comes back for anything saved later.
  useEffect(() => {
    if (deleteState !== "done" && deleteState !== "error") return;
    const t = setTimeout(() => deleteStep("timeout"), 5000);
    return () => clearTimeout(t);
  }, [deleteState]);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  // On a phone, "Close chat" steps aside while the keyboard is up; the panel takes its place.
  const keyboard = useKeyboardOpen(panelRef, open);
  // While it is up, the panel fits the area visible above the keyboard.
  const keyboardBox = keyboard.open ? panelAboveKeyboard(keyboard) : null;
  // On a phone the open chat covers the site, so the site behind it stays still.
  useEffect(() => {
    if (!open) return;
    const phone = window.matchMedia(PHONE_QUERY);
    let unlock: (() => void) | null = null;
    // A swipe on the chat that has nothing in it to scroll would move the page on iPhone.
    const canScroll = (el: HTMLElement) =>
      /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1;
    const panel = panelRef.current;
    const onTouchMove = (e: TouchEvent) => {
      if (unlock && panel && !scrollsInside(e.target as HTMLElement, panel, canScroll)) e.preventDefault();
    };
    panel?.addEventListener("touchmove", onTouchMove, { passive: false });
    // A swipe on the site around the chat goes nowhere.
    const backdrop = backdropRef.current;
    const stop = (e: TouchEvent) => e.preventDefault();
    backdrop?.addEventListener("touchmove", stop, { passive: false });
    const apply = () => {
      if (phone.matches && !unlock) unlock = lockPageScroll(document, window);
      else if (!phone.matches && unlock) {
        unlock();
        unlock = null;
      }
    };
    apply();
    phone.addEventListener("change", apply);
    return () => {
      phone.removeEventListener("change", apply);
      panel?.removeEventListener("touchmove", onTouchMove);
      backdrop?.removeEventListener("touchmove", stop);
      unlock?.();
    };
  }, [open]);

  const [transport] = useState(
    () => new DefaultChatTransport({ api: apiUrl("/api/chat") }),
  );
  const { messages, sendMessage, status, error } = useChat({ transport });
  // A request saved by voice with spoken consent counts as consent given here too.
  const voice = useVoiceCall({
    onLeadSaved: () => {
      giveConsent();
      emitWidgetEvent(window, "lead-saved", { source: "voice" });
    },
  });
  const { card, setCard } = voice;
  useEffect(() => {
    if (card && card.status === "editing" && card.consent !== consent)
      setCard({ ...card, consent });
  }, [card, consent, setCard]);

  // The booking form opened from the welcome card; its tick is the chat's tick.
  const [booking, setBooking] = useState<CardState | null>(null);
  if (booking && booking.status === "editing" && booking.consent !== consent)
    setBooking({ ...booking, consent });
  const bookingRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (booking?.status === "editing") bookingRef.current?.scrollIntoView({ block: "nearest" });
  }, [booking?.status]);

  // While the form is open its own tick is the one to use; the chat's would be a second copy.
  const formOpen = booking?.status === "editing" || booking?.status === "sending";
  const hideChatTick = consentGiven || formOpen;

  async function sendBooking() {
    if (!booking) return;
    const sending: CardState = { ...booking, status: "sending", error: undefined };
    setBooking(sending);
    try {
      const res = await fetch(apiUrl("/api/request"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: getSessionId(), consent: booking.consent, details: booking.details }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.saved) {
        setBooking({ ...sending, status: "editing", error: bookingError(res.status, data) });
        return;
      }
      setBooking({ ...sending, status: "sent" });
      giveConsent();
      deleteStep("activity");
      emitWidgetEvent(window, "lead-saved", { source: "chat" });
    } catch {
      setBooking({ ...sending, status: "editing", error: bookingError(0, {}) });
    }
  }

  // Page buttons open the widget and start the call here, so chat and call share one interface.
  const startCallRef = useRef<() => void>(() => {});
  useEffect(() => {
    startCallRef.current = () => {
      setOpen(true);
      void voice.start(messages.length);
    };
  });
  const sendRef = useRef<(text: string) => void>(() => {});
  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onClose = () => setOpen(false);
    const onCall = () => startCallRef.current();
    const onSend = (e: Event) => {
      const text = (e as CustomEvent<unknown>).detail;
      if (typeof text === "string") sendRef.current(text);
    };
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    window.addEventListener(CLOSE_CHAT_EVENT, onClose);
    window.addEventListener(START_CALL_EVENT, onCall);
    window.addEventListener(SEND_TEXT_EVENT, onSend);
    return () => {
      window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
      window.removeEventListener(CLOSE_CHAT_EVENT, onClose);
      window.removeEventListener(START_CALL_EVENT, onCall);
      window.removeEventListener(SEND_TEXT_EVENT, onSend);
    };
  }, []);

  useEffect(() => {
    const phone = window.matchMedia(PHONE_QUERY).matches;
    if (shouldFocusInput({ open, onCall: voice.active, phone })) inputRef.current?.focus();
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

  // Tell the host page when a request is saved (chat tool result or the call card).
  const savedInChat = messages.filter((m) =>
    m.parts.some(
      (p) =>
        p.type === "tool-save_lead" &&
        "output" in p &&
        (p.output as ToolOutput)?.saved === true,
    ),
  ).length;
  const savedSeen = useRef(savedInChat);
  useEffect(() => {
    if (savedInChat > savedSeen.current)
      emitWidgetEvent(window, "lead-saved", { source: "chat" });
    savedSeen.current = savedInChat;
  }, [savedInChat]);

  function send(text: string) {
    const value = text.trim();
    if (!value || value.length > MAX_CHARS) return;
    if (busy || voice.active) return;
    // Consent and session are sent with each request, so ticking the box applies to the very next message.
    sendMessage(
      { text: value },
      {
        body: {
          sessionId: getSessionId(),
          consent,
          // The assistant hears about a request already sent through the form.
          bookedService: booking?.status === "sent" ? booking.details.service : undefined,
        },
      },
    );
    if (consent) giveConsent();
    deleteStep("activity");
    setInput("");
  } // nw("send", text) from the host page goes through the same path as typing.
  useEffect(() => {
    sendRef.current = (text) => {
      setOpen(true);
      send(text);
    };
  });

  async function deleteData() {
    deleteStep("start");
    try {
      const res = await fetch(apiUrl("/api/delete"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: getSessionId() }),
      });
      deleteStep(res.ok ? "succeeded" : "failed");
      // Deleting the data also withdraws the consent tick.
      if (res.ok) {
        setConsent(false);
        setBooking(null);
      }
    } catch {
      deleteStep("failed");
    }
  }

  return (
    <>
      <button
        type="button"
        hidden={keyboard.open}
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
        // Catches taps on the site behind the chat (phones only); the chat and its button sit above it.
        <div ref={backdropRef} aria-hidden className="fixed inset-0 z-30 touch-none sm:hidden" />
      )}

      {open && (
        <section
          ref={panelRef}
          id="nw-chat"
          aria-label="Chat with the Northwind Dental assistant"
          style={keyboardBox ?? undefined}
          className={`fixed right-5 z-40 flex w-[min(400px,calc(100vw-2.5rem))] ${
            keyboardBox ? "" : "bottom-22 h-[min(640px,calc(100dvh-7rem))]"
          } flex-col overflow-hidden rounded-3xl border border-mist bg-paper shadow-[0_32px_64px_-24px_rgba(23,42,58,0.45)]`}
        >
          <header className="flex h-[67px] shrink-0 items-center justify-between gap-3 border-b border-mist px-5">
            <div>
              <h2 className="font-display text-lg font-semibold">
                Northwind Dental assistant
              </h2>
            </div>
            {VOICE_CONFIGURED &&
              (voice.active ? null : (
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
            className="relative flex-1 space-y-3 overflow-y-auto overscroll-contain px-5 py-4"
            aria-live="polite"
          >
            {showWelcome({ messages: messages.length, calls: voice.calls.length, booking: booking !== null }) && (
              <div data-welcome-card className="rounded-2xl border border-mist bg-porcelain p-4">
                <p className="font-semibold">Welcome to Northwind Dental</p>
                <p className="mt-1 text-ink-soft">
                  Ask about treatments, prices, hours or insurance, or book a
                  visit straight away. The front desk confirms within one
                  working day.
                </p>
                <button
                  type="button"
                  onClick={() => setBooking(newBooking(consent))}
                  className="mt-3 rounded-full bg-amber px-5 py-2 font-semibold text-ink transition hover:bg-amber-deep"
                >
                  Make an appointment
                </button>
              </div>
            )}

            {booking && (
              <div ref={bookingRef} className="[&>*]:mt-0">
                <ConfirmCard
                  card={booking}
                  onChange={(next) => {
                    if (next.consent !== consent) setConsent(next.consent);
                    setBooking(next);
                  }}
                  onSubmit={sendBooking}
                  consentGiven={consentGiven}
                  title="Make an appointment"
                  hint="Leave your details and the front desk will confirm your visit."
                  submitLabel="Send request"
                  services={SERVICE_NAMES}
                  onCancel={() => setBooking(null)}
                />
              </div>
            )}

            {messages.length === 0 && voice.calls.length === 0 && !formOpen && (
              <div className="space-y-3">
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
                        onChange={(next) => {
                          if (next.consent !== consent)
                            setConsent(next.consent);
                          voice.setCard(next);
                        }}
                        onSubmit={async () => {
                          if (await voice.confirmCard()) {
                            giveConsent();
                            emitWidgetEvent(window, "lead-saved", {
                              source: "voice",
                            });
                          }
                        }}
                        consentGiven={consentGiven}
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
                            <MessageText
                              text={part.text}
                              onDark={m.role === "user"}
                            />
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

          {voice.active ? (
            <div className="flex justify-center border-t border-mist px-5 py-4">
              <CallPill
                state={voice.state}
                startedAt={voice.startedAt}
                onHangUp={voice.stop}
              />
            </div>
          ) : (
            <div
              className={`space-y-2 border-t border-mist px-5 ${hideChatTick ? "py-5" : "pt-3 pb-4"}`}
            >
              {!hideChatTick && (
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
                  placeholder="Type your question…"
                  className="block max-h-32 min-h-12 flex-1 resize-none rounded-2xl border border-mist bg-porcelain px-4 py-2.5 leading-[26px] outline-none focus:border-fjord"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="h-12 shrink-0 rounded-2xl bg-amber px-5 font-semibold text-ink transition hover:bg-amber-deep hover:text-paper disabled:opacity-40"
                >
                  Send
                </button>
              </form>

              {/* Counter and "Delete my data" step aside while the keyboard is up. */}
              {!keyboard.open && (
                <div className="flex items-center justify-between text-xs text-ink-soft">
                  <span>
                    {input.length}/{MAX_CHARS}
                  </span>
                  {deleteState === "idle" &&
                    canOfferDelete(consentGiven, deleteState) && (
                      <button
                        type="button"
                        onClick={() => deleteStep("ask")}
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
                        onClick={() => deleteStep("cancel")}
                        className="underline"
                      >
                        Cancel
                      </button>
                    </span>
                  )}
                  {deleteState === "deleting" && (
                    <span role="status">Deleting…</span>
                  )}
                  {deleteState === "done" && (
                    <span role="status">Your data was deleted.</span>
                  )}
                  {deleteState === "error" && (
                    <span role="alert" className="flex gap-3 text-hot">
                      <span>Deleting failed.</span>
                      <button
                        type="button"
                        onClick={() => deleteStep("ask")}
                        className="font-semibold underline"
                      >
                        Try again
                      </button>
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </>
  );
}
