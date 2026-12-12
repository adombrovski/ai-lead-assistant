-- Fictional demo leads so the dashboard is never empty. Run after schema.sql.
-- Safe to re-run: replaces the seeded rows only.

delete from public.leads where session_id in (
  '5eed0000-0000-4000-8000-000000000001',
  '5eed0000-0000-4000-8000-000000000002',
  '5eed0000-0000-4000-8000-000000000003',
  '5eed0000-0000-4000-8000-000000000004'
);

insert into public.leads
  (created_at, session_id, source, name, contact, service, urgency, preferred_time, summary, consent, score, label, reason, followup_draft, transcript)
values
(
  now() - interval '35 minutes',
  '5eed0000-0000-4000-8000-000000000001', 'chat',
  'Elena Marsh', 'elena.marsh@example.com', 'Dental implant', 'soon', 'Weekday mornings',
  'Lost a molar last month, wants an implant consultation and asked about instalments.',
  true, 86, 'hot', 'High-value implant, wants to start soon, clear availability',
  E'Subject: Your implant consultation at Northwind Dental\n\nHi Elena,\n\nThanks for reaching out about an implant. We can offer a consultation with Dr. Lindqvist on Tuesday at 09:00 or Thursday at 10:30. Instalments are available for treatments above 1,000 EUR.\n\nJust reply with the slot that suits you.\n\nNorthwind Dental front desk',
  '[{"role":"user","content":"Hi, I lost a back tooth last month. Do you do implants?"},{"role":"assistant","content":"Yes. A single implant including the crown costs 2,400–3,200 EUR, and instalments are available above 1,000 EUR. Would you like a consultation?"},{"role":"user","content":"Yes please, weekday mornings. I am Elena Marsh, elena.marsh@example.com"},{"role":"assistant","content":"Thank you, Elena. I have saved your request and the front desk will confirm a time within one working day."}]'::jsonb
),
(
  now() - interval '2 hours',
  '5eed0000-0000-4000-8000-000000000002', 'voice',
  'Daniel Okafor', '+49 151 0000 0042', 'Emergency appointment', 'emergency', 'Today',
  'Severe toothache since last night, swelling on the left side. Needs a same-day slot.',
  true, 92, 'hot', 'Emergency with swelling, wants a same-day visit, phone given',
  E'Subject: Same-day emergency appointment\n\nHi Daniel,\n\nWe are sorry you are in pain. We can see you today at 14:00 or 16:30. If the swelling gets worse or you have trouble breathing or swallowing, call 112.\n\nNorthwind Dental front desk',
  '[{"role":"assistant","content":"Hi, this is the Northwind Dental assistant. How can I help?"},{"role":"user","content":"I have a really bad toothache since last night and my cheek is swollen."},{"role":"assistant","content":"I am sorry to hear that. We keep same-day emergency slots. May I take your name and phone number so the team can call you back?"},{"role":"user","content":"Daniel Okafor, plus four nine one five one, zero zero zero zero, zero zero four two."}]'::jsonb
),
(
  now() - interval '1 day',
  '5eed0000-0000-4000-8000-000000000003', 'chat',
  'Priya Nair', 'priya.nair@example.com', 'Teeth whitening', 'flexible', 'Saturday',
  'Interested in whitening before a family event in two months; compared in-office and take-home options.',
  true, 58, 'warm', 'Clear service interest but flexible timing',
  null,
  '[{"role":"user","content":"How much is whitening?"},{"role":"assistant","content":"In-office whitening is 350 EUR (one 90-minute session) and the take-home kit is 250 EUR."},{"role":"user","content":"Maybe a Saturday sometime. Priya Nair, priya.nair@example.com"}]'::jsonb
),
(
  now() - interval '3 days',
  '5eed0000-0000-4000-8000-000000000004', 'voice',
  'Tom Weller', '+49 160 0000 0017', 'Check-up', 'flexible', null,
  'Asked about opening hours and wants a routine check-up at some point.',
  true, 31, 'cold', 'Routine check-up, no timing given',
  null,
  '[{"role":"user","content":"What are your opening hours?"},{"role":"assistant","content":"Monday to Friday 8 to 6, Saturday 9 to 1."},{"role":"user","content":"OK, I might book a check-up sometime. Tom Weller, 0160 0000 0017."}]'::jsonb
);
