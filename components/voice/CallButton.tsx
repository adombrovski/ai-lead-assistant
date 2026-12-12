"use client";

import type Vapi from "@vapi-ai/web";
import { useEffect, useRef, useState } from "react";
import { getSessionId } from "@/lib/session";
import { cardEventFromMessage, mergeCardDetails } from "@/lib/vapi/details";
import { ConfirmCard, type CardState } from "@/components/voice/ConfirmCard";

type CallState = "idle" | "connecting" | "listening" | "speaking" | "ended" | "error";
type Caption = { role: "user" | "assistant"; text: string };

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
const ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;

// A fresh Vapi client per call: reusing one across calls stacks its internal
// listeners, so every caption arrives twice from the second call on.
async function createVapi(): Promise<Vapi> {
  const { default: VapiClient } = await import("@vapi-ai/web");
  return new VapiClient(PUBLIC_KEY!);
}

const STATE_LABEL: Record<CallState, string> = {
  idle: "",
  connecting: "Connecting…",
  listening: "Listening",
  speaking: "Assistant speaking",
  ended: "Call ended",
  error: "",
};

export function CallButton({ compact = false }: { compact?: boolean }) {
  const [state, setState] = useState<CallState>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [card, setCard] = useState<CardState | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const panelBodyRef = useRef<HTMLDivElement | null>(null);

  // Keep the confirmation card (or, before it appears, the newest caption) in view.
  const cardStatus = card?.status;
  useEffect(() => {
    const el = panelBodyRef.current;
    if (!el) return;
    const cardEl = el.querySelector<HTMLElement>("[data-confirm-card]");
    el.scrollTo({ top: cardEl ? cardEl.offsetTop - 8 : el.scrollHeight, behavior: "smooth" });
  }, [captions, cardStatus]);
  const vapiRef = useRef<Vapi | null>(null);
  const callIdRef = useRef<string | undefined>(undefined);
  const active = state === "connecting" || state === "listening" || state === "speaking";

  useEffect(() => () => void vapiRef.current?.stop(), []);

  if (!PUBLIC_KEY || !ASSISTANT_ID) {
    return compact ? null : (
      <p className="text-sm text-ink-soft">Voice calls are not configured on this deployment.</p>
    );
  }

  /** Asks the browser for the microphone before the call, so the permission prompt shows up front. */
  async function ensureMicrophone(): Promise<string | null> {
    if (!navigator.mediaDevices?.getUserMedia) {
      return "This browser can't use a microphone here. Open the site in Chrome, Safari or Firefox.";
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      return null;
    } catch (err) {
      const name = (err as DOMException)?.name;
      if (name === "NotAllowedError") {
        return "Microphone access is blocked. Click the lock icon in the address bar, set Microphone to Allow, reload the page and try again. On a Mac, also check System Settings → Privacy & Security → Microphone.";
      }
      if (name === "NotFoundError") return "No microphone was found. Connect one and try again.";
      return "The microphone could not be started. Check it and try again.";
    }
  }

  async function start() {
    setNotice(null);
    setCaptions([]);
    setCard(null);
    setPanelOpen(true);
    callIdRef.current = undefined;
    setState("connecting");
    const micProblem = await ensureMicrophone();
    if (micProblem) {
      setState("idle");
      setNotice(micProblem);
      return;
    }
    try {
      const sessionId = getSessionId();
      const gate = await fetch("/api/voice/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId }),
      }).then((r) => r.json());
      if (!gate.ok) {
        setState("idle");
        setNotice(gate.message ?? gate.error ?? "Calls are unavailable right now.");
        return;
      }

      const previous = vapiRef.current;
      vapiRef.current = null;
      if (previous) {
        previous.removeAllListeners();
        await previous.stop().catch(() => {});
      }
      const vapi = await createVapi();
      vapiRef.current = vapi;
      vapi.on("call-start", () => setState("listening"));
      vapi.on("speech-start", () => setState("speaking"));
      vapi.on("speech-end", () => setState("listening"));
      vapi.on("call-end", () => setState("ended"));
      vapi.on("error", (err) => {
        // Vapi reports a normal server-side hang-up (e.g. silence timeout) as an "ejected" error.
        if (err?.error?.error?.type === "ejected" || err?.errorMsg === "Meeting has ended") {
          setState("ended");
          return;
        }
        console.error("Vapi error", err);
        setState("error");
        const name = err?.error?.name;
        setNotice(
          name === "NotAllowedError"
            ? "Microphone access is blocked. Allow the microphone for this site (lock icon in the address bar) and try again."
            : name === "TypeError" && String(err?.type ?? "").startsWith("microphone")
              ? "This browser can't use a microphone here. Open the site in Chrome, Safari or Firefox."
              : "The call dropped. Check your microphone and connection, then try again.",
        );
      });
      vapi.on("message", (msg) => {
        if (msg?.type === "tool-calls") {
          const ev = cardEventFromMessage(msg);
          if (ev?.kind === "show") {
            setCard((c) => ({ details: mergeCardDetails(c?.details, ev.details), consent: c?.consent ?? false, status: "editing" }));
          }
          if (ev?.kind === "saved") setCard((c) => (c ? { ...c, status: "sent" } : c));
        }
        if (msg?.type === "transcript" && msg.transcriptType === "final" && typeof msg.transcript === "string") {
          const role = msg.role === "user" ? "user" : "assistant";
          const text = msg.transcript.trim();
          setCaptions((c) => {
            const last = c[c.length - 1];
            if (last && last.role === role && last.text === text) return c;
            return [...c.slice(-5), { role, text }];
          });
        }
      });
      const call = await vapi.start(ASSISTANT_ID!, { metadata: { session_id: sessionId } });
      callIdRef.current = call?.id;
    } catch (err) {
      console.error(err);
      setState("error");
      setNotice("The call could not start. Allow microphone access and try again.");
    }
  }

  /** "Confirm and send" on the card: save the checked details, then tell the assistant. */
  async function confirmCard() {
    if (!card) return;
    setCard({ ...card, status: "sending", error: undefined });
    try {
      const res = await fetch("/api/voice/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId: getSessionId(), consent: card.consent, details: card.details, callId: callIdRef.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.saved) {
        const error =
          data.error === "invalid_input"
            ? "Please check the phone number or email."
            : data.error === "consent_required"
              ? "Please tick the consent box."
              : typeof data.error === "string" && res.status === 429
                ? data.error
                : "Could not send. Please try again.";
        setCard({ ...card, status: "editing", error });
        return;
      }
      setCard({ ...card, status: "sent" });
      if (vapiRef.current && (state === "listening" || state === "speaking")) {
        vapiRef.current.send({
          type: "add-message",
          message: {
            role: "system",
            content:
              "The caller pressed Confirm and send on the screen; the request is saved. Thank them, say the front desk will confirm within one working day, and do not call save_lead.",
          },
          triggerResponseEnabled: true,
        });
      }
    } catch {
      setCard({ ...card, status: "editing", error: "Could not send. Please try again." });
    }
  }

  async function stop() {
    await vapiRef.current?.stop();
    setState("ended");
  }

  return (
    <div className={compact ? "shrink-0 text-right" : ""}>
      <button
        type="button"
        onClick={active ? stop : start}
        className={
          compact
            ? `rounded-full border px-3 py-1.5 text-sm font-medium ${active ? "border-hot text-hot" : "border-mist hover:border-fjord hover:text-fjord"}`
            : `flex items-center gap-2 rounded-full border-2 px-6 py-3 font-semibold transition ${
                active ? "border-hot text-hot" : "border-ink hover:bg-ink hover:text-porcelain"
              }`
        }
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" strokeLinejoin="round" />
        </svg>
        {active ? "End call" : compact ? "Call" : "Call the assistant"}
      </button>
      {!compact && <p className="mt-1.5 pl-1 text-xs text-ink-soft">Voice: English</p>}

      <div aria-live="polite" className="sr-only">
        {STATE_LABEL[state]}
      </div>
      {notice && (
        <p role="alert" className={`mt-2 text-sm text-hot ${compact ? "max-w-48" : ""}`}>
          {notice}
        </p>
      )}

      {panelOpen && (active || captions.length > 0 || card) && (
        <section
          aria-label="Voice call"
          className="fixed inset-x-3 bottom-3 z-[60] flex max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-2xl border border-mist bg-paper text-left text-sm text-ink shadow-xl sm:inset-x-auto sm:bottom-6 sm:left-6 sm:w-[24rem]"
        >
          <header className="flex items-center gap-2 border-b border-mist px-4 py-3">
            {active && <span aria-hidden className="size-2 animate-pulse rounded-full bg-hot" />}
            <p className="font-semibold">{STATE_LABEL[state] || "Voice call"}</p>
            <div className="ml-auto flex items-center gap-2">
              {active ? (
                <button type="button" onClick={stop} className="rounded-full border border-hot px-3 py-1 text-xs font-medium text-hot">
                  End call
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  aria-label="Close call panel"
                  className="rounded-full px-2 py-1 text-ink-soft hover:text-ink"
                >
                  ✕
                </button>
              )}
            </div>
          </header>
          <div ref={panelBodyRef} className="relative overflow-y-auto px-4 pb-4">
            {captions.length > 0 && (
              <ul className="mt-3 space-y-1">
                {captions.map((c, i) => (
                  <li key={i} className={c.role === "user" ? "text-ink" : "text-fjord"}>
                    <span className="font-medium">{c.role === "user" ? "You: " : "Assistant: "}</span>
                    {c.text}
                  </li>
                ))}
              </ul>
            )}
            {card && <ConfirmCard card={card} onChange={setCard} onSubmit={confirmCard} />}
          </div>
        </section>
      )}
    </div>
  );
}
