// Display copy for the landing page. Keep in sync with /knowledge (the assistant's source of truth).
export const CLINIC = {
  name: "Northwind Dental",
  phone: "+49 30 0000 0000",
  email: "hello@northwind-dental.example",
  address: ["Lindenweg 14, 2nd floor", "10115 Berlin"],
  timeZone: "Europe/Berlin",
};

/** Opening hours per weekday (0 = Monday), in decimal hours; null = closed. */
export const HOURS: ([number, number] | null)[] = [
  [8, 18],
  [8, 18],
  [8, 18],
  [8, 18],
  [8, 18],
  [9, 13],
  null,
];

export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export const SERVICES = [
  { name: "New patient examination", detail: "Check-up, two X-rays and a written plan", price: "95" },
  { name: "Professional cleaning", detail: "60 minutes with a hygienist", price: "110" },
  { name: "Fillings", detail: "Tooth-coloured composite", price: "120–260" },
  { name: "Root canal treatment", detail: "Per tooth, with Dr. Berg", price: "450–1,100" },
  { name: "In-office whitening", detail: "One 90-minute session", price: "350" },
  { name: "Single implant with crown", detail: "Consultation and 3D scan included", price: "2,400–3,200" },
  { name: "Emergency appointment", detail: "Same day, plus treatment", price: "80" },
  { name: "Children's check-up", detail: "Under 12, with Dr. Reyes", price: "45" },
];

export const TEAM = [
  { name: "Dr. Mira Lindqvist", role: "General dentistry and implants" },
  { name: "Dr. Tomas Berg", role: "Root canal treatment and restorations" },
  { name: "Dr. Lena Hart", role: "Cosmetic dentistry and whitening" },
  { name: "Dr. Omar Reyes", role: "Children's dentistry" },
];
