import { useTheme } from '@salla.sa/twilight-theme-engine/hooks/useTheme';
import { blockLinkUrl } from '../../lib/blockLink';
import type { UoLocale } from './i18n';

/**
 * Reading the merchant's theme settings (twilight.json `settings`) on the UOCTC pages.
 * `useTheme().settings` is a plain object by setting id; a collection is a list of rows, a
 * multilanguage text is `{ ar, en }`, an image is its address. A setting the merchant never
 * saved is missing, so every reader here falls back to "nothing".
 */

/** The saved settings, by id. */
export function useThemeValues(): Record<string, unknown> {
  const { settings } = useTheme();
  return (settings ?? {}) as unknown as Record<string, unknown>;
}

/**
 * A text in the page's language: a plain string, or a multilanguage value (`{ ar, en }`) read
 * in the page's language, then in Arabic, then in any language that has it.
 */
export function settingText(value: unknown, locale: UoLocale): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object') {
    const texts = value as Record<string, unknown>;
    const pick = [texts[locale], texts.ar, ...Object.values(texts)].find(
      (text) => typeof text === 'string' && text.trim()
    );
    return typeof pick === 'string' ? pick.trim() : '';
  }
  return '';
}

/** An image setting's address (a string, or `{ url }`), or '' while it is empty. */
export function settingImage(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (value && typeof value === 'object') {
    const url = (value as { url?: unknown }).url;
    if (typeof url === 'string') return url.trim();
  }
  return '';
}

/**
 * A web address from a text setting, in the page's language: only `https:` and `http:`
 * addresses, so a setting cannot become a `javascript:` link; '' for anything else.
 */
export function settingUrl(value: unknown, locale: UoLocale): string {
  const text = settingText(value, locale);
  if (!text) return '';
  try {
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

/**
 * A text setting that has a default: a store that never saved it has no value (`undefined`)
 * and gets `fallback`; a saved value is read with `settingText`, so a value saved empty is ''.
 */
export function savedText(value: unknown, locale: UoLocale, fallback: string): string {
  return value === undefined ? fallback : settingText(value, locale);
}

/**
 * A web address setting that has a default: a store that never saved it gets `fallback`; a
 * saved value goes through `settingUrl`, so a value saved empty, or not a web address, is ''.
 */
export function savedUrl(value: unknown, locale: UoLocale, fallback: string): string {
  return value === undefined ? fallback : settingUrl(value, locale);
}

/**
 * An image setting's address, only when it is safe to draw: a web address (`https:`, `http:`)
 * or a file of the store (`/…`), written out in full so that it cannot end the CSS `url("…")`
 * it is drawn with. '' for anything else.
 */
export function settingImageUrl(value: unknown): string {
  const text = settingImage(value);
  if (!text) return '';
  try {
    if (text.startsWith('/')) {
      if (text.startsWith('//') || text.includes('\\')) return '';
      const url = new URL(text, 'https://store.invalid');
      return `${url.pathname}${url.search}${url.hash}`;
    }
    const url = new URL(text);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : '';
  } catch {
    return '';
  }
}

/** The CSS `url()` of an address from `settingImageUrl`. */
export function cssUrl(address: string): string {
  return `url("${address}")`;
}

/**
 * Where a link setting leads: a page of the store by its path (`to`, with the query and the
 * element to scroll to), or a web address (`to` is the whole address).
 */
export interface SettingLink {
  to: string;
  search?: Record<string, string>;
  hash?: string;
}

/** What no store path holds: `//` (another site), `\` (read as `/`), spaces and controls. */
const NOT_A_STORE_PATH = /^\/\/|[\\\s\p{Cc}]/u;

function storePath(text: string): SettingLink | null {
  if (NOT_A_STORE_PATH.test(text)) return null;
  const hashAt = text.indexOf('#');
  const beforeHash = hashAt === -1 ? text : text.slice(0, hashAt);
  const hash = hashAt === -1 ? '' : text.slice(hashAt + 1);
  const queryAt = beforeHash.indexOf('?');
  const to = queryAt === -1 ? beforeHash : beforeHash.slice(0, queryAt);
  const search = Object.fromEntries(
    new URLSearchParams(queryAt === -1 ? '' : beforeHash.slice(queryAt + 1))
  );
  return {
    to,
    ...(Object.keys(search).length ? { search } : {}),
    ...(hash ? { hash } : {}),
  };
}

/**
 * A link setting's destination: a page of the store by its path (`/training`,
 * `/resources#guide`), or a web address through `settingUrl`. Anything else (`javascript:`,
 * `//host`, a bare word) is no link. The editor's link picker sends a page it names by kind
 * alone (`offers_link`) with no address: `kind` is that kind, and it leads to its page.
 */
export function settingLink(value: unknown, locale: UoLocale, kind?: unknown): SettingLink | null {
  const address =
    value && typeof value === 'object' && typeof (value as { url?: unknown }).url === 'string'
      ? (value as { url: string }).url.trim()
      : settingText(value, locale);
  const text = address || blockLinkUrl({ url__type: kind }) || '';
  if (text.startsWith('/')) return storePath(text);
  const href = settingUrl(text, locale);
  return href ? { to: href } : null;
}

/**
 * A choice from a dropdown setting, as the editor may send it: the value itself, `{ value }`,
 * or a list of those. Only one of `choices` counts; anything else is `fallback`.
 */
export function settingChoice<T extends string>(
  value: unknown,
  choices: readonly T[],
  fallback: T
): T {
  let picked: unknown = Array.isArray(value) ? value[0] : value;
  if (picked && typeof picked === 'object') {
    const option = picked as Record<string, unknown>;
    picked = option.value ?? option.key;
  }
  return typeof picked === 'string' && (choices as readonly string[]).includes(picked)
    ? (picked as T)
    : fallback;
}

/**
 * A collection setting's rows, each keyed by its fields' own names: a row may carry
 * `image` or `business_partners.image`, and both read as `image` here.
 */
export function settingRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: unknown) => {
    if (!row || typeof row !== 'object') return [];
    const fields: Record<string, unknown> = {};
    for (const [key, field] of Object.entries(row)) {
      fields[key.slice(key.lastIndexOf('.') + 1)] = field;
    }
    return [fields];
  });
}

/** One logo from a collection setting: its address and the organization's name. */
export interface SettingLogo {
  image: string;
  name: string;
}

/**
 * The logos a merchant entered in a collection with `image` and `name` fields, each name in
 * the page's language. Rows without both a logo and a name are left out.
 */
export function settingLogos(value: unknown, locale: UoLocale): SettingLogo[] {
  return settingRows(value).flatMap((fields) => {
    const image = settingImage(fields.image);
    const name = settingText(fields.name, locale);
    return image && name ? [{ image, name }] : [];
  });
}
