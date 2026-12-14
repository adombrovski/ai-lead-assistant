"use client";

import type Vapi from "@vapi-ai/web";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSessionId } from "@/lib/session";
import { apiUrl } from "@/lib/embed/apiBase";
import { cardEventFromMessage, mergeCardDetails } from "@/lib/vapi/details";
import { appendCaption, type Caption } from "@/lib/voice/timeline";
import { startRingback } from "@/lib/voice/ringback";
import type { CardState } from "@/components/voice/ConfirmCard";

export type CallState =
  "idle" | "connecting" | "listening" | "speaking" | "ended" | "error";
export type VoiceCall = { id: number; at: number; captions: Caption[] };

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPI_PUBLIC_KEY;
const ASSISTANT_ID = process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID;
/** Local development only: a scripted call instead of Vapi (no mic, no network, no cost). */
const MOCK = process.env.NEXT_PUBLIC_VAPI_MOCK === "1";
export const VOICE_CONFIGURED = MOCK || Boolean(PUBLIC_KEY && ASSISTANT_ID);

export const CALL_STATE_LABEL: Record<CallState, string> = {
  idle: "",
  connecting: "Connecting…",
  listening: "Listening",
  speaking: "Assistant speaking",
  ended: "Call ended",
  error: "Call failed",
};

/** Page buttons ask the chat widget to start a call through this event. */
export const START_CALL_EVENT = "nw:start-call";
export function requestCall() {
  window.dispatchEvent(new Event(START_CALL_EVENT));
}

// A fresh Vapi client per call: reusing one across calls stacks its internal
// listeners, so every caption arrives twice from the second call on.
async function createVapi(): Promise<Vapi> {
  if (MOCK) {
    const { MockVapi } = await import("@/lib/voice/mockVapi");
    return new MockVapi() as unknown as Vapi;
  }
  const { default: VapiClient } = await import("@vapi-ai/web");
  return new VapiClient(PUBLIC_KEY!);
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
    if (name === "NotFoundError")
      return "No microphone was found. Connect one and try again.";
    return "The microphone could not be started. Check it and try again.";
  }
}

/** One voice call at a time, with its live transcript and the on-screen confirmation card. */
/** onLeadSaved: the assistant saved a request during the call (spoken consent, no card). */
export function useVoiceCall({
  onLeadSaved,
}: { onLeadSaved?: () => void } = {}) {
  const onLeadSavedRef = useRef(onLeadSaved);
  useEffect(() => {
    onLeadSavedRef.current = onLeadSaved;
  });
  const [state, setStateRaw] = useState<CallState>("idle");
  const [notice, setNotice] = useState<string | null>(null);
  const [calls, setCalls] = useState<VoiceCall[]>([]);
  const [card, setCard] = useState<CardState | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const stateRef = useRef<CallState>("idle");
  const vapiRef = useRef<Vapi | null>(null);
  const callIdRef = useRef<string | undefined>(undefined);
  const ticketRef = useRef<string | undefined>(undefined);
  const nextId = useRef(1);
  // The call being started; "End call" clears it, and every step of start() checks it.
  const currentCallRef = useRef<number | null>(null);
  const dropEmptyRef = useRef<() => void>(() => {});

  const setState = useCallback((s: CallState) => {
    stateRef.current = s;
    setStateRaw(s);
  }, []);

  useEffect(() => () => void vapiRef.current?.stop(), []);

  // A soft ring while the call connects; it stops as soon as the call is no longer connecting
  // (answered, failed, blocked microphone or cancelled).
  const stopRingRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    if (state === "connecting") return;
    stopRingRef.current?.();
    stopRingRef.current = null;
  }, [state]);
  useEffect(() => () => stopRingRef.current?.(), []);

  const active =
    state === "connecting" || state === "listening" || state === "speaking";

  /** Starts a call; `at` is the number of chat messages before it, for placing it in the conversation. */
  async function start(at: number) {
    if (!VOICE_CONFIGURED) return;
    const s = stateRef.current;
    if (s === "connecting" || s === "listening" || s === "speaking") return;

    setNotice(null);
    setCard(null);
    setStartedAt(null);
    callIdRef.current = undefined;
    const id = nextId.current++;
    currentCallRef.current = id;
    setCalls((list) => [...list, { id, at, captions: [] }]);
    setState("connecting");
    // Started here, still inside the tap: phones only allow sound that a tap started.
    stopRingRef.current?.();
    stopRingRef.current = startRingback();

    const addCaption = (caption: Caption) =>
      setCalls((list) =>
        list.map((c) =>
          c.id === id
            ? { ...c, captions: appendCaption(c.captions, caption) }
            : c,
        ),
      );
    const dropIfEmpty = () =>
      setCalls((list) =>
        list.filter((c) => c.id !== id || c.captions.length > 0),
      );
    dropEmptyRef.current = dropIfEmpty;
    // "End call" pressed while this call was still connecting.
    const cancelled = () => currentCallRef.current !== id;

    const micProblem = MOCK ? null : await ensureMicrophone();
    if (cancelled()) return;
    if (micProblem) {
      setState("idle");
      setNotice(micProblem);
      dropIfEmpty();
      return;
    }
    try {
      const sessionId = getSessionId();
      const gate = MOCK
        ? { ok: true }
        : await fetch(apiUrl("/api/voice/start"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sessionId }),
          }).then((r) => r.json());
      if (cancelled()) return;
      if (!gate.ok) {
        setState("idle");
        setNotice(
          gate.message ?? gate.error ?? "Calls are unavailable right now.",
        );
        dropIfEmpty();
        return;
      }

      const previous = vapiRef.current;
      vapiRef.current = null;
      if (previous) {
        previous.removeAllListeners();
        await previous.stop().catch(() => {});
      }
      const vapi = await createVapi();
      if (cancelled()) return;
      vapiRef.current = vapi;
      vapi.on("call-start", () => {
        if (cancelled()) return;
        setStartedAt(Date.now());
        setState("listening");
      });
      vapi.on("speech-start", () => setState("speaking"));
      vapi.on("speech-end", () => setState("listening"));
      vapi.on("call-end", () => {
        setState("ended");
        dropIfEmpty();
      });
      vapi.on("error", (err) => {
        dropIfEmpty();
        // Vapi reports a normal hang-up (also a silence or length timeout) as an "ejected" error.
        if (
          err?.error?.error?.type === "ejected" ||
          err?.errorMsg === "Meeting has ended"
        ) {
          setState("ended");
          return;
        }
        console.error("Vapi error", err);
        setState("error");
        const name = err?.error?.name;
        setNotice(
          name === "NotAllowedError"
            ? "Microphone access is blocked. Allow the microphone for this site (lock icon in the address bar) and try again."
            : name === "TypeError" &&
                String(err?.type ?? "").startsWith("microphone")
              ? "This browser can't use a microphone here. Open the site in Chrome, Safari or Firefox."
              : "The call dropped. Check your microphone and connection, then try again.",
        );
      });
      vapi.on("message", (msg) => {
        if (msg?.type === "tool-calls") {
          const ev = cardEventFromMessage(msg);
          if (ev?.kind === "show") {
            setCard((c) => ({
              details: mergeCardDetails(c?.details, ev.details),
              consent: c?.consent ?? false,
              status: "editing",
            }));
          }
          if (ev?.kind === "saved") {
            setCard((c) => (c ? { ...c, status: "sent" } : c));
            onLeadSavedRef.current?.();
          }
        }
        if (
          msg?.type === "transcript" &&
          msg.transcriptType === "final" &&
          typeof msg.transcript === "string"
        ) {
          addCaption({
            role: msg.role === "user" ? "user" : "assistant",
            text: msg.transcript,
          });
        }
      });
      // The ticket proves this call passed the daily cap; the server serves only ticketed calls.
      ticketRef.current = gate.ticket;
      const call = await vapi.start(ASSISTANT_ID!, {
        metadata: { session_id: sessionId, ticket: gate.ticket },
      });
      if (cancelled()) {
        // The client ignores a stop while it is still setting up, so stop the call it just started.
        vapi.removeAllListeners();
        if (vapiRef.current === vapi) vapiRef.current = null;
        await vapi.stop().catch(() => {});
        return;
      }
      callIdRef.current = call?.id;
    } catch (err) {
      if (cancelled()) return;
      console.error(err);
      setState("error");
      dropIfEmpty();
      setNotice(
        "The call could not start. Check your connection and try again.",
      );
    }
  }

  async function stop() {
    // While connecting, the call may not exist yet: cancel the attempt so it never connects.
    if (stateRef.current === "connecting") {
      currentCallRef.current = null;
      dropEmptyRef.current();
    }
    setState("ended");
    await vapiRef.current?.stop().catch(() => {});
  }

  /** "Confirm and send" on the card: save the checked details, then tell the assistant if still on the call. */
  /** Resolves true once the request is saved. */
  async function confirmCard(): Promise<boolean> {
    if (!card) return false;
    setCard({ ...card, status: "sending", error: undefined });
    try {
      const res = await fetch(apiUrl("/api/voice/confirm"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: getSessionId(),
          consent: card.consent,
          details: card.details,
          callId: callIdRef.current,
          ticket: ticketRef.current,
        }),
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
        return false;
      }
      setCard({ ...card, status: "sent" });
      const s = stateRef.current;
      if (vapiRef.current && (s === "listening" || s === "speaking")) {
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
      return true;
    } catch {
      setCard({
        ...card,
        status: "editing",
        error: "Could not send. Please try again.",
      });
      return false;
    }
  }

  return {
    startedAt,
    state,
    active,
    notice,
    calls,
    card,
    setCard,
    start,
    stop,
    confirmCard,
    dismissNotice: () => setNotice(null),
  };
}
