import { describe, expect, it, vi } from 'vitest';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';

// Only the pure mapping is tested; the API modules are not called.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));

const {
  categoryById,
  categoryIds,
  categoryNumericId,
  choiceCategories,
  mapStoreCatalog,
  normalizeArabic,
  programSources,
  fieldRestSources,
  restOfField,
  mergePrograms,
  tagFrom,
  LANGUAGE_TAGS,
} = await import('../../../app/components/uoctc/storeCatalog');
const { taxonomy } = await import('../../../app/components/uoctc/data/site');

let next = 1000;
function cat(name: string, sub: Category[] = [], id = next++): Category {
  return { id: `h${id}`, id_: id, name, url: `https://uoctc.com/x/c${id}`, sub_categories: sub };
}

const engineering = taxonomy.findIndex((f) => f.name === 'الهندسة');
const operations = taxonomy.findIndex((f) => f.name === 'التشغيل والصيانة');
const sciences = taxonomy.findIndex((f) => f.name === 'العلوم');

function storeTree(): Category[] {
  return [
    cat(
      'الدورات التدريبية',
      [
        cat('الهندسة', [cat('هندسة الغاز', [], 11), cat('الهندسة الطبية الحيوية', [], 12)], 10),
        cat('التشغيل والصيانة', [], 20),
        cat('التشغيل والصيانة', [], 21),
        cat('العلوم الأساسية والتطبيقية', [], 30),
        cat('الصحة والطب', [cat('التمريض', [], 41), cat('السلامة المهنية', [], 42)], 40),
        cat('مجالات أخرى', [cat('السلامة المهنية', [], 51)], 50),
      ],
      1
    ),
    cat('خدمات الأفراد', [], 2),
  ];
}

describe('storeCatalog', () => {
  it('compares Arabic names without hamza, taa marbuta or diacritics differences', () => {
    expect(normalizeArabic('  الإدارة   العامّة ')).toBe(normalizeArabic('الادارة العامه'));
  });

  it('reads the numeric category id, from the URL when the API sends only the hash', () => {
    expect(
      categoryNumericId({ id: 'xoEbYG', name: 'x', url: 'https://uoctc.com/a/c1258377891' })
    ).toBe(1258377891);
  });

  it('maps the site fields to the store categories, without the health field', () => {
    const map = mapStoreCatalog(storeTree());
    expect(map).not.toBeNull();
    expect(map!.root).toBe(1);
    // Names used only under «الصحة والطب» («السلامة المهنية» is also used elsewhere), and the
    // medical categories of other fields.
    expect(map!.hidden).toEqual(
      new Set(
        [
          'الصحة والطب',
          'التمريض',
          'الإدارة الصحية',
          'إدارة المستشفيات',
          'الهندسة الطبية الحيوية',
        ].map(normalizeArabic)
      )
    );
    expect(map!.fields[engineering]).toEqual([10]);
    // The store holds «التشغيل والصيانة» twice: both count.
    expect(map!.fields[operations]).toEqual([20, 21]);
    // «العلوم» on the site is «العلوم الأساسية والتطبيقية» in the store.
    expect(map!.fields[sciences]).toEqual([30]);
    expect(map!.specialties[engineering].get('هندسة الغاز')).toEqual([11]);
  });

  it('lists all programs, a field, or a specialty; an unknown specialty matches nothing', () => {
    const map = mapStoreCatalog(storeTree())!;
    const { hidden } = map;
    expect(programSources(map, null, '')).toEqual({ ids: [1], hidden });
    expect(programSources(map, operations, '')).toEqual({ ids: [20, 21], hidden });
    expect(programSources(map, engineering, 'هندسة الغاز')).toEqual({ ids: [11], hidden });
    expect(programSources(map, engineering, 'الهندسة المدنية').ids).toEqual([]);
  });

  it('lists the field after a specialty when the field has no specialty categories', () => {
    const map = mapStoreCatalog(storeTree())!;
    expect(programSources(map, sciences, 'الإحصاء').ids).toEqual([]);
    expect(fieldRestSources(map, sciences, 'الإحصاء')?.ids).toEqual([30]);
    expect(programSources(map, operations, 'الصيانة').ids).toEqual([]);
    expect(fieldRestSources(map, operations, 'الصيانة')?.ids).toEqual([20, 21]);
  });

  it('adds the rest of the field after a specialty that has its own categories', () => {
    const map = mapStoreCatalog(storeTree())!;
    expect(fieldRestSources(map, engineering, 'هندسة الغاز')).toEqual({
      ids: [10],
      hidden: map.hidden,
    });
    // A specialty with no store category of its own still gets its field.
    expect(fieldRestSources(map, engineering, 'الهندسة المدنية')?.ids).toEqual([10]);
    // Nothing to add to all programs or to a whole field.
    expect(fieldRestSources(map, null, '')).toBeNull();
    expect(fieldRestSources(map, engineering, '')).toBeNull();
  });

  it('keeps the field programs that the specialty does not list, in the field order', () => {
    const p = (id: string | number) => ({ id, name: `p${id}` }) as unknown as Product;
    expect(restOfField([p(2), p('5')], [p('5'), p('1'), p(2), p('3')]).map((x) => x.id)).toEqual([
      '1',
      '3',
    ]);
    expect(restOfField([], [p('1')]).map((x) => x.id)).toEqual(['1']);
  });

  it('merges the lists of several categories, each program once, without hidden ones', () => {
    const map = mapStoreCatalog(storeTree())!;
    const p = (id: string, main: string) =>
      ({ id, name: `p${id}`, category: { name: main, url: null } }) as unknown as Product;
    expect(
      mergePrograms(
        [
          [p('1', 'القانون'), p('2', 'هندسة البيئة')],
          [p('2', 'هندسة البيئة'), p('3', 'التمريض'), p('4', 'السلامة المهنية')],
          [p('5', 'الهندسة الطبية الحيوية'), p('6', 'هندسة الغاز')],
        ],
        map.hidden
      ).map((x) => x.id)
    ).toEqual(['1', '2', '4', '6']);
  });

  it('finds the training categories when the top category was renamed', () => {
    const tree = storeTree();
    tree[0] = { ...tree[0], name: 'البرامج' };
    expect(mapStoreCatalog(tree)?.fields[engineering]).toEqual([10]);
  });

  it('gives no map when the store has no training categories', () => {
    expect(mapStoreCatalog([cat('خدمات الأفراد')])).toBeNull();
  });

  it('finds a finder choice by name: the specialty under its own field, else the field', () => {
    const ids = (found: { specialty: Category[]; field: Category[] }) => ({
      specialty: categoryIds(found.specialty),
      field: categoryIds(found.field),
    });
    const tree = storeTree();
    expect(ids(choiceCategories(tree, { field: 'الهندسة', specialty: 'هندسة الغاز' }))).toEqual({
      specialty: [11],
      field: [10],
    });
    // Read the way a person reads it, and «العلوم» is the store's «العلوم الأساسية والتطبيقية».
    expect(ids(choiceCategories(tree, { field: 'الهندسه', specialty: 'هندسه الغاز' })).specialty).toEqual([11]);
    expect(ids(choiceCategories(tree, { field: 'العلوم', specialty: 'الإحصاء' }))).toEqual({
      specialty: [],
      field: [30],
    });
    // The store holds the field twice: both count.
    expect(ids(choiceCategories(tree, { field: 'التشغيل والصيانة' })).field).toEqual([20, 21]);
    // A specialty of another field is not taken, nor a field the site leaves out.
    expect(ids(choiceCategories(tree, { field: 'الهندسة', specialty: 'السلامة المهنية' })).specialty).toEqual([]);
    expect(ids(choiceCategories(tree, { field: 'الصحة والطب', specialty: 'التمريض' }))).toEqual({
      specialty: [],
      field: [],
    });
    expect(ids(choiceCategories(tree, {}))).toEqual({ specialty: [], field: [] });
  });

  it('takes the category numbers the sheet gives when the store has them', () => {
    const tree = storeTree();
    expect(categoryById(tree, 12)?.name).toBe('الهندسة الطبية الحيوية');
    const linked = choiceCategories(tree, {
      field: 'الهندسة',
      specialty: 'هندسة الغاز',
      specialtyCategory: 12,
      fieldCategory: 21,
    });
    expect(categoryIds(linked.specialty)).toEqual([12]);
    expect(categoryIds(linked.field)).toEqual([21]);
    // A number the store does not have falls back to the name.
    const unknown = choiceCategories(tree, { field: 'الهندسة', specialty: 'هندسة الغاز', specialtyCategory: 999 });
    expect(categoryIds(unknown.specialty)).toEqual([11]);
  });

  it('reads the language from the product tags', () => {
    const p = { tags: [{ name: 'الانجليزية', url: '' }] } as unknown as Product;
    expect(tagFrom(p, LANGUAGE_TAGS)).toBe('الإنجليزية');
    expect(tagFrom({ tags: [] } as unknown as Product, LANGUAGE_TAGS)).toBeUndefined();
  });
});
