import Link from "next/link";

export const metadata = { title: "Privacy note — Northwind Dental demo" };

export default function Privacy() {
  return (
    <main className="mx-auto w-full max-w-[68ch] px-5 py-16">
      <Link href="/" className="text-sm text-ink-soft underline">
        Back to Northwind Dental
      </Link>
      <h1 className="mt-6 font-display text-4xl font-bold tracking-tight">Privacy note</h1>
      <p className="mt-2 text-ink-soft">This is a demo. Northwind Dental is a fictional clinic.</p>

      <h2 className="mt-10 font-display text-2xl font-semibold">What we store</h2>
      <p className="mt-2">
        If you tick the consent box (or say yes on a call), the assistant stores your name, phone or email, the
        treatment you asked about, urgency, preferred time, a short summary and the conversation transcript. Without
        consent, no contact details are stored.
      </p>

      <h2 className="mt-8 font-display text-2xl font-semibold">Why</h2>
      <p className="mt-2">Only to contact you about your request. No emails are actually sent in this demo.</p>

      <h2 className="mt-8 font-display text-2xl font-semibold">Who can see it</h2>
      <p className="mt-2">
        The demo dashboard is public. Other visitors see your request with initials only, and phone numbers and emails
        hidden. Only your own browser sees your full details.
      </p>

      <h2 className="mt-8 font-display text-2xl font-semibold">How long and how to delete</h2>
      <p className="mt-2">
        Demo data may be wiped at any time. You can delete your requests immediately with &ldquo;Delete my data&rdquo;
        at the bottom of the chat.
      </p>

      <h2 className="mt-8 font-display text-2xl font-semibold">Service providers</h2>
      <p className="mt-2">
        Messages are processed by OpenAI (language model), Supabase (database) and Vapi (voice calls).
      </p>
    </main>
  );
}
