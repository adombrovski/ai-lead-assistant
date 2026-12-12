/**
 * One phone rule for both saving a contact and hiding numbers in text:
 * an optional leading +, then digits and the separators people type
 * (space, - . / ( )), with 7–15 digits in total.
 */
const SEPARATORS = String.raw`\s\-().\/`;
export const MIN_PHONE_DIGITS = 7;
export const MAX_PHONE_DIGITS = 15;

const PHONE_RE = new RegExp(String.raw`^\+?[\d${SEPARATORS}]+$`);
// In free text: a run of digits and separators that starts and ends with a digit.
export const PHONE_IN_TEXT_RE = new RegExp(String.raw`\+?\(?\d[\d${SEPARATORS}]{4,}\d`, "g");

export const digitCount = (value: string) => value.replace(/\D/g, "").length;

export function isPhone(value: string): boolean {
  const v = value.trim();
  if (!PHONE_RE.test(v)) return false;
  const digits = digitCount(v);
  return digits >= MIN_PHONE_DIGITS && digits <= MAX_PHONE_DIGITS;
}
