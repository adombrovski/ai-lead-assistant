"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/browser";
import { getSessionId } from "@/lib/session";
import { SESSION_HEADER } from "@/lib/sessionHeader";
import { lastActivity } from "@/lib/leads/order";
import type { LeadView, ScoreLabel } from "@/lib/leads/types";

const LABEL_STYLE: Record<ScoreLabel, string> = {
  hot: "bg-hot text-paper",
  warm: "bg-amber text-ink",
  cold: "bg-cold/15 text-cold",
};

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.round(hours / 24)} d ago`;
}

export function LeadsTable() {
  const [leads, setLeads] = useState<LeadView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async (changedId?: string) => {
    try {
      const res = await fetch("/api/leads", { cache: "no-store", headers: { [SESSION_HEADER]: getSessionId() } });
      if (!res.ok) throw new Error(String(res.status));
      const data = await res.json();
      setLeads(data.leads);
      setError(null);
      if (changedId) setFlash(changedId);
    } catch {
      setError("Leads could not be loaded. The list retries when the next lead arrives, or reload the page.");
    }
  }, []);

  useEffect(() => {
    const initial = setTimeout(() => load(), 0);
    const channel = supabaseBrowser()
      .channel("leads")
      .on("broadcast", { event: "change" }, ({ payload }) => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(() => load(payload?.lead_id), 300);
      })
      .subscribe();
    return () => {
      clearTimeout(initial);
      supabaseBrowser().removeChannel(channel);
    };
  }, [load]);

  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2500);
    return () => clearTimeout(t);
  }, [flash]);

  if (error && !leads) return <p role="alert" className="mt-8 text-hot">{error}</p>;
  if (!leads) return <p className="mt-8 text-ink-soft">Loading leads…</p>;

  const today = new Date().toDateString();
  const hotToday = leads.filter((l) => l.label === "hot" && new Date(l.created_at).toDateString() === today).length;

  return (
    <>
      <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-2">
        <div>
          <dt className="text-sm text-ink-soft">Leads</dt>
          <dd className="font-display text-3xl font-bold tabular-nums">{leads.length}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">Hot today</dt>
          <dd className="font-display text-3xl font-bold tabular-nums text-hot">{hotToday}</dd>
        </div>
        <div className="flex items-center gap-2 self-end pb-1 text-sm text-ink-soft">
          <span aria-hidden className="size-2 rounded-full bg-fjord" /> Updates live
        </div>
      </dl>
      {error && <p role="alert" className="mt-4 text-sm text-hot">{error}</p>}

      {leads.length === 0 ? (
        <p className="mt-10 text-ink-soft">No leads yet. Open the clinic site and ask the assistant for an appointment.</p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-2xl border border-mist bg-paper">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-b border-mist text-ink-soft">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">Updated</th>
                <th scope="col" className="px-4 py-3 font-medium">Source</th>
                <th scope="col" className="px-4 py-3 font-medium">Person</th>
                <th scope="col" className="px-4 py-3 font-medium">Request</th>
                <th scope="col" className="px-4 py-3 font-medium">Score</th>
                <th scope="col" className="px-4 py-3 font-medium">Why</th>
                <th scope="col" className="px-4 py-3"><span className="sr-only">Details</span></th>
              </tr>
            </thead>
            <tbody>
              {leads.map((l) => {
                const open = expanded === l.id;
                return (
                  <Fragment key={l.id}>
                    <tr className={`border-b border-mist align-top transition-colors ${flash === l.id ? "bg-amber/25" : ""}`}>
                      <td className="px-4 py-3 whitespace-nowrap text-ink-soft">{timeAgo(lastActivity(l))}</td>
                      <td className="px-4 py-3">{l.source === "voice" ? "Voice call" : "Chat"}</td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">
                          {l.name ?? "Unknown"}
                          {l.isMine && <span className="ml-2 rounded-full bg-fjord px-2 py-0.5 text-xs text-paper">You</span>}
                        </p>
                        <p className="text-ink-soft">{l.contact}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{l.service}</p>
                        <p className="text-ink-soft">
                          {[l.urgency, l.preferred_time].filter(Boolean).join(", ")}
                        </p>
                        {l.summary && <p className="mt-1 max-w-[40ch]">{l.summary}</p>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {l.label && l.score !== null ? (
                          <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${LABEL_STYLE[l.label]}`}>
                            {l.score} {l.label}
                          </span>
                        ) : (
                          <span className="text-ink-soft">Not scored</span>
                        )}
                      </td>
                      <td className="max-w-[28ch] px-4 py-3 text-ink-soft">{l.reason}</td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setExpanded(open ? null : l.id)}
                          aria-expanded={open}
                          className="whitespace-nowrap underline"
                        >
                          {open ? "Hide transcript" : "Open transcript"}
                        </button>
                      </td>
                    </tr>
                    {open && (
                      <tr className="border-b border-mist bg-porcelain/60">
                        <td colSpan={7} className="px-4 py-5">
                          <div className="grid gap-8 lg:grid-cols-2">
                            <div>
                              <h3 className="font-semibold">Transcript</h3>
                              {l.transcript.length === 0 ? (
                                <p className="mt-2 text-ink-soft">
                                  {l.source === "voice" ? "The transcript appears when the call ends." : "No transcript."}
                                </p>
                              ) : (
                                <ol className="mt-2 space-y-2">
                                  {l.transcript.map((m, i) => (
                                    <li key={i}>
                                      <span className="font-medium">{m.role === "user" ? "Visitor" : "Assistant"}: </span>
                                      {m.content}
                                    </li>
                                  ))}
                                </ol>
                              )}
                            </div>
                            {l.followup_draft && (
                              <div>
                                <h3 className="font-semibold">
                                  Follow-up email <span className="ml-2 rounded-full bg-mist px-2 py-0.5 text-xs font-medium">Draft — not sent</span>
                                </h3>
                                <pre className="mt-2 font-sans whitespace-pre-wrap">{l.followup_draft}</pre>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
