import type { UoLocale } from '../i18n';
import { settingRows } from '../themeSettings';

/**
 * A home block's data: as the store sends it (`component/list`), or as the theme editors draw
 * it while the merchant types. Fields are read by their ids in twilight.json.
 */
export type BlockData = Record<string, unknown>;

const OTHER_LANGUAGE: Record<UoLocale, UoLocale> = { ar: 'en', en: 'ar' };

/** `key` in `fields`, also when the editor keeps the collection's name on it (`rows.title`). */
function field(fields: Record<string, unknown>, key: string): unknown {
  if (key in fields) return fields[key];
  const suffix = `.${key}`;
  const found = Object.keys(fields).find((name) => name.endsWith(suffix));
  return found === undefined ? undefined : fields[found];
}

/** A text in the copy of a block's (or a row's) texts in one language (`ar: { title }`). */
function copyOf(data: BlockData, locale: UoLocale, key: string): string {
  const texts = data[locale];
  if (!texts || typeof texts !== 'object') return '';
  const text = field(texts as Record<string, unknown>, key);
  return typeof text === 'string' ? text.trim() : '';
}

/**
 * What the merchant wrote in a multilanguage text field of a block or of one of its rows, in
 * the page's language, or '' when they wrote nothing in it. Never HTML: the words are drawn as
 * text.
 *
 * The store sends the field in the page's language (the Arabic text when there is no English
 * one) and, beside it, a copy per language (`ar: { title }`); the theme editor's form keeps
 * `{ ar, en }`, and its live preview writes what the merchant types into the field itself. So
 * the field comes first, the copy in the page's language when the field is missing; and an
 * English page that would get only the Arabic text gets '', so it shows its own default words.
 */
export function blockText(data: BlockData, key: string, locale: UoLocale): string {
  const value = field(data, key);
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const text = (value as Record<string, unknown>)[locale];
    return typeof text === 'string' ? text.trim() : '';
  }
  const own = copyOf(data, locale, key);
  if (typeof value !== 'string') return own;
  const text = value.trim();
  return text && text !== own && text === copyOf(data, OTHER_LANGUAGE[locale], key) ? own : text;
}

/** A row the merchant hid in the editor (the eye on the row). */
function hidden(row: Record<string, unknown>): boolean {
  const flag = row.__hidden;
  return flag === true || flag === 1 || flag === '1' || flag === 'true';
}

/** A collection field's rows that are shown, each keyed by its fields' own names. */
export function blockRows(value: unknown): BlockData[] {
  return settingRows(value).filter((row) => !hidden(row));
}
