/**
 * The card's phone field: an editable country code (default +49, the clinic is in Berlin)
 * next to the number. The contact is saved as one international number, "+49 170 1234567".
 */
export const DEFAULT_CODE = "+49";

// All country calling codes (generated from libphonenumber metadata). No code is the start of
// another, so "+44 20…" splits into exactly one code and the rest.
const CALLING_CODES = new Set(
  (
    "1 7 20 27 30 31 32 33 34 36 39 40 41 43 44 45 46 47 48 49 51 52 53 54 55 56 57 58 60 61 62 63 64 65 66 " +
    "81 82 84 86 90 91 92 93 94 95 98 211 212 213 216 218 220 221 222 223 224 225 226 227 228 229 230 231 " +
    "232 233 234 235 236 237 238 239 240 241 242 243 244 245 246 247 248 249 250 251 252 253 254 255 256 257 " +
    "258 260 261 262 263 264 265 266 267 268 269 290 291 297 298 299 350 351 352 353 354 355 356 357 358 359 " +
    "370 371 372 373 374 375 376 377 378 380 381 382 383 385 386 387 389 420 421 423 500 501 502 503 504 505 " +
    "506 507 508 509 590 591 592 593 594 595 596 597 598 599 670 672 673 674 675 676 677 678 679 680 681 682 " +
    "683 685 686 687 688 689 690 691 692 850 852 853 855 856 880 886 960 961 962 963 964 965 966 967 968 970 " +
    "971 972 973 974 975 976 977 992 993 994 995 996 998"
  ).split(" "),
);

// In Italy the leading 0 is part of the number; elsewhere it is the domestic prefix and is dropped.
const KEEPS_LEADING_ZERO = new Set(["+39"]);

export type ContactParts =
  | { kind: "phone"; code: string | null; national: string }
  | { kind: "email"; text: string };

export const looksLikeEmail = (value: string) => /[@\p{L}]/u.test(value);

/** Splits a saved contact into what the field shows. */
export function splitContact(contact: string): ContactParts {
  const value = contact.trim();
  if (!value) return { kind: "phone", code: null, national: "" };
  if (looksLikeEmail(value)) return { kind: "email", text: contact };

  const intl = value.startsWith("+") ? value.slice(1) : value.startsWith("00") ? value.slice(2) : null;
  if (intl !== null) {
    const digits = intl.replace(/\D/g, "");
    for (const len of [1, 2, 3]) {
      const code = digits.slice(0, len);
      if (CALLING_CODES.has(code)) {
        // Skip the code's digits (and any separators among them) in what was typed.
        let seen = 0;
        let i = 0;
        while (i < intl.length && seen < len) if (/\d/.test(intl[i++])) seen++;
        return { kind: "phone", code: `+${code}`, national: intl.slice(i).replace(/^[\s\-./]+/, "") };
      }
    }
    return { kind: "phone", code: `+${digits.slice(0, 3)}`, national: intl.replace(/^\s*\d{0,3}[\s\-./]*/, "") };
  }
  // Written the German way, with the domestic 0: the clinic's country.
  if (value.startsWith("0")) return { kind: "phone", code: DEFAULT_CODE, national: value.slice(1) };
  return { kind: "phone", code: null, national: value };
}

/** Joins the code and the number into the contact that is saved. */
export function composeContact(code: string, national: string): string {
  let number = national.trim();
  if (!number) return "";
  if (number.startsWith("+")) return number; // pasted with its own country code
  if (number.startsWith("00")) return `+${number.slice(2)}`;
  if (!KEEPS_LEADING_ZERO.has(code)) number = number.replace(/^\(0\)\s*/, "").replace(/^0/, "");
  return number ? `${code} ${number}` : "";
}

/** The code field keeps a plus and at most 3 digits. */
export function normalizeCode(typed: string): string {
  return `+${typed.replace(/\D/g, "").slice(0, 3)}`;
}
