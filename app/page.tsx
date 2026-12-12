import Link from "next/link";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { OpenNow } from "@/components/landing/OpenNow";
import { OpenChatButton } from "@/components/landing/OpenChatButton";
import { CallButton } from "@/components/voice/CallButton";
import { CLINIC, SERVICES, TEAM } from "@/lib/clinic";

const REVIEWS = [
  { quote: "I asked about an implant at 11 pm and had a consultation booked by lunch the next day.", who: "Example patient" },
  { quote: "The cost estimate matched the final invoice to the euro.", who: "Example patient" },
  { quote: "My son actually looks forward to his check-ups now.", who: "Example parent" },
];

export default function Home() {
  return (
    <>
      <div className="bg-ink px-5 py-2 text-center text-sm text-porcelain">
        Demo site: Northwind Dental is a fictional clinic.{" "}
        <Link href="/dashboard" className="underline underline-offset-2">
          See the clinic&apos;s lead dashboard
        </Link>
      </div>

      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6">
        <Link href="/" className="flex items-center gap-2.5 font-display text-xl font-bold tracking-tight">
          <svg aria-hidden viewBox="0 0 32 32" className="size-8">
            <path d="M16 3 4 29h7l5-11 5 11h7L16 3Z" fill="var(--color-fjord)" />
            <path d="M16 3v15" stroke="var(--color-amber)" strokeWidth="3" />
          </svg>
          Northwind Dental
        </Link>
        <nav aria-label="Main" className="hidden gap-7 text-ink-soft sm:flex">
          <a href="#treatments" className="hover:text-ink">Treatments</a>
          <a href="#team" className="hover:text-ink">Team</a>
          <a href="#visit" className="hover:text-ink">Visit us</a>
        </nav>
      </header>

      <main className="flex-1">
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pt-6 pb-20 lg:grid-cols-[1.15fr_1fr] lg:pt-12">
          <div>
            <h1 className="max-w-[14ch] font-display text-5xl leading-[1.02] font-bold tracking-[-0.03em] sm:text-7xl">
              Dental care in Mitte, answered tonight.
            </h1>
            <p className="mt-6 max-w-[52ch] text-lg text-ink-soft">
              Ask our assistant about treatments, prices or insurance at any hour, by chat or by voice. Leave your
              details and the front desk confirms your appointment within one working day.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <OpenChatButton />
              <CallButton />
            </div>
          </div>
          <OpenNow />
        </section>

        <section id="treatments" className="border-y border-mist bg-paper">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 lg:grid-cols-[1fr_2fr]">
            <div>
              <h2 className="font-display text-4xl font-bold tracking-tight">Treatments and prices</h2>
              <p className="mt-4 max-w-[38ch] text-ink-soft">
                Guide prices in EUR for private patients. You get a written estimate before any treatment starts.
              </p>
            </div>
            <ul className="divide-y divide-mist">
              {SERVICES.map((s) => (
                <li key={s.name} className="flex items-baseline justify-between gap-6 py-4">
                  <div>
                    <p className="font-semibold">{s.name}</p>
                    <p className="text-sm text-ink-soft">{s.detail}</p>
                  </div>
                  <p className="shrink-0 font-display text-xl tabular-nums">
                    <span className="text-sm text-ink-soft">from </span>€{s.price}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section id="team" className="mx-auto w-full max-w-6xl px-5 py-20">
          <h2 className="font-display text-4xl font-bold tracking-tight">Four dentists, one front desk</h2>
          <ul className="mt-10 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {TEAM.map((t) => (
              <li key={t.name} className="border-l-4 border-fjord pl-4">
                <p className="font-display text-xl font-semibold">{t.name}</p>
                <p className="text-ink-soft">{t.role}</p>
              </li>
            ))}
          </ul>

          <figure className="mt-16 grid gap-8 sm:grid-cols-3">
            {REVIEWS.map((r) => (
              <blockquote key={r.quote} className="text-lg">
                <p>&ldquo;{r.quote}&rdquo;</p>
                <footer className="mt-2 text-sm text-ink-soft">{r.who} (fictional review)</footer>
              </blockquote>
            ))}
          </figure>
        </section>

        <section id="visit" className="bg-ink text-porcelain">
          <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-20 sm:grid-cols-3">
            <div>
              <h2 className="font-display text-3xl font-bold">Visit us</h2>
              <address className="mt-4 not-italic text-porcelain/80">
                {CLINIC.address.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </address>
            </div>
            <div>
              <h3 className="font-semibold">Getting here</h3>
              <p className="mt-2 text-porcelain/80">U6 to Lindenweg, 3 minutes on foot. Step-free access and a lift.</p>
            </div>
            <div>
              <h3 className="font-semibold">Talk to a person</h3>
              <p className="mt-2 text-porcelain/80">
                {CLINIC.phone}
                <br />
                {CLINIC.email}
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-sm text-ink-soft">
        <p>Northwind Dental is fictional. This site demonstrates an AI lead assistant.</p>
        <Link href="/privacy" className="underline">
          Privacy note
        </Link>
      </footer>

      <ChatWidget />
    </>
  );
}
