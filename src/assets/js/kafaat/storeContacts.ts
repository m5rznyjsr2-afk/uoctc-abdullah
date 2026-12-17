/**
 * The store's own contact and legal details for the footer, as the merchant entered them in the
 * store's settings: `useStore().contacts` (e-mail, mobile, phone, WhatsApp, Telegram) and
 * `useStore().settings` (commercial register or freelance document, VAT number). Any of them
 * can be missing, and the API sends some numbers as numbers, not text. A value that cannot
 * become a safe link reads as '' or null, so the footer leaves it out.
 */

/** Arabic-Indic and Persian digits as ASCII ones: «٠٥٣» reads as 053. */
function asciiDigits(text: string): string {
  return text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (digit) =>
    String(digit.charCodeAt(0) % 16)
  );
}

/** A value from the store's data as text: a string, trimmed, or a number written out. */
export function storeText(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

/** A number as people write it: digits, spaces, dashes, dots and brackets, one leading `+`. */
const WRITTEN_NUMBER = /^\+?[\d\s().-]+$/;

/** The nine digits after 966 of a Saudi mobile number written +9665…, 9665… or 05…; else null. */
function saudiMobile(digits: string): string | null {
  return /^(?:966|0)(5\d{8})$/.exec(digits)?.[1] ?? null;
}

/** A web address of one of `protocols`, in full; '' for anything else. */
function webAddress(text: string, protocols: readonly string[]): string {
  try {
    const url = new URL(text);
    return protocols.includes(url.protocol) ? url.href : '';
  } catch {
    return '';
  }
}

/** The store's e-mail address, or '' when it has none (or it is not an address). */
export function emailAddress(value: unknown): string {
  const text = storeText(value);
  return /^[^\s@]+@[^\s@]+$/.test(text) ? text : '';
}

/** A phone number as the footer shows it, and its `tel:` link. */
export interface PhoneLink {
  text: string;
  href: string;
}

/**
 * A phone number for the footer. A Saudi mobile number, in any of its usual forms, reads
 * «+966 5X XXX XXXX» and calls +9665…; any other number is shown as given and called on its
 * digits. Null when there is no digit to call.
 */
export function phoneLink(value: unknown): PhoneLink | null {
  const text = storeText(value);
  const written = asciiDigits(text);
  const digits = written.replace(/\D/g, '');
  if (!digits) return null;
  const mobile = saudiMobile(digits);
  if (mobile) {
    return {
      text: `+966 ${mobile.slice(0, 2)} ${mobile.slice(2, 5)} ${mobile.slice(5)}`,
      href: `tel:+966${mobile}`,
    };
  }
  return { text, href: `tel:${written.startsWith('+') ? '+' : ''}${digits}` };
}

/**
 * The WhatsApp link: a number opens `https://wa.me/` on its international digits (a Saudi
 * mobile written 05… becomes 9665…); a link is kept only when it is an `https:` or `http:`
 * address. '' for anything else.
 */
export function whatsappHref(value: unknown): string {
  const text = asciiDigits(storeText(value));
  if (!text) return '';
  if (WRITTEN_NUMBER.test(text)) {
    const digits = text.replace(/\D/g, '');
    if (!digits) return '';
    const mobile = saudiMobile(digits);
    return `https://wa.me/${mobile ? `966${mobile}` : digits}`;
  }
  return webAddress(text, ['https:', 'http:']);
}

/** A Telegram username, with or without its `@`: a letter, then letters, digits or `_`. */
const TELEGRAM_HANDLE = /^@?([A-Za-z][A-Za-z0-9_]{3,31})$/;

/**
 * The Telegram link: a username opens `https://t.me/<username>`; a link is kept only when it
 * is an `https:` address. '' for anything else.
 */
export function telegramHref(value: unknown): string {
  const text = storeText(value);
  if (!text) return '';
  const handle = TELEGRAM_HANDLE.exec(text);
  return handle ? `https://t.me/${handle[1]}` : webAddress(text, ['https:']);
}

/** How the store is registered: its commercial register, or else its freelance document. */
export interface Registration {
  kind: 'cr' | 'freelance';
  number: string;
}

/** The store's settings the legal line reads; every one of them may be missing. */
export interface LegalSettings {
  commercial_number?: unknown;
  freelance_number?: unknown;
  tax?: { number?: unknown } | null;
}

/** The commercial register number, else the freelance document number; null for neither. */
export function registration(settings: LegalSettings | null | undefined): Registration | null {
  const commercial = storeText(settings?.commercial_number);
  if (commercial) return { kind: 'cr', number: commercial };
  const freelance = storeText(settings?.freelance_number);
  return freelance ? { kind: 'freelance', number: freelance } : null;
}

/** The VAT registration number, or '' when the store has none. */
export function vatNumber(settings: LegalSettings | null | undefined): string {
  return storeText(settings?.tax?.number);
}
