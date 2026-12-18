import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';

// The catalog module loads the API modules; nothing here calls them.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));

const { copyFrom, fill, themeText } = await import('../../../app/components/uoctc/i18n');
const { issuerDirectory, issuerKey, nav, navKey, taxonomy } = await import(
  '../../../app/components/uoctc/data/site'
);
const { FALLBACK_OPTIONS, OWN_CHOICES } = await import(
  '../../../app/components/uoctc/careerNetwork/options'
);
const { LANGUAGE_TAGS, TYPE_TAGS } = await import('../../../app/components/uoctc/storeCatalog');

const AR = ar as Record<string, string>;
const EN = en as Record<string, string>;
const FILES = { ar: AR, en: EN };

/** The places a text is filled at: `{{name}}`, and the search line's `{q}`. */
const places = (text: string) =>
  [...text.matchAll(/\{\{\s*(\w+)\s*\}\}|\{(\w+)\}/g)].map((m) => m[1] ?? m[2]).sort();

/** The keys under a prefix, in file order. */
const under = (file: Record<string, string>, prefix: string) =>
  Object.keys(file).filter((k) => k.startsWith(`${prefix}.`));

/** The theme's own source files, as text. */
const SOURCES = (readdirSync(resolve(process.cwd(), 'app'), { recursive: true }) as string[])
  .filter((f) => /\.tsx?$/.test(f) && !f.endsWith('routeTree.gen.ts'))
  .map((f) => ({ file: f, text: readFileSync(resolve(process.cwd(), 'app', f), 'utf8') }));

describe('Locale files', () => {
  it('have the same keys, in the same order, with text in both', () => {
    expect(Object.keys(EN)).toEqual(Object.keys(AR));
    for (const [lang, file] of Object.entries(FILES)) {
      for (const [key, text] of Object.entries(file)) {
        expect(typeof text, `${lang} ${key}`).toBe('string');
        expect(text.trim(), `${lang} ${key}`).not.toBe('');
      }
    }
  });

  it('fill the same places in both languages, and hold plain text', () => {
    for (const key of Object.keys(AR)) {
      expect(places(EN[key]), key).toEqual(places(AR[key]));
      for (const file of [AR, EN]) {
        // No nesting the translation library would expand, and no markup.
        expect(file[key], key).not.toContain('$t(');
        if (key.startsWith('uoctc.')) expect(file[key], key).not.toMatch(/<[a-z/!]/i);
      }
    }
  });

  it('hold every key and prefix the theme names in its code', () => {
    const named = new Set<string>();
    for (const { text } of SOURCES) {
      for (const m of text.matchAll(/['"](uoctc\.[\w.]+)['"]/g)) named.add(m[1]);
    }
    expect(named.size).toBeGreaterThan(50);
    for (const name of named) {
      const found = name in AR || under(AR, name).length > 0;
      expect(found, name).toBe(true);
    }
  });

  it("give the code's Arabic fallback texts word for word", () => {
    let checked = 0;
    for (const { file, text } of SOURCES) {
      for (const m of text.matchAll(/\bt\(\s*'(uoctc\.[\w.]+)',\s*'((?:[^'\\]|\\.)*)'\s*\)/g)) {
        expect(m[2].replace(/\\'/g, "'"), `${file}: ${m[1]}`).toBe(AR[m[1]]);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(30);
    // The footer's related bodies come from a theme setting: the code names none of them.
    const footer = SOURCES.find((s) => s.file.endsWith('UoFooter.tsx'))!.text;
    expect(footer).not.toMatch(/hrdf|tvtc|nelc/i);
    expect(Object.keys(AR).filter((k) => /^uoctc\.footer\.(hrdf|tvtc|nelc)/.test(k))).toEqual([]);
  });
});

describe('Site data names', () => {
  it('name each field and specialty in both languages, the Arabic as the store has it', () => {
    const fields = under(AR, 'uoctc.taxonomy.fields').filter((k) => k.endsWith('.name'));
    expect(fields).toHaveLength(taxonomy.length);
    expect(under(AR, 'uoctc.taxonomy')).toHaveLength(
      taxonomy.length + taxonomy.reduce((n, f) => n + f.specialties.length, 0)
    );
    taxonomy.forEach((f, i) => {
      expect(AR[`uoctc.taxonomy.fields.${i}.name`]).toBe(f.name);
      f.specialties.forEach((s, j) => expect(AR[`uoctc.taxonomy.fields.${i}.specialties.${j}`]).toBe(s));
    });
    // In English, no two fields and no two specialties share a name (the sheet names the field
    // «التربية والتعليم» and its specialty «التربية» both Education; they are in two boxes).
    for (const kind of ['.name', '.specialties.']) {
      const english = under(EN, 'uoctc.taxonomy')
        .filter((k) => k.includes(kind))
        .map((k) => EN[k].toLowerCase());
      expect(new Set(english).size, kind).toBe(english.length);
    }
  });

  it('name the menu sections and the awarding bodies in both languages', () => {
    expect(under(AR, 'uoctc.nav')).toEqual(nav.map((p) => `uoctc.nav.${navKey(p)}`));
    const bodies = new Set(issuerDirectory.map(([short]) => issuerKey(short)));
    expect(bodies.size).toBe(issuerDirectory.length);
    for (const key of under(AR, 'uoctc.issuers')) {
      expect(bodies.has(key.split('.')[2]), key).toBe(true);
    }
    for (const [short] of issuerDirectory) {
      const k = issuerKey(short);
      for (const part of ['name', 'field']) expect(AR[`uoctc.issuers.${k}.${part}`], short).toBeTruthy();
      expect(under(AR, `uoctc.issuers.${k}.notes`).length, short).toBeGreaterThan(0);
    }
  });

  it("label the finders' own options, the Arabic as the page stores it", () => {
    for (const [list, values] of Object.entries(OWN_CHOICES)) {
      expect(under(AR, `uoctc.finder.options.${list}`)).toHaveLength(values.length);
      values.forEach((value, i) => expect(AR[`uoctc.finder.options.${list}.${i}`]).toBe(value));
    }
    expect(FALLBACK_OPTIONS.stage[0]).toEqual({
      value: 'طالب',
      label: { ar: 'طالب', en: 'Student' },
      noExperience: true,
    });
    expect(FALLBACK_OPTIONS.fields[0].label).toEqual({ ar: 'الهندسة', en: 'Engineering' });
    expect(FALLBACK_OPTIONS.fields[0].specialties[0]).toMatchObject({
      value: 'الهندسة المدنية',
      label: { ar: 'الهندسة المدنية', en: 'Civil Engineering' },
    });
  });

  it("name the store's language and program-type tags in the tags' order", () => {
    expect(LANGUAGE_TAGS.map((_, i) => AR[`uoctc.catalog.languageTags.${i}`])).toEqual(LANGUAGE_TAGS);
    expect(TYPE_TAGS.map((_, i) => AR[`uoctc.catalog.typeTags.${i}`])).toEqual(TYPE_TAGS);
  });
});

describe('Reading the copy', () => {
  it('shapes the keys under a prefix as the page reads them, a number making a list', () => {
    const copy = copyFrom<{ fields: { name: string; specialties: string[] }[] }>(
      'uoctc.taxonomy',
      'en',
      (key) => key
    );
    expect(copy.fields).toHaveLength(taxonomy.length);
    expect(copy.fields[0].name).toBe('Engineering');
    expect(copy.fields[0].specialties[0]).toBe('Civil Engineering');
  });

  it("lets the merchant's text in Salla win, and keeps the file's text where there is none", () => {
    const changed = copyFrom<{ name: string; logo: string }>('uoctc.brand', 'ar', (key) =>
      key === 'uoctc.brand.name' ? 'اسم من سلة' : key
    );
    expect(changed.name).toBe('اسم من سلة');
    expect(changed.logo).toBe(AR['uoctc.brand.logo']);
    const none = copyFrom<{ name: string }>('uoctc.brand', 'en', () => undefined);
    expect(none.name).toBe(EN['uoctc.brand.name']);
  });

  it('fills the named places and leaves an unknown one as it is', () => {
    expect(fill(AR['uoctc.catalog.fieldPrograms'], { field: 'الهندسة' })).toBe('برامج مجال الهندسة');
    expect(fill('{{ n }} of {{total}}', { n: 3 })).toBe('3 of {{total}}');
  });

  it('reads a text from the file for code outside the pages', () => {
    expect(themeText('en', 'uoctc.nav.training')).toBe('Training & Development');
    expect(themeText('ar', 'uoctc.nav.training')).toBe('التدريب والتطوير');
    expect(themeText('en', 'uoctc.no.such.key')).toBe('uoctc.no.such.key');
  });
});
