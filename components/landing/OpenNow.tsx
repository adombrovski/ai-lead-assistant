"use client";

import { useSyncExternalStore } from "react";
import { CLINIC, DAY_NAMES, HOURS } from "@/lib/clinic";

const START = 7;
const END = 19;
const pct = (h: number) => `${((h - START) / (END - START)) * 100}%`;

function berlinNow(): { day: number; hour: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: CLINIC.timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const day = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(get("weekday"));
  return { day, hour: Number(get("hour")) + Number(get("minute")) / 60 };
}

const fmt = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${h % 1 ? "30" : "00"}`;

function statusLine(day: number, hour: number): { open: boolean; text: string } {
  const today = HOURS[day];
  if (today && hour >= today[0] && hour < today[1]) return { open: true, text: `Open now, until ${fmt(today[1])}` };
  for (let i = 0; i < 7; i++) {
    const d = (day + i) % 7;
    const h = HOURS[d];
    if (!h || (i === 0 && hour >= h[0])) continue;
    const when = i === 0 ? "today" : i === 1 ? "tomorrow" : DAY_NAMES[d];
    return { open: false, text: `Closed. Opens ${when} at ${fmt(h[0])}` };
  }
  return { open: false, text: "Closed now" };
}

function subscribe(onChange: () => void) {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
}
// Snapshot is a stable string per minute so React can compare it.
const snapshot = () => {
  const { day, hour } = berlinNow();
  return `${day}|${Math.floor(hour * 60)}`;
};

export function OpenNow() {
  const key = useSyncExternalStore(subscribe, snapshot, () => null);
  const now = key ? { day: Number(key.split("|")[0]), hour: Number(key.split("|")[1]) / 60 } : null;

  const status = now ? statusLine(now.day, now.hour) : null;

  return (
    <section aria-label="Opening hours" className="rounded-[28px] bg-paper p-6 shadow-[0_1px_0_var(--color-mist),0_24px_48px_-32px_rgba(23,42,58,0.35)] sm:p-8">
      <p className="flex items-center gap-3 font-display text-2xl font-semibold tracking-tight" aria-live="polite">
        <span
          aria-hidden
          className={`inline-block size-3 rounded-full ${status?.open ? "bg-fjord shadow-[0_0_0_6px_rgba(47,93,98,0.15)]" : "bg-ink-soft/40"}`}
        />
        {status?.text ?? "Opening hours"}
      </p>
      <p className="mt-1 text-sm text-ink-soft">Berlin time</p>

      <ol className="mt-6 space-y-2.5">
        {DAY_NAMES.map((name, d) => {
          const h = HOURS[d];
          const isToday = now?.day === d;
          return (
            <li key={name} className="grid grid-cols-[6.5rem_1fr_5.5rem] items-center gap-3 text-sm">
              <span className={isToday ? "font-semibold text-ink" : "text-ink-soft"}>{name}</span>
              <span className="relative h-2.5 rounded-full bg-porcelain">
                {h && (
                  <span
                    className={`absolute inset-y-0 rounded-full ${isToday ? "bg-fjord" : "bg-mist"}`}
                    style={{ left: pct(h[0]), width: `calc(${pct(h[1])} - ${pct(h[0])})` }}
                  />
                )}
                {isToday && now && now.hour >= START && now.hour <= END && (
                  <span aria-hidden className="absolute -inset-y-1.5 w-0.5 rounded bg-amber-deep" style={{ left: pct(now.hour) }} />
                )}
              </span>
              <span className={`text-right tabular-nums ${isToday ? "font-semibold" : "text-ink-soft"}`}>
                {h ? `${fmt(h[0])}–${fmt(h[1])}` : "Closed"}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
