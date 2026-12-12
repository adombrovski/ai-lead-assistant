import { z } from "zod";
import { isPhone } from "@/lib/leads/phone";

export { isPhone };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isEmail(value: string): boolean {
  return EMAIL_RE.test(value.trim());
}

const optionalText = (max: number) =>
  z.preprocess((v) => (v === null || v === "" ? undefined : v), z.string().trim().max(max).optional());

export const saveLeadInputSchema = z.object({
  name: z.string().trim().min(1).max(80),
  contact: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .refine((c) => isEmail(c) || isPhone(c), { message: "contact must be an email address or phone number" }),
  service: z.string().trim().min(1).max(80),
  urgency: z.enum(["emergency", "soon", "flexible"]).default("flexible"),
  preferred_time: optionalText(80),
  summary: optionalText(500),
});

export type SaveLeadInput = z.infer<typeof saveLeadInputSchema>;

export type ValidateResult =
  | { ok: true; data: SaveLeadInput }
  | { ok: false; error: "consent_required" | "invalid_input"; issues?: string[] };

/** Consent is checked first: without it nothing about the contact is processed further. */
export function validateSaveLead(raw: unknown, consent: boolean): ValidateResult {
  if (!consent) return { ok: false, error: "consent_required" };
  const parsed = saveLeadInputSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: "invalid_input",
      issues: parsed.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`),
    };
  }
  return { ok: true, data: parsed.data };
}
