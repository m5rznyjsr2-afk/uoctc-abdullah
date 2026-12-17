import { taxonomy } from './data/site';
import { ready, safeUrl } from './shared';

/*
 * Links the site's fields and specialties to the store's categories, by name:
 *   «الدورات التدريبية» → one category per field → one sub-category per specialty.
 * A program shows under a field or specialty when the merchant put it in that category in Salla.
 *
 * Salla answers a request for several categories at once with the programs found in all of
 * them, not in any of them, so each category is asked for on its own and the lists are merged.
 *
 * A program can sit in several categories. It is left out only when its main category belongs
 * to a field the site does not show, or is a medical category of another field, so a program
 * also filed under «الصحة والطب» stays listed.
 */

/** The store category that holds the training fields. */
const TRAINING_ROOT = 'الدورات التدريبية';
/** The store category of the certificate preparation programs («الشهادات الاحترافية»). */
export const CERTIFICATES_CATEGORY = 'الشهادات الاحترافية';
/** The store category of the career services for individuals. */
export const SERVICES_CATEGORY = 'خدمات الأفراد';
/** Site field names that the store spells differently. */
const FIELD_ALIASES: Record<string, string> = { العلوم: 'العلوم الأساسية والتطبيقية' };
/** Store fields the site does not show (no health or medicine field). */
const EXCLUDED_FIELDS = ['الصحة والطب'];
/** Medical categories under other fields: their programs are not shown either. */
const MEDICAL_CATEGORIES = ['الإدارة الصحية', 'إدارة المستشفيات', 'الهندسة الطبية الحيوية'];

/** Names of the training categories: the top one, the fields, the specialties, the medical ones. */
const TRAINING_NAMES = new Set(
  [
    TRAINING_ROOT,
    ...EXCLUDED_FIELDS,
    ...MEDICAL_CATEGORIES,
    ...taxonomy.flatMap((f) => [f.name, FIELD_ALIASES[f.name] ?? f.name, ...f.specialties]),
  ].map(normalizeArabic)
);

/** Whether a store category belongs to the training tree, by its name. */
export function isTrainingCategoryName(name: string): boolean {
  return TRAINING_NAMES.has(normalizeArabic(name));
}

/** Language and program-type filters read the product's tags, with these exact names. */
export const LANGUAGE_TAGS = ['العربية', 'الإنجليزية'];
export const TYPE_TAGS = ['تدريب وتطوير', 'برنامج تحضيري لشهادة احترافية'];

/** Compares Arabic names the way a person reads them: hamza forms, taa marbuta, diacritics. */
export function normalizeArabic(value: string): string {
  return value
    .replace(/[ً-ْٰـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Twilight is moving from numeric id_ to id. Older trees also carry a hashed id.
 * Prefer the canonical category URL to an ambiguous all-digit string in id. */
export function categoryNumericId(c: Category): number | undefined {
  const numeric = (value: unknown) => {
    if (typeof value === 'string' && /^\d+$/.test(value)) value = Number(value);
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : undefined;
  };
  const match = /\/c(\d+)(?:[/?#]|$)/.exec(c.url ?? '');
  return numeric(c.id_) ?? (typeof c.id === 'number' ? numeric(c.id) : undefined)
    ?? numeric(match?.[1]) ?? numeric(c.id);
}

/** A top store category's numeric id, by its name. */
export function topCategoryId(categories: Category[], name: string): number | undefined {
  const wanted = normalizeArabic(name);
  const found = categories.find((c) => normalizeArabic(c.name) === wanted);
  return found ? categoryNumericId(found) : undefined;
}

function childrenOf(c: Category): Category[] {
  // Same fallback as the source theme's categoryBreadcrumbs helper.
  if (Array.isArray(c.sub_categories) && c.sub_categories.length) return c.sub_categories;
  return Array.isArray(c.items) ? c.items : [];
}

function namesIn(nodes: Category[], into = new Set<string>()): Set<string> {
  for (const node of nodes) {
    into.add(normalizeArabic(node.name));
    namesIn(childrenOf(node), into);
  }
  return into;
}

function idsOf(categories: Category[]): number[] {
  return categories.map(categoryNumericId).filter((id): id is number => id !== undefined);
}

function fieldKey(name: string): string {
  return normalizeArabic(FIELD_ALIASES[name] ?? name);
}

function findTrainingRoot(categories: Category[]): Category | undefined {
  const root = normalizeArabic(TRAINING_ROOT);
  const named = categories.find((c) => normalizeArabic(c.name) === root);
  if (named) return named;
  // Renamed: take the top category that holds most of the site's fields.
  const fieldNames = new Set(taxonomy.map((f) => fieldKey(f.name)));
  let best: Category | undefined;
  let bestCount = 0;
  for (const c of categories) {
    const count = childrenOf(c).filter((x) => fieldNames.has(normalizeArabic(x.name))).length;
    if (count > bestCount) {
      best = c;
      bestCount = count;
    }
  }
  return bestCount >= 3 ? best : undefined;
}

export interface StoreCatalogMap {
  /** «الدورات التدريبية»: every training program, for «جميع البرامج». */
  root: number;
  /** Category names found only under the fields the site leaves out, and the medical categories of other fields: a program whose main category has one of them is not listed. */
  hidden: ReadonlySet<string>;
  /** Per site field (taxonomy index): the store categories with that name. */
  fields: number[][];
  /** Per site field: specialty → the store sub-categories with that name. */
  specialties: Map<string, number[]>[];
  /** «الشهادات الاحترافية», when the store has it: its programs are certificates, not courses. */
  certificates?: number;
}

export function mapStoreCatalog(categories: Category[]): StoreCatalogMap | null {
  const root = findTrainingRoot(categories);
  const rootId = root && categoryNumericId(root);
  if (!root || rootId === undefined) return null;
  const excludedNames = new Set(EXCLUDED_FIELDS.map(normalizeArabic));
  const isExcluded = (c: Category) => excludedNames.has(normalizeArabic(c.name));
  const storeFields = childrenOf(root).filter((c) => !isExcluded(c));
  const excludedTrees = childrenOf(root).filter(isExcluded);
  // A name also used outside those fields says nothing about where the program belongs.
  const outside = new Set<string>();
  const walkOutside = (nodes: Category[]) => {
    for (const node of nodes) {
      if (excludedTrees.includes(node)) continue;
      outside.add(normalizeArabic(node.name));
      walkOutside(childrenOf(node));
    }
  };
  walkOutside(categories);
  const hidden = new Set([
    ...[...namesIn(excludedTrees)].filter((name) => !outside.has(name)),
    ...MEDICAL_CATEGORIES.map(normalizeArabic),
  ]);
  // The store can hold the same field twice; both count.
  const fieldCategories = taxonomy.map((f) =>
    storeFields.filter((c) => normalizeArabic(c.name) === fieldKey(f.name))
  );
  const specialties = taxonomy.map((f, i) => {
    const wanted = new Map(f.specialties.map((s) => [normalizeArabic(s), s]));
    const found = new Map<string, number[]>();
    const walk = (nodes: Category[]) => {
      for (const node of nodes) {
        const specialty = wanted.get(normalizeArabic(node.name));
        const id = categoryNumericId(node);
        if (specialty && id !== undefined)
          found.set(specialty, [...(found.get(specialty) ?? []), id]);
        walk(childrenOf(node));
      }
    };
    for (const c of fieldCategories[i]) walk(childrenOf(c));
    return found;
  });
  return {
    root: rootId,
    hidden,
    fields: fieldCategories.map(idsOf),
    specialties,
    certificates: topCategoryId(categories, CERTIFICATES_CATEGORY),
  };
}

/** A store category by its number, at any depth of the tree. */
export function categoryById(nodes: Category[], id: number): Category | undefined {
  for (const node of nodes) {
    if (categoryNumericId(node) === id) return node;
    const inner = categoryById(childrenOf(node), id);
    if (inner) return inner;
  }
  return undefined;
}

/** The store categories with this name under the given ones, at any depth, in the store's order. */
function categoriesNamed(nodes: Category[], name: string): Category[] {
  const wanted = normalizeArabic(name);
  const found: Category[] = [];
  const walk = (list: Category[]) => {
    for (const node of list) {
      if (normalizeArabic(node.name) === wanted) found.push(node);
      walk(childrenOf(node));
    }
  };
  walk(nodes);
  return found;
}

/** A finder's choice, as the career network names it, with the categories its sheet links. */
export interface StoreChoice {
  field?: string;
  specialty?: string;
  /** «رقم تصنيف سلة» of the field, when the sheet has one. */
  fieldCategory?: number;
  /** «رقم تصنيف سلة» of the specialty, when the sheet has one. */
  specialtyCategory?: number;
}

/** The store categories of a finder's choice: its specialty's own, and its field's. */
export interface ChoiceCategories {
  specialty: Category[];
  field: Category[];
}

/**
 * The store categories of a finder's choice, found as the catalog finds them: by name, under
 * «الدورات التدريبية», a specialty among its own field's sub-categories only («العلوم» is the
 * store's «العلوم الأساسية والتطبيقية»), never the health field the site leaves out. A number the
 * sheet gives wins over the name when the store has it. Empty lists when the store has no such
 * category.
 */
export function choiceCategories(categories: Category[], choice: StoreChoice): ChoiceCategories {
  const linked = (id: number | undefined) => {
    const found = id === undefined ? undefined : categoryById(categories, id);
    return found ? [found] : [];
  };
  const root = findTrainingRoot(categories);
  const named = (name: string | undefined, under: Category[]) =>
    name ? categoriesNamed(under, name) : [];
  const fieldWanted = choice.field ? fieldKey(choice.field) : undefined;
  // No health or medicine field, as on the catalog.
  const left = EXCLUDED_FIELDS.map(normalizeArabic);
  const fieldsByName =
    root && fieldWanted && !left.includes(fieldWanted)
      ? childrenOf(root).filter((c) => normalizeArabic(c.name) === fieldWanted)
      : [];
  const field = linked(choice.fieldCategory);
  const fields = field.length ? field : fieldsByName;
  const specialty = linked(choice.specialtyCategory);
  return {
    specialty: specialty.length ? specialty : named(choice.specialty, fields.flatMap(childrenOf)),
    field: fields,
  };
}

/** The numeric ids of these categories, each once. */
export function categoryIds(list: Category[]): number[] {
  return [...new Set(idsOf(list))];
}

export interface ProgramSources {
  /** The store categories whose programs are listed together. None means nothing matches. */
  ids: number[];
  /** Main-category names whose programs are left out. */
  hidden: ReadonlySet<string>;
}

/** No main category is left out. */
export const NO_HIDDEN: ReadonlySet<string> = new Set();

/** One store category's programs, or nothing while its id is unknown. */
export function categorySources(
  id: number | undefined,
  hidden: ReadonlySet<string> = NO_HIDDEN
): ProgramSources | null {
  return id === undefined ? null : { ids: [id], hidden };
}

/** What to list for a choice: all programs, a field, or one specialty's own programs. */
export function programSources(
  map: StoreCatalogMap,
  field: number | null,
  specialty: string
): ProgramSources {
  const { hidden } = map;
  if (field === null) return { ids: [map.root], hidden };
  if (!specialty) return { ids: map.fields[field] ?? [], hidden };
  return { ids: map.specialties[field]?.get(specialty) ?? [], hidden };
}

/**
 * The rest of a field, listed after a specialty's own programs. Salla links a program to 15
 * categories at most and makes categories two levels deep, so a program sits in a few
 * specialties of a field, or in the field alone. Null without a specialty.
 */
export function fieldRestSources(
  map: StoreCatalogMap,
  field: number | null,
  specialty: string
): ProgramSources | null {
  if (field === null || !specialty) return null;
  return { ids: map.fields[field] ?? [], hidden: map.hidden };
}

/** The field's programs that the specialty does not list already, in the field's order. */
export function restOfField(own: Product[], field: Product[]): Product[] {
  const ids = new Set(own.map((p) => String(p.id)));
  return field.filter((p) => !ids.has(String(p.id)));
}

export function productTagNames(p: Product): string[] {
  return (p.tags ?? []).map((t) => normalizeArabic(t.name ?? ''));
}

/** The first of `options` that the product carries as a tag. */
export function tagFrom(p: Product, options: string[]): string | undefined {
  const tags = productTagNames(p);
  return options.find((o) => tags.includes(normalizeArabic(o)));
}

/** The programs of several lists, each once, in the store's order, without hidden ones. */
export function mergePrograms(lists: Product[][], hidden?: ReadonlySet<string>): Product[] {
  const seen = new Set<string>();
  const merged: Product[] = [];
  for (const p of lists.flat()) {
    // List responses send the id as a numeric string.
    const id = String(p.id);
    if (seen.has(id)) continue;
    const main = p.category?.name;
    if (main && hidden?.has(normalizeArabic(main))) continue;
    seen.add(id);
    merged.push(p);
  }
  return merged;
}

export interface Category {
  id: number | string;
  id_?: number | string;
  name: string;
  url?: string;
  sub_categories?: Category[];
  items?: Category[];
}

export interface Product {
  id: number | string;
  name: string;
  url: string;
  description?: string;
  category?: { name: string };
  tags?: { name: string }[];
  brand?: { name: string };
  status?: string;
  is_available?: boolean;
  is_out_of_stock?: boolean;
}

/* Twilight JS SDK for Twig. Category and product lists are shared between the
 * catalog, guidance results and certification explorer for five minutes.
 * Failed requests are evicted so later attempts can succeed. */
interface CacheEntry<T> {
  expires: number;
  request: Promise<T>;
}
const trees = new Map<string, CacheEntry<Category[]>>();
const programs = new Map<string, CacheEntry<Product[]>>();

function cached<T>(cache: Map<string, CacheEntry<T>>, key: string, load: () => Promise<T>) {
  const found = cache.get(key);
  if (found && found.expires > Date.now()) return found.request;
  const request = load().catch((error) => {
    if (cache.get(key)?.request === request) cache.delete(key);
    throw error;
  });
  cache.set(key, { request, expires: Date.now() + 5 * 60 * 1000 });
  return request;
}

export function loadCategories(): Promise<Category[]> {
  return cached(trees, 'categories', async () => {
    const salla = await ready();
    // The standalone Twig preview has no store.
    if (!salla) return [];
    const response = await salla.product.categories();
    if (!Array.isArray(response?.data)) throw new Error('Missing Salla category list');
    return response.data;
  });
}

const PER_PAGE = 50;
const MAX_PAGES = 6;

/** Extract the token only. Never fetch or navigate to a pagination URL directly. */
function pageToken(next: string): { page?: number; cursor?: string } {
  const cursor = /[?&]cursor=([^&]+)/.exec(next);
  if (cursor) return { cursor: decodeURIComponent(cursor[1]) };
  const page = /[?&]page=([0-9]+)/.exec(next);
  if (page) return { page: Number(page[1]) };
  return { cursor: next };
}

function listProducts(source: 'categories' | 'selected', ids: number[]): Promise<Product[]> {
  return cached(programs, source + ':' + ids.join(','), async () => {
    const salla = await ready();
    if (!salla || !ids.length) return [];
    const items: Product[] = [];
    let next = '';
    const seen = new Set<string>();
    for (let page = 0; page < MAX_PAGES; page++) {
      const response = await salla.product.fetch({
        source,
        source_value: ids,
        per_page: source === 'selected' ? ids.length : PER_PAGE,
        ...(next ? pageToken(next) : {}),
      });
      if (!Array.isArray(response?.data)) throw new Error('Missing Salla product list');
      for (const item of response.data as Product[]) {
        const url = safeUrl(item.url);
        if (url && item.id != null && item.status !== 'hidden') items.push({ ...item, url });
      }
      // Product lists use cursor.next. Twig's paged SuccessResponse also supports
      // pagination.links.next or an explicit currentPage / totalPages pair.
      const pagination = response.pagination;
      const current = Number(pagination?.currentPage);
      const total = Number(pagination?.totalPages);
      next = response.cursor ? response.cursor.next : pagination?.links?.next ??
        (Number.isInteger(current) && current > 0 && Number.isInteger(total) && current < total
          ? '?page=' + (current + 1) : '');
      if (!next || seen.has(next) || !response.data.length) break;
      seen.add(next);
    }
    return items;
  });
}

/** Salla intersects multiple categories in one request. Fetch separately and merge. */
export async function loadPrograms(sources: ProgramSources | null): Promise<Product[]> {
  if (!sources) return [];
  const lists = await Promise.all(sources.ids.map((id) => listProducts('categories', [id])));
  return mergePrograms(lists, sources.hidden);
}

/** Career recommendations show a link only for a product the store returned. */
export async function loadSelected(ids: number[]): Promise<Map<number, Product>> {
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  const found = new Map<number, Product>();
  for (let i = 0; i < sorted.length; i += PER_PAGE) {
    const batch = sorted.slice(i, i + PER_PAGE);
    const products = await listProducts('selected', batch);
    for (const product of products) found.set(Number(product.id), product);
  }
  return found;
}
