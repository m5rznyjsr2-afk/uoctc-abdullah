import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';
import type { Field } from './data/site';

function flatten(data: object, prefix = '', out: Record<string, string> = {}) {
  for (const [key, value] of Object.entries(data)) {
    const name = prefix ? prefix + '.' + key : key;
    if (typeof value === 'string') out[name] = value;
    else if (value && typeof value === 'object') flatten(value, name, out);
  }
  return out;
}
const themeTranslations: Record<string, Record<string, string>> = {
  'ar.trans': flatten(ar), 'en.trans': flatten(en)
};
export const locale = toUoLocale(document.documentElement.lang);
export function t(key: string, fallback = key): string {
  const lang = (window as any).salla?.lang;
  let translated: unknown;
  // The deferred asset can execute before Twilight's language pack is ready.
  try { translated = lang?.get?.(key); } catch { translated = undefined; }
  if (typeof translated === 'string' && translated !== key && translated) return translated;
  return themeTranslations[locale + '.trans'][key] ?? fallback;
}

export type UoLocale = 'ar' | 'en';

/** `en` for an English page, `ar` for every other one. */
export function toUoLocale(locale: string | undefined): UoLocale {
  return locale === 'en' ? 'en' : 'ar';
}

/** The language of the page being shown, as the engine reads it from the URL. */
export function useUoLocale(): UoLocale {
  return locale;
}

/** The theme's own translation files, by `<locale>.trans`, as the engine is given them. */
const THEME_FILES: Record<string, Record<string, string> | undefined> = themeTranslations;

/** The keys under a prefix in a language's file. The files do not change while the site runs. */
const keysByPrefix = new Map<string, string[]>();
function keysUnder(locale: UoLocale, prefix: string): string[] {
  const id = `${locale} ${prefix}`;
  let keys = keysByPrefix.get(id);
  if (!keys) {
    const start = `${prefix}.`;
    keys = Object.keys(THEME_FILES[`${locale}.trans`] ?? {}).filter((key) => key.startsWith(start));
    keysByPrefix.set(id, keys);
  }
  return keys;
}

/**
 * The copy under `prefix`, shaped as the page reads it: `uoctc.about.title` gives `title`, and a
 * number in a key makes a list (`uoctc.about.values.0.title`). Each text is read through `t`, so
 * a text the merchant changed in Salla wins over the theme's file; a key `t` cannot find keeps
 * the file's own text.
 */
export function copyFrom<T>(prefix: string, locale: UoLocale = useUoLocale(), t: (key: string) => unknown = (key) => themeText(locale, key)): T {
  const own = THEME_FILES[`${locale}.trans`] ?? {};
  const root: Record<string, unknown> = {};
  for (const key of keysUnder(locale, prefix)) {
    const found = t(key);
    const text = typeof found === 'string' && found !== key ? found : own[key];
    const path = key.slice(prefix.length + 1).split('.');
    let node = root;
    path.forEach((segment, i) => {
      if (i === path.length - 1) {
        node[segment] = text;
        return;
      }
      node[segment] ??= /^\d+$/.test(path[i + 1]) ? [] : {};
      node = node[segment] as Record<string, unknown>;
    });
  }
  return root as T;
}

/**
 * A page's copy from the translation keys under `prefix`, in the page's language. The preview
 * page also shows a result in the other language: given a `locale` that is not the page's, the
 * copy is read from the theme's own file, as the engine loads only the page's language.
 */
export function useCopy<T>(prefix: string, locale?: UoLocale): T {
  const shown = locale ?? useUoLocale();
  return copyFrom<T>(prefix, shown, shown === useUoLocale() ? t : (key) => key);
}

/**
 * The training taxonomy as a visitor reads it, in the page's language: `uoctc.taxonomy.fields.*`,
 * in the order of `taxonomy` in `data/site.ts`, whose Arabic names the pages store and match on.
 */
export function useTaxonomyNames(): Field[] {
  return useCopy<{ fields: Field[] }>('uoctc.taxonomy').fields;
}

/** A text with its `{{name}}` places filled; a place with no value stays as it is. */
export function fill(text: string, values: Record<string, string | number>): string {
  return text.replace(/\{\{\s*(\w+)\s*\}\}/g, (place, name: string) =>
    name in values ? String(values[name]) : place
  );
}

/** The «go on» arrow points the way the text reads: ← in Arabic, → in English. */
export function forwardArrow(locale: UoLocale): string {
  return locale === 'en' ? '→' : '←';
}

/**
 * A text from the theme's own file, for code that runs outside React: a route's `head` and the
 * finders' own options. It is the text as the theme ships it; a change the merchant makes to it
 * in Salla shows on the pages, which read through `t`, and not here.
 */
export function themeText(locale: UoLocale, key: string): string {
  return THEME_FILES[`${locale}.trans`]?.[key] ?? key;
}
