import { config } from "dotenv";
config({ path: ".env.local" });

import { createClient } from "@supabase/supabase-js";

// Fictional demo leads so the dashboard is never empty. Safe to re-run: replaces only these rows.
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const sid = (n: number) => `5eed0000-0000-4000-8000-00000000000${n}`;

const LEADS = [
  {
    created_at: ago(35),
    session_id: sid(1),
    source: "chat",
    name: "Elena Marsh",
    contact: "elena.marsh@example.com",
    service: "Dental implant",
    urgency: "soon",
    preferred_time: "Weekday mornings",
    summary: "Lost a molar last month, wants an implant consultation and asked about instalments.",
    score: 86,
    label: "hot",
    reason: "High-value implant, wants to start soon, clear availability",
    followup_draft:
      "Subject: Your implant consultation at Northwind Dental\n\nHi Elena,\n\nThanks for reaching out about an implant. We can offer a consultation with Dr. Lindqvist on Tuesday at 09:00 or Thursday at 10:30. Instalments are available for treatments above 1,000 EUR.\n\nJust reply with the slot that suits you.\n\nNorthwind Dental front desk",
    transcript: [
      { role: "user", content: "Hi, I lost a back tooth last month. Do you do implants?" },
      { role: "assistant", content: "Yes. A single implant including the crown costs 2,400–3,200 EUR, and instalments are available above 1,000 EUR. Would you like a consultation?" },
      { role: "user", content: "Yes please, weekday mornings. I am Elena Marsh, elena.marsh@example.com" },
      { role: "assistant", content: "Thank you, Elena. I have saved your request and the front desk will confirm a time within one working day." },
    ],
  },
  {
    created_at: ago(120),
    session_id: sid(2),
    source: "voice",
    name: "Daniel Okafor",
    contact: "+49 151 0000 0042",
    service: "Emergency appointment",
    urgency: "emergency",
    preferred_time: "Today",
    summary: "Severe toothache since last night, swelling on the left side. Needs a same-day slot.",
    score: 92,
    label: "hot",
    reason: "Emergency with swelling, wants a same-day visit, phone given",
    followup_draft:
      "Subject: Same-day emergency appointment\n\nHi Daniel,\n\nWe are sorry you are in pain. We can see you today at 14:00 or 16:30. If the swelling gets worse or you have trouble breathing or swallowing, call 112.\n\nNorthwind Dental front desk",
    transcript: [
      { role: "assistant", content: "Hi, this is the Northwind Dental assistant. How can I help?" },
      { role: "user", content: "I have a really bad toothache since last night and my cheek is swollen." },
      { role: "assistant", content: "I am sorry to hear that. We keep same-day emergency slots. May I take your name and phone number so the team can call you back?" },
      { role: "user", content: "Daniel Okafor, plus four nine one five one, zero zero zero zero, zero zero four two." },
    ],
  },
  {
    created_at: ago(60 * 24),
    session_id: sid(3),
    source: "chat",
    name: "Priya Nair",
    contact: "priya.nair@example.com",
    service: "Teeth whitening",
    urgency: "flexible",
    preferred_time: "Saturday",
    summary: "Interested in whitening before a family event in two months; compared in-office and take-home options.",
    score: 58,
    label: "warm",
    reason: "Clear service interest but flexible timing",
    followup_draft: null,
    transcript: [
      { role: "user", content: "How much is whitening?" },
      { role: "assistant", content: "In-office whitening is 350 EUR (one 90-minute session) and the take-home kit is 250 EUR." },
      { role: "user", content: "Maybe a Saturday sometime. Priya Nair, priya.nair@example.com" },
    ],
  },
  {
    created_at: ago(60 * 24 * 3),
    session_id: sid(4),
    source: "voice",
    name: "Tom Weller",
    contact: "+49 160 0000 0017",
    service: "Check-up",
    urgency: "flexible",
    preferred_time: null,
    summary: "Asked about opening hours and wants a routine check-up at some point.",
    score: 31,
    label: "cold",
    reason: "Routine check-up, no timing given",
    followup_draft: null,
    transcript: [
      { role: "user", content: "What are your opening hours?" },
      { role: "assistant", content: "Monday to Friday 8 to 6, Saturday 9 to 1." },
      { role: "user", content: "OK, I might book a check-up sometime. Tom Weller, 0160 0000 0017." },
    ],
  },
];

async function main() {
  const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false },
  });
  const del = await supabase.from("leads").delete().in("session_id", LEADS.map((l) => l.session_id));
  if (del.error) throw del.error;
  const ins = await supabase.from("leads").insert(LEADS.map((l) => ({ ...l, consent: true })));
  if (ins.error) throw ins.error;
  console.log(`Seeded ${LEADS.length} demo leads`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
