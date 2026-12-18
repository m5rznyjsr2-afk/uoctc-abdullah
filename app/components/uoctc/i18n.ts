import { useMemo } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import themeTranslations from 'virtual:twilight/theme-translations';
import type { Field } from './data/site';

/**
 * The two languages of the UOCTC pages. Arabic is the default: a page without `/en` in its
 * address, or in any language other than English, shows the Arabic text.
 *
 * Every text a visitor reads is a translation key under `uoctc.*` in `locales/ar.json` and
 * `locales/en.json`. Short interface strings (header, footer, breadcrumb, language switch) are
 * read one by one with `t(key, arabic)`; a page reads all of its copy at once with `useCopy`.
 * A test checks that both files have the same keys, with the same `{{name}}` places.
 */
export type UoLocale = 'ar' | 'en';

/** `en` for an English page, `ar` for every other one. */
export function toUoLocale(locale: string | undefined): UoLocale {
  return locale === 'en' ? 'en' : 'ar';
}

/** The language of the page being shown, as the engine reads it from the URL. */
export function useUoLocale(): UoLocale {
  return toUoLocale(useTranslation().locale);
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
export function copyFrom<T>(prefix: string, locale: UoLocale, t: (key: string) => unknown): T {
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
  const { t } = useTranslation();
  const pageLocale = useUoLocale();
  const shown = locale ?? pageLocale;
  return useMemo(
    () => copyFrom<T>(prefix, shown, shown === pageLocale ? (key) => t(key) : (key) => key),
    [prefix, shown, pageLocale, t]
  );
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

/**
 * The browser-tab title of a UOCTC page, for a route's `head`: its title, then the center's name,
 * with the separator every other page uses (`Page - Store`, the engine's `withHead` and
 * lib/seoHead.ts).
 */
export function uoTitle(locale: string | undefined, titleKey: string): string {
  const shown = toUoLocale(locale);
  return `${themeText(shown, titleKey)} - ${themeText(shown, 'uoctc.brand.name')}`;
}
