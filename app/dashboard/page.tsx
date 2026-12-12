import Link from "next/link";
import { LeadsTable } from "@/components/dashboard/LeadsTable";

export const metadata = { title: "Lead dashboard — Northwind Dental demo" };

export default function Dashboard() {
  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-5 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/" className="text-sm text-ink-soft underline">
            Back to the clinic site
          </Link>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight">Incoming leads</h1>
          <p className="mt-1 max-w-[70ch] text-ink-soft">
            Every chat and voice request, scored by the assistant the moment it was saved. Your own requests are shown
            in full; other visitors&apos; contact details are hidden.
          </p>
        </div>
      </div>
      <LeadsTable />
    </main>
  );
}
