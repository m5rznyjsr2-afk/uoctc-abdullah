import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { normalizeArabic } from './storeCatalog';

/*
 * Text for the cards that list the store's own products (certificate programs, career
 * services). Everything comes from the product as the merchant wrote it in Salla.
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntity(entity: string, code: string): string {
  if (code.startsWith('#')) {
    const hex = code[1] === 'x' || code[1] === 'X';
    const n = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
    return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ' ';
  }
  return NAMED_ENTITIES[code.toLowerCase()] ?? entity;
}

/** A product description's words: its HTML without tags or entities, on one line. */
export function plainText(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, decodeEntity)
    .replace(/\s+/g, ' ')
    .trim();
}

const latinKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * The description for a card, without the product name it usually opens with: «ISO 9001 Lead
 * Auditor دورة إعداد…» gives «دورة إعداد…». A Latin opening is also dropped when it spells the
 * name another way («OSHA 30-Hour – General Industry» for «OSHA 30_Hour_General Industry»).
 */
export function productSummary(p: Pick<Product, 'name' | 'description'>): string {
  const text = plainText(p.description);
  const name = (p.name ?? '').replace(/\s+/g, ' ').trim();
  let rest = text;
  if (name && text.startsWith(name)) {
    rest = text.slice(name.length);
  } else {
    const opening = /^[^؀-ۿ]+(?=[؀-ۿ])/.exec(text)?.[0] ?? '';
    const key = latinKey(opening);
    if (key.length >= 3 && latinKey(name).startsWith(key)) rest = text.slice(opening.length);
  }
  return rest.replace(/^[\s\-–—:،,.|]+/, '').trim();
}

/** Compares a search with product text: Arabic letter forms and Latin case do not matter. */
export function searchKey(value: string): string {
  return normalizeArabic(value).toLowerCase();
}
