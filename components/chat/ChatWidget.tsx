"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { getSessionId, OPEN_CHAT_EVENT } from "@/lib/session";
import { CallButton } from "@/components/voice/CallButton";

const MAX_CHARS = 1000;
const CONSENT_COPY = "I agree that Northwind Dental may store my contact details to contact me";
const SUGGESTIONS = ["What are your opening hours?", "How much is whitening?", "I have a toothache"];

type ToolOutput = { saved?: boolean; error?: string };

export function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [consent, setConsent] = useState(false);
  const [deleteState, setDeleteState] = useState<"idle" | "confirm" | "done" | "error">("idle");
  const consentRef = useRef(false);
  const sessionRef = useRef<string>("");
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  consentRef.current = consent;

  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: "/api/chat",
      body: () => ({ sessionId: sessionRef.current, consent: consentRef.current }),
    }),
  });

  useEffect(() => {
    sessionRef.current = getSessionId();
    const onOpen = () => setOpen(true);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, status]);

  const busy = status === "submitted" || status === "streaming";
  const askedForConsent = messages.some((m) =>
    m.parts.some((p) => p.type === "tool-save_lead" && "output" in p && (p.output as ToolOutput)?.error === "consent_required"),
  );

  function send(text: string) {
    const value = text.trim();
    if (!value || busy || value.length > MAX_CHARS) return;
    sendMessage({ text: value });
    setInput("");
  }

  async function deleteData() {
    try {
      const res = await fetch("/api/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session_id: sessionRef.current }),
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
        className="fixed right-5 bottom-5 z-40 flex items-center gap-2 rounded-full bg-ink px-5 py-3.5 font-medium text-porcelain shadow-[0_12px_32px_-12px_rgba(23,42,58,0.7)] transition hover:bg-fjord"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" strokeLinejoin="round" />
        </svg>
        {open ? "Close chat" : "Ask the assistant"}
      </button>

      {open && (
        <section
          id="nw-chat"
          aria-label="Chat with the Northwind Dental assistant"
          className="fixed right-5 bottom-22 z-40 flex h-[min(640px,calc(100dvh-7rem))] w-[min(400px,calc(100vw-2.5rem))] flex-col overflow-hidden rounded-3xl border border-mist bg-paper shadow-[0_32px_64px_-24px_rgba(23,42,58,0.45)]"
        >
          <header className="flex items-start justify-between gap-3 border-b border-mist px-5 py-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Northwind Dental assistant</h2>
              <p className="text-sm text-ink-soft">Answers from our clinic information. Replies instantly.</p>
            </div>
            <CallButton compact />
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-5 py-4" aria-live="polite">
            {messages.length === 0 && (
              <div className="space-y-3">
                <p className="text-ink-soft">
                  Hi! Ask about treatments, prices, hours or insurance — or tell me what you need and I&apos;ll pass your
                  request to our front desk.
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

            {messages.map((m) => (
              <div key={m.id} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
                <div className="max-w-[85%] space-y-2">
                  {m.parts.map((part, i) => {
                    if (part.type === "text" && part.text.trim()) {
                      return (
                        <p
                          key={i}
                          className={`whitespace-pre-wrap rounded-2xl px-4 py-2.5 ${
                            m.role === "user" ? "rounded-br-md bg-ink text-porcelain" : "rounded-bl-md bg-porcelain"
                          }`}
                        >
                          {part.text}
                        </p>
                      );
                    }
                    if (part.type === "tool-save_lead" && part.state === "output-available") {
                      const out = part.output as ToolOutput;
                      if (out?.saved) {
                        return (
                          <p key={i} className="text-sm font-medium text-fjord">
                            ✓ Request sent to the front desk
                          </p>
                        );
                      }
                    }
                    return null;
                  })}
                </div>
              </div>
            ))}

            {status === "submitted" && <p className="text-sm text-ink-soft">Typing…</p>}
            {error && (
              <p role="alert" className="text-sm text-hot">
                The assistant could not reply. Check your connection and send the message again.
              </p>
            )}
          </div>

          <div className="space-y-2 border-t border-mist px-5 py-3">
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
                className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-mist bg-porcelain px-4 py-2.5 outline-none focus:border-fjord"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="h-11 rounded-2xl bg-amber px-4 font-semibold text-ink transition hover:bg-amber-deep hover:text-paper disabled:opacity-40"
              >
                Send
              </button>
            </form>

            <div className="flex items-center justify-between text-xs text-ink-soft">
              <span>
                {input.length}/{MAX_CHARS}
              </span>
              {deleteState === "idle" && (
                <button type="button" onClick={() => setDeleteState("confirm")} className="underline">
                  Delete my data
                </button>
              )}
              {deleteState === "confirm" && (
                <span className="flex gap-3">
                  <span>Delete your saved requests?</span>
                  <button type="button" onClick={deleteData} className="font-semibold text-hot underline">
                    Delete
                  </button>
                  <button type="button" onClick={() => setDeleteState("idle")} className="underline">
                    Cancel
                  </button>
                </span>
              )}
              {deleteState === "done" && <span role="status">Your data was deleted.</span>}
              {deleteState === "error" && (
                <span role="alert" className="text-hot">
                  Deleting failed. Try again in a minute.
                </span>
              )}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
