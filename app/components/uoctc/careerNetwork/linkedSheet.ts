import { splitValues, cellNumber } from './csv';
import {
  buildNetwork,
  COLUMNS,
  NETWORK_TABS,
  evidenceKey,
  nameKey,
  placeOf,
  recommendationKey,
  type CareerNetwork,
  type Problem,
  type SheetPlace,
  type TabKey,
} from './model';

/*
 * The network's sheet in its linked form: each job, skill, credential and reference is written
 * once, and link tabs tie them to recommendations («ربط الوظائف بالمهارات»,
 * «ربط الوظائف بالاعتمادات», «ربط المسارات بالتوصيات»). The model reads ten flat tables
 * (`NETWORK_TABS`); this file turns the linked tabs into those tables and remembers the tab and
 * row each flat row came from, so the preview page points the merchant at the row to fix.
 *
 * A list point («معارف أساسية: …», «تعرّف على مهن أدق …») is not written out in the linked
 * sheet: its links hold the parts (each skill, the job, the reference). The sentence is built
 * here, in the words those points had before the sheet was split into links, and it names the
 * occupation the way the cited ESCO reference names it.
 */

export type LinkedTabKey =
  | 'fields'
  | 'specialties'
  | 'jobs'
  | 'paths'
  | 'pathLinks'
  | 'skills'
  | 'skillLinks'
  | 'credentials'
  | 'credentialLinks'
  | 'steps'
  | 'advice'
  | 'recommendations'
  | 'references'
  | 'lists';

/**
 * The suffix of the linked tabs' titles in the live sheet: there they sit beside the flat tabs
 * (`NETWORK_TABS`), four of which have the same names («المجالات», «التخصصات», «المهارات»,
 * «التوصيات»), and a sheet's titles must differ.
 */
const SUFFIX = ' (v6)';

/**
 * The tabs the site reads, by the fixed id each is given in the sheet (`gid`) and its title there.
 * The site fetches a tab by its id; the title only names it in the preview page's notes. The
 * workbook's other tabs («قاموس البيانات», «ملاحظات المراجعة», «سجل التغييرات») are for its
 * editors, and the site does not read them.
 */
export const LINKED_TABS: Record<LinkedTabKey, { gid: number; title: string }> = {
  fields: { gid: 201, title: `المجالات${SUFFIX}` },
  specialties: { gid: 202, title: `التخصصات${SUFFIX}` },
  jobs: { gid: 203, title: `الوظائف${SUFFIX}` },
  paths: { gid: 204, title: `المسارات المهنية${SUFFIX}` },
  pathLinks: { gid: 205, title: `ربط المسارات بالتوصيات${SUFFIX}` },
  skills: { gid: 206, title: `المهارات${SUFFIX}` },
  skillLinks: { gid: 207, title: `ربط الوظائف بالمهارات${SUFFIX}` },
  credentials: { gid: 208, title: `الاعتمادات${SUFFIX}` },
  credentialLinks: { gid: 209, title: `ربط الوظائف بالاعتمادات${SUFFIX}` },
  steps: { gid: 210, title: `الخطوات العملية${SUFFIX}` },
  advice: { gid: 211, title: `النصائح العامة${SUFFIX}` },
  recommendations: { gid: 212, title: `التوصيات${SUFFIX}` },
  references: { gid: 213, title: `المراجع${SUFFIX}` },
  lists: { gid: 214, title: `القوائم والإعدادات${SUFFIX}` },
};

/** A column by its name for programs (the tab's second row) and its title (the first). */
type Column = readonly [name: string, title: string];

const ORDER: Column = ['order', 'الترتيب'];
const EVIDENCE: Column = ['reference_ids', 'المراجع (أرقام الأدلة)'];
const PRODUCTS: Column = ['salla_product_ids', 'أرقام المنتجات (سلة)'];
/** «الآن» or «لاحقًا»; empty, it is worked out from the credential's requirement. */
const TIMING: Column = ['timing', 'التوقيت'];
const PRODUCT_WHY_AR: Column = ['product_reason_ar', 'سبب ترشيح المنتج'];
const PRODUCT_WHY_EN: Column = ['product_reason_en', 'Why this program'];
const RECOMMENDATION: Column = ['recommendation_id', 'رقم التوصية'];

const LINKED_COLUMNS = {
  fields: {
    code: ['field_id', 'رمز المجال'],
    ar: ['field_ar', 'المجال'],
    en: ['field_en', 'المجال بالإنجليزية'],
    order: ORDER,
    status: ['status', 'الحالة'],
    category: ['salla_category_id', 'رقم تصنيف سلة'],
  },
  specialties: {
    fieldCode: ['field_id', 'رمز المجال'],
    field: ['field_ar', 'المجال'],
    ar: ['spec_ar', 'التخصص'],
    en: ['spec_en', 'التخصص بالإنجليزية'],
    order: ORDER,
    status: ['status', 'الحالة'],
    category: ['salla_category_id', 'رقم تصنيف سلة'],
  },
  jobs: {
    code: ['job_id', 'رمز الوظيفة'],
    ar: ['job_ar', 'الوظيفة'],
    en: ['job_en', 'الوظيفة بالإنجليزية'],
    type: ['record_type', 'نوع السجل'],
    field: ['field_as_in_original', 'المجال (كما في الأصل)'],
    specialties: ['specializations', 'التخصصات'],
    descAr: ['description_ar', 'الوصف'],
    descEn: ['description_en', 'الوصف بالإنجليزية'],
    evidence: EVIDENCE,
  },
  paths: {
    code: ['path_id', 'رمز المسار'],
    target: ['target_job_id', 'رمز وظيفة الهدف'],
    parent: ['parent_job_id', 'رمز المهنة الأم'],
    type: ['path_type', 'نوع المسار'],
    goal: ['goal_condition', 'شرط الهدف (كما في المصدر)'],
  },
  pathLinks: {
    path: ['path_id', 'رمز المسار'],
    recommendation: RECOMMENDATION,
    evidence: EVIDENCE,
    order: ORDER,
  },
  skills: {
    code: ['skill_id', 'رمز المهارة'],
    ar: ['skill_ar', 'المهارة / المعرفة'],
    en: ['skill_en', 'بالإنجليزية'],
    type: ['skill_type', 'نوع المهارة / مصدرها'],
    field: ['field', 'المجال'],
    descAr: ['description_ar', 'الوصف / السبب'],
    descEn: ['description_en', 'الوصف / السبب بالإنجليزية'],
    specialties: ['specializations_as_in_original', 'التخصصات (كما في الأصل)'],
    evidence: EVIDENCE,
  },
  skillLinks: {
    job: ['job_id', 'رمز الوظيفة'],
    skill: ['skill_id', 'رمز المهارة'],
    relation: ['relation_or_skill_level', 'نوع العلاقة / مستوى المهارة'],
    goal: ['goal_condition_as_in_original', 'شرط الهدف على النقطة (كما في الأصل)'],
    recommendation: RECOMMENDATION,
    evidence: EVIDENCE,
    products: PRODUCTS,
    productWhyAr: PRODUCT_WHY_AR,
    productWhyEn: PRODUCT_WHY_EN,
    order: ORDER,
  },
  credentials: {
    code: ['credential_id', 'رمز الاعتماد'],
    ar: ['credential_ar', 'الاعتماد'],
    en: ['credential_en', 'بالإنجليزية'],
    category: ['credential_type', 'التصنيف (شهادة/دورة/عضوية/رخصة)'],
    issuer: ['issuer', 'الجهة المانحة'],
    field: ['field', 'المجال'],
    specialties: ['specializations', 'التخصصات'],
    descAr: ['description_ar', 'الوصف / نص النقطة'],
    descEn: ['description_en', 'الوصف بالإنجليزية'],
    years: ['required_experience_years', 'سنوات الخبرة المطلوبة'],
    eligibilityAr: ['eligibility_ar', 'شرط التقدم'],
    eligibilityEn: ['eligibility_en', 'Eligibility'],
    eligibilityEvidence: ['eligibility_evidence_ids', 'أدلة شرط التقدم (أرقام الأدلة)'],
    evidence: EVIDENCE,
    descriptionEvidence: ['description_evidence_ids', 'أدلة الوصف'],
  },
  credentialLinks: {
    credential: ['credential_id', 'رمز الاعتماد'],
    need: ['required_or_optional', 'شرط أو خيار (كما في الأصل)'],
    whyAr: ['why_ar', 'لماذا (كما في الأصل)'],
    whyEn: ['why_en', 'Why'],
    recommendation: RECOMMENDATION,
    evidence: EVIDENCE,
    products: PRODUCTS,
    productWhyAr: PRODUCT_WHY_AR,
    productWhyEn: PRODUCT_WHY_EN,
    order: ORDER,
    timing: TIMING,
  },
  steps: {
    recommendation: RECOMMENDATION,
    order: ORDER,
    textAr: ['step_ar', 'الخطوة'],
    textEn: ['step_en', 'الخطوة بالإنجليزية'],
    whyAr: ['why_ar', 'لماذا'],
    whyEn: ['why_en', 'لماذا بالإنجليزية'],
    need: ['required_or_optional', 'شرط أو خيار'],
    stage: ['stage_condition', 'شرط المرحلة'],
    qualification: ['qualification_condition', 'شرط المؤهل'],
    experience: ['experience_condition', 'شرط الخبرة'],
    goal: ['goal_condition', 'شرط الهدف'],
    timing: TIMING,
    evidence: EVIDENCE,
    products: PRODUCTS,
    productWhyAr: PRODUCT_WHY_AR,
    productWhyEn: PRODUCT_WHY_EN,
  },
  advice: {
    recommendation: RECOMMENDATION,
    kind: ['point_type_as_in_original', 'نوع النقطة (كما في المصدر)'],
    order: ORDER,
    textAr: ['text_ar', 'النص'],
    textEn: ['text_en', 'النص بالإنجليزية'],
    whyAr: ['why_ar', 'لماذا'],
    whyEn: ['why_en', 'لماذا بالإنجليزية'],
    need: ['required_or_optional', 'شرط أو خيار'],
    goal: ['goal_condition', 'شرط الهدف'],
    evidence: EVIDENCE,
    products: PRODUCTS,
    timing: TIMING,
  },
  recommendations: {
    id: RECOMMENDATION,
    status: ['status', 'الحالة'],
    kind: ['recommendation_type', 'نوع التوصية'],
    engine: ['engine', 'المحرك'],
    field: ['field', 'المجال'],
    specialty: ['specialization', 'التخصص'],
    stage: ['stage', 'المرحلة'],
    qualification: ['qualification', 'المؤهل'],
    experience: ['experience', 'الخبرة'],
    goal: ['goal', 'الهدف'],
    priority: ['priority', 'الأولوية'],
    path: ['proposed_track', 'المسار المقترح'],
    pathJob: ['job_id', 'رمز الوظيفة (المسار المقترح)'],
    titleAr: ['title_ar', 'العنوان'],
    titleEn: ['title_en', 'Title'],
    whyAr: ['why_it_fits_ar', 'لماذا تناسبه'],
    whyEn: ['why_it_fits_en', 'Why it fits'],
    whyEvidence: ['why_evidence', 'أدلة لماذا تناسبه'],
    nextAr: ['next_step_ar', 'الخطوة التالية'],
    nextEn: ['next_step_en', 'Next step'],
    nextEvidence: ['next_step_evidence', 'أدلة الخطوة التالية'],
    notes: ['internal_notes', 'ملاحظات داخلية'],
  },
  references: {
    id: ['evidence_id', 'رقم الدليل'],
    ar: ['source_ar', 'المصدر'],
    en: ['source_en', 'Source'],
    url: ['url', 'الرابط'],
    quote: ['quoted_text_ar', 'النص المقتبس'],
    quoteEn: ['quoted_text_en', 'Quoted text'],
    accessed: ['accessed_date', 'تاريخ الاطلاع'],
  },
  lists: {
    origin: ['original_sheet', 'الورقة الأصلية'],
    list: ['list_or_key', 'القائمة / المفتاح'],
    ar: ['value_ar', 'عربي'],
    en: ['value_en', 'English'],
    order: ORDER,
    status: ['status', 'الحالة'],
    noExperience: ['no_experience_question', 'بلا سؤال الخبرة'],
    beforeGraduation: ['before_graduation', 'قبل التخرج'],
    yearsFrom: ['from_year', 'من سنة'],
    yearsTo: ['to_year', 'إلى سنة'],
    promotes: ['point_priority_or_description', 'تقديم النقاط / الوصف'],
  },
} satisfies Record<LinkedTabKey, Record<string, Column>>;

type ColumnsOf<T extends LinkedTabKey> = keyof (typeof LINKED_COLUMNS)[T] & string;

/**
 * Columns a sheet may lack: the site reads them as empty. «الترتيب» of the link tabs and
 * «أدلة الوصف» of the credentials came after the first linked sheet.
 */
const OPTIONAL: { [T in LinkedTabKey]?: ColumnsOf<T>[] } = {
  fields: ['code', 'order', 'status', 'category'],
  specialties: ['fieldCode', 'order', 'status', 'category'],
  jobs: ['type', 'field', 'specialties', 'descAr', 'descEn'],
  paths: ['parent', 'goal'],
  pathLinks: ['evidence', 'order'],
  skills: ['type', 'field', 'descAr', 'descEn', 'specialties'],
  skillLinks: ['job', 'goal', 'products', 'productWhyAr', 'productWhyEn', 'order'],
  credentials: [
    'category',
    'issuer',
    'field',
    'specialties',
    'descAr',
    'descEn',
    'years',
    'eligibilityAr',
    'eligibilityEn',
    'eligibilityEvidence',
    'descriptionEvidence',
  ],
  credentialLinks: ['need', 'whyEn', 'products', 'productWhyAr', 'productWhyEn', 'order', 'timing'],
  steps: ['need', 'stage', 'qualification', 'experience', 'goal', 'timing', 'products', 'productWhyAr', 'productWhyEn'],
  advice: ['kind', 'order', 'need', 'goal', 'products', 'timing'],
  recommendations: ['kind', 'stage', 'qualification', 'experience', 'goal', 'priority', 'pathJob', 'notes'],
  references: ['quoteEn'],
  lists: ['origin', 'beforeGraduation', 'yearsFrom', 'yearsTo', 'promotes'],
};

interface LinkedRow<K extends string> {
  row: number;
  get: (column: K) => string;
}

/** The second row of a linked tab may name its columns for programs («field_id», …): not data. */
function isNameRow(cells: string[] | undefined): boolean {
  const filled = (cells ?? []).map((c) => c.trim()).filter(Boolean);
  return filled.length >= 2 && filled.every((c) => /^[a-z][a-z0-9_]*$/.test(c));
}

function readLinked<T extends LinkedTabKey>(
  tab: T,
  rows: string[][] | undefined,
  problems: Problem[]
): LinkedRow<ColumnsOf<T>>[] {
  const title = LINKED_TABS[tab].title;
  if (!rows) {
    // Only the merchant's preview builds without a tab: the visitor's read fails instead.
    problems.push({
      level: 'error',
      tab: title,
      message: `لم تُقرأ ورقة «${title}»، ولن يرى الزائر أي توصية حتى تُقرأ.`,
    });
    return [];
  }
  const columns = LINKED_COLUMNS[tab] as Record<ColumnsOf<T>, Column>;
  const optional = (OPTIONAL[tab] ?? []) as ColumnsOf<T>[];
  const titles = (rows[0] ?? []).map((h) => nameKey(h));
  const names = isNameRow(rows[1]) ? rows[1].map((c) => c.trim()) : undefined;
  const index = {} as Record<ColumnsOf<T>, number>;
  for (const [column, [name, label]] of Object.entries(columns) as [ColumnsOf<T>, Column][]) {
    // The name for programs stays when an editor retitles a column; the title is the fallback.
    let at = names ? names.indexOf(name) : -1;
    if (at < 0) at = titles.indexOf(nameKey(label));
    index[column] = at;
    if (at < 0 && !optional.includes(column))
      problems.push({ level: 'error', tab: title, row: 1, message: `العمود «${label}» غير موجود في صف العناوين.` });
  }
  const first = names ? 2 : 1;
  const out: LinkedRow<ColumnsOf<T>>[] = [];
  rows.slice(first).forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    out.push({
      row: first + i + 1,
      get: (column) => (index[column] >= 0 ? (cells[index[column]] ?? '').trim() : ''),
    });
  });
  return out;
}

/** Whether the tab has this column at all, as opposed to an empty cell. */
function hasColumn(rows: string[][] | undefined, [name, label]: Column): boolean {
  if (!rows) return false;
  if (isNameRow(rows[1]) && rows[1].some((c) => c.trim() === name)) return true;
  return (rows[0] ?? []).some((h) => nameKey(h) === nameKey(label));
}

/** Where a row of a flat table came from. */
export interface LinkedSource {
  tab: LinkedTabKey;
  row: number;
}

type FlatCells<T extends TabKey> = Partial<Record<keyof (typeof COLUMNS)[T], string>>;

/** A flat table as the model reads it, header first, with the linked row behind each row. */
class FlatTable<T extends TabKey> {
  readonly rows: string[][];
  readonly sources = new Map<number, LinkedSource>();
  private readonly keys: (keyof (typeof COLUMNS)[T])[];

  constructor(tab: T) {
    const columns = COLUMNS[tab] as Record<keyof (typeof COLUMNS)[T], string>;
    this.keys = Object.keys(columns) as (keyof (typeof COLUMNS)[T])[];
    this.rows = [this.keys.map((k) => columns[k])];
  }

  add(cells: FlatCells<T>, source: LinkedSource) {
    this.rows.push(this.keys.map((k) => cells[k] ?? ''));
    // The model numbers rows as the sheet does: the header is row 1.
    this.sources.set(this.rows.length, source);
  }
}

const join = (values: string[]) => values.join('، ');

/** The reference numbers of a cell, each once, in their order. */
function referencesIn(...cells: string[]): string[] {
  const out: string[] = [];
  for (const cell of cells) for (const id of splitValues(cell)) if (!out.includes(id)) out.push(id);
  return out;
}

const withoutDot = (value: string) => value.trim().replace(/\.+$/, '');

/** An item of a list point: its Arabic name, then its English one, as ESCO labels are translations. */
function itemAr(ar: string, en: string): string {
  return en ? `${withoutDot(ar)} (${withoutDot(en)})` : withoutDot(ar);
}

const itemEn = (ar: string, en: string) => withoutDot(en || ar);

/** The kinds of skill link that make a list point, by «نوع العلاقة / مستوى المهارة». */
type ListKind = 'field' | 'knowledge' | 'skills' | 'optional';

const LIST_KINDS: Record<string, ListKind> = {
  [nameKey('مهارة مشتركة في المجال (ESCO)')]: 'field',
  [nameKey('معرفة أساسية (ESCO)')]: 'knowledge',
  [nameKey('مهارة أساسية (ESCO)')]: 'skills',
  [nameKey('معرفة/مهارة اختيارية لتوسيع الخبرة (ESCO)')]: 'optional',
};

/** «نوع المسار» of a narrower occupation under the recommendation's own. */
const NARROWER_PATH = nameKey('وجهة محتملة - مهنة أدق (ESCO)');

/** An occupation in both languages, as ESCO names it. */
interface Occupation {
  ar: string;
  en: string;
}

/** The fixed words of each list point; `items` are the list's names, joined. */
const LIST_WORDS: Record<
  ListKind | 'narrower',
  {
    text: (items: string) => string;
    textEn: (items: string) => string;
    why: (o: Occupation[]) => string;
    whyEn: (o: Occupation[]) => string;
  }
> = {
  knowledge: {
    text: (items) => `معارف أساسية: ${items}`,
    textEn: (items) => `Core knowledge: ${items}`,
    why: ([o]) => `يعدّها ESCO من المعارف الأساسية لمهنة «${o.ar}» (${o.en}).`,
    whyEn: ([o]) => `ESCO lists them as essential knowledge for “${o.en}”.`,
  },
  skills: {
    text: (items) => `مهارات أساسية: ${items}`,
    textEn: (items) => `Core skills: ${items}`,
    why: ([o]) => `يعدّها ESCO من المهارات الأساسية لمهنة «${o.ar}» (${o.en}).`,
    whyEn: ([o]) => `ESCO lists them as essential skills for “${o.en}”.`,
  },
  optional: {
    text: (items) => `معارف ومهارات توسّع بها خبرتك: ${items}`,
    textEn: (items) => `Knowledge and skills to broaden your experience: ${items}`,
    why: ([o]) => `يذكرها ESCO معارف ومهارات اختيارية لمهنة «${o.ar}» (${o.en}).`,
    whyEn: ([o]) => `ESCO lists them as optional knowledge and skills for “${o.en}”.`,
  },
  field: {
    text: (items) => `مهارات مشتركة في مجالك: ${items}`,
    textEn: (items) => `Skills shared across your field: ${items}`,
    why: (o) =>
      o.length
        ? `يعدّها ESCO أساسية لأكثر من مهنة يقابلها تخصص في هذا المجال، منها ${o.map((x) => `«${x.ar}» (${x.en})`).join(' و')}.`
        : 'يعدّها ESCO أساسية لأكثر من مهنة يقابلها تخصص في هذا المجال.',
    whyEn: (o) =>
      o.length
        ? `ESCO lists them as essential for more than one occupation matched to a specialty in this field, including “${o.map((x) => x.en).join('” and “')}”.`
        : 'ESCO lists them as essential for more than one occupation matched to a specialty in this field.',
  },
  narrower: {
    text: (items) => `تعرّف على مهن أدق يمكنك التوجه إليها: ${items}`,
    textEn: (items) => `Look into more specific occupations you could move towards: ${items}`,
    why: ([o]) => `يدرجها ESCO مهنًا أدق تحت مهنة «${o.ar}» (${o.en}).`,
    whyEn: ([o]) => `ESCO lists them as narrower occupations under “${o.en}”.`,
  },
};

/** The occupation an ESCO reference is about, from its «المصدر» and «Source». */
function occupationOf(reference: { ar: string; en: string } | undefined): Occupation | undefined {
  if (!reference) return undefined;
  const ar = /مهنة «([^»]+)»\s*$/.exec(reference.ar)?.[1];
  const en = /occupation “([^”]+)”\s*$/.exec(reference.en)?.[1];
  return ar && en ? { ar, en } : undefined;
}

/**
 * Where a point goes when «الترتيب» does not number it, as most recommendations ordered their
 * points before the sheet was split into links: the field's shared skills first, then the
 * occupation's core knowledge and skills, credentials, library skills, steps and advice, and the
 * optional and narrower lists last.
 */
const RANK = {
  field: 0,
  knowledge: 1,
  skills: 2,
  credential: 3,
  skill: 4,
  step: 5,
  advice: 6,
  optional: 7,
  narrower: 8,
} as const;

interface Candidate {
  cells: FlatCells<'points'>;
  source: LinkedSource;
  rank: number;
  /** «الترتيب» as written; undefined when empty. */
  order?: number;
  seq: number;
  /** For a credential link or step: the reason and references, to find one told twice. */
  said?: string;
}

/**
 * A recommendation's points in their order. A point numbered in «الترتيب» keeps its place among all
 * the recommendation's points, as the sheet numbered them before it was split into links; the
 * others fill the places left by kind (`RANK`), then in the sheet's order.
 */
export function inOrder<T extends { order?: number; rank: number; seq: number }>(points: T[]): T[] {
  const numbered = points.filter((c) => c.order !== undefined).sort((a, b) => a.order! - b.order! || a.seq - b.seq);
  const rest = points.filter((c) => c.order === undefined).sort((a, b) => a.rank - b.rank || a.seq - b.seq);
  const out: T[] = [];
  while (numbered.length || rest.length) {
    const place = out.length + 1;
    out.push(numbered.length && (numbered[0].order! <= place || !rest.length) ? numbered.shift()! : rest.shift()!);
  }
  return out;
}

const said = (why: string, references: string[]) =>
  `${why.replace(/\s+/g, ' ').trim()}|${references.map(evidenceKey).sort().join(',')}`;

export interface LinkedAdaptation {
  tables: Partial<Record<TabKey, string[][]>>;
  sources: Partial<Record<TabKey, Map<number, LinkedSource>>>;
  problems: Problem[];
}

const SETTING_KEYS = new Set([
  'consultation_product',
  'consultation_text',
  'consultation_button',
  'note_field',
  'note_general',
  'no_result',
  'hide_uncovered',
  'max_addons',
]);
const LIST_NAMES = new Set(['المرحلة', 'المؤهل', 'الخبرة', 'الهدف'].map(nameKey));

/** The linked tabs as the ten flat tables the model reads. */
export function adaptLinkedSheet(tables: Partial<Record<LinkedTabKey, string[][]>>): LinkedAdaptation {
  const problems: Problem[] = [];
  const read = <T extends LinkedTabKey>(tab: T) => readLinked(tab, tables[tab], problems);
  const report = (level: Problem['level'], tab: LinkedTabKey, row: number | undefined, message: string, recommendation?: string) =>
    problems.push({ level, tab: LINKED_TABS[tab].title, row, recommendation, message });

  // «القوائم والإعدادات»: the visitor's questions and the site's settings. The tab's own
  // vocabularies («publish_layer», «credential_kind», …) are for its editors.
  const settings = new FlatTable('settings');
  const lists = new FlatTable('lists');
  for (const r of read('lists')) {
    const key = r.get('list');
    const source = { tab: 'lists' as const, row: r.row };
    if (LIST_NAMES.has(nameKey(key)))
      lists.add(
        {
          list: key,
          ar: r.get('ar'),
          en: r.get('en'),
          order: r.get('order'),
          status: r.get('status'),
          noExperience: r.get('noExperience'),
          beforeGraduation: r.get('beforeGraduation'),
          yearsFrom: r.get('yearsFrom'),
          yearsTo: r.get('yearsTo'),
          promotes: r.get('promotes'),
        },
        source
      );
    else if (SETTING_KEYS.has(key.toLowerCase()) || nameKey(r.get('origin')) === nameKey('الإعدادات'))
      settings.add({ key, ar: r.get('ar'), en: r.get('en') }, source);
  }

  const fields = new FlatTable('fields');
  const fieldNames = new Map<string, string>();
  for (const r of read('fields')) {
    if (r.get('code')) fieldNames.set(r.get('code'), r.get('ar'));
    fields.add(
      { ar: r.get('ar'), en: r.get('en'), order: r.get('order'), status: r.get('status'), category: r.get('category') },
      { tab: 'fields', row: r.row }
    );
  }
  const specialties = new FlatTable('specialties');
  for (const r of read('specialties'))
    specialties.add(
      {
        field: fieldNames.get(r.get('fieldCode')) || r.get('field'),
        ar: r.get('ar'),
        en: r.get('en'),
        order: r.get('order'),
        status: r.get('status'),
        category: r.get('category'),
      },
      { tab: 'specialties', row: r.row }
    );

  // «الوظائف»: the occupations a recommendation suggests are the paths library; a narrower
  // occupation is named only in its parent's list.
  const jobs = new Map<string, { ar: string; en: string; row: number }>();
  const paths = new FlatTable('paths');
  for (const r of read('jobs')) {
    const code = r.get('code');
    if (code) {
      if (jobs.has(code)) report('warning', 'jobs', r.row, `رمز الوظيفة «${code}» مكرر؛ يُستخدم أول صف فقط.`);
      else jobs.set(code, { ar: r.get('ar'), en: r.get('en'), row: r.row });
    }
    if (r.get('type').startsWith('مهنة أدق')) continue;
    paths.add(
      {
        ar: r.get('ar'),
        en: r.get('en'),
        field: r.get('field'),
        specialties: r.get('specialties'),
        descAr: r.get('descAr'),
        descEn: r.get('descEn'),
        evidence: r.get('evidence'),
      },
      { tab: 'jobs', row: r.row }
    );
  }

  // «المهارات»: the library is every skill but the ESCO labels, which live in list points.
  const skillsByCode = new Map<string, { ar: string; en: string }>();
  const skills = new FlatTable('skills');
  for (const r of read('skills')) {
    const code = r.get('code');
    if (code) skillsByCode.set(code, { ar: r.get('ar'), en: r.get('en') });
    if (r.get('type').includes('(ESCO)')) continue;
    skills.add(
      {
        ar: r.get('ar'),
        en: r.get('en'),
        field: r.get('field'),
        specialties: r.get('specialties'),
        descAr: r.get('descAr'),
        descEn: r.get('descEn'),
        evidence: r.get('evidence'),
      },
      { tab: 'skills', row: r.row }
    );
  }

  const credentials = new Map<string, { ar: string; course: boolean }>();
  const certificates = new FlatTable('certificates');
  const descriptionEvidence = hasColumn(tables.credentials, LINKED_COLUMNS.credentials.descriptionEvidence);
  for (const r of read('credentials')) {
    const code = r.get('code');
    if (code) credentials.set(code, { ar: r.get('ar'), course: nameKey(r.get('category')) === nameKey('دورة') });
    certificates.add(
      {
        ar: r.get('ar'),
        en: r.get('en'),
        issuer: r.get('issuer'),
        field: r.get('field'),
        specialties: r.get('specialties'),
        descAr: r.get('descAr'),
        descEn: r.get('descEn'),
        // «المراجع» lists every reference of the record; «أدلة الوصف», when the sheet has it,
        // names those the description rests on.
        evidence: descriptionEvidence ? r.get('descriptionEvidence') : r.get('evidence'),
        years: r.get('years'),
        eligibilityAr: r.get('eligibilityAr'),
        eligibilityEn: r.get('eligibilityEn'),
        eligibilityEvidence: r.get('eligibilityEvidence'),
      },
      { tab: 'credentials', row: r.row }
    );
  }

  const evidence = new FlatTable('evidence');
  const references = new Map<string, { ar: string; en: string }>();
  for (const r of read('references')) {
    const id = evidenceKey(r.get('id'));
    if (id && !references.has(id)) references.set(id, { ar: r.get('ar'), en: r.get('en') });
    evidence.add(
      {
        id: r.get('id'),
        ar: r.get('ar'),
        en: r.get('en'),
        url: r.get('url'),
        quote: r.get('quote'),
        quoteEn: r.get('quoteEn'),
        accessed: r.get('accessed'),
      },
      { tab: 'references', row: r.row }
    );
  }

  const recommendations = new FlatTable('recommendations');
  for (const r of read('recommendations')) {
    const job = jobs.get(r.get('pathJob'));
    recommendations.add(
      {
        id: r.get('id'),
        status: r.get('status'),
        kind: r.get('kind'),
        engine: r.get('engine'),
        field: r.get('field'),
        specialty: r.get('specialty'),
        stage: r.get('stage'),
        qualification: r.get('qualification'),
        experience: r.get('experience'),
        goal: r.get('goal'),
        priority: r.get('priority'),
        path: job?.ar || r.get('path'),
        titleAr: r.get('titleAr'),
        titleEn: r.get('titleEn'),
        whyAr: r.get('whyAr'),
        whyEn: r.get('whyEn'),
        whyEvidence: r.get('whyEvidence'),
        nextAr: r.get('nextAr'),
        nextEn: r.get('nextEn'),
        nextEvidence: r.get('nextEvidence'),
        notes: r.get('notes'),
      },
      { tab: 'recommendations', row: r.row }
    );
  }

  // The points, each from a link, a step or a list of links, by recommendation.
  const candidates = new Map<string, Candidate[]>();
  let seq = 0;
  const propose = (recommendation: string, candidate: Omit<Candidate, 'seq'>) => {
    const key = recommendationKey(recommendation);
    const list = candidates.get(key) ?? [];
    list.push({ ...candidate, seq: seq++ });
    candidates.set(key, list);
  };
  const orderIn = (value: string, tab: LinkedTabKey, row: number, recommendation: string) => {
    if (!value) return undefined;
    const n = cellNumber(value);
    if (n === undefined) report('warning', tab, row, `الترتيب «${value}» ليس رقمًا؛ رُتبت النقطة حسب نوعها.`, recommendation);
    return n;
  };

  // A list point gathers the links of one recommendation, kind, occupation and goal.
  interface ListGroup {
    recommendation: string;
    kind: ListKind | 'narrower';
    items: { ar: string; en: string }[];
    references: string[];
    products: string[];
    /** The occupation the list is about: the link's job, or a narrower occupation's parent. */
    job: string;
    goal: string;
    source: LinkedSource;
    orders: (number | undefined)[];
  }
  const groups = new Map<string, ListGroup>();
  const group = (key: string, init: () => ListGroup) => {
    let g = groups.get(key);
    if (!g) groups.set(key, (g = init()));
    return g;
  };

  for (const r of read('skillLinks')) {
    const recommendation = r.get('recommendation');
    // A link without a recommendation says which specialties a skill serves; it makes no point.
    if (!recommendation) continue;
    const code = r.get('skill');
    const skill = skillsByCode.get(code);
    if (!skill) {
      report('error', 'skillLinks', r.row, `رمز المهارة «${code}» غير موجود في ورقة «${LINKED_TABS.skills.title}»، فلا تظهر.`, recommendation);
      continue;
    }
    const kind = LIST_KINDS[nameKey(r.get('relation'))];
    const source = { tab: 'skillLinks' as const, row: r.row };
    if (kind) {
      const goal = r.get('goal');
      const g = group(`${recommendationKey(recommendation)}|${kind}|${r.get('job')}|${nameKey(goal)}`, () => ({
        recommendation,
        kind,
        items: [],
        references: [],
        products: [],
        job: r.get('job'),
        goal,
        source,
        orders: [],
      }));
      g.items.push(skill);
      for (const id of referencesIn(r.get('evidence'))) if (!g.references.includes(id)) g.references.push(id);
      for (const id of splitValues(r.get('products'))) if (!g.products.includes(id)) g.products.push(id);
      g.orders.push(orderIn(r.get('order'), 'skillLinks', r.row, recommendation));
      continue;
    }
    propose(recommendation, {
      cells: {
        id: recommendation,
        kind: 'مهارة',
        skill: skill.ar,
        goal: r.get('goal'),
        evidence: r.get('evidence'),
        products: r.get('products'),
        productWhyAr: r.get('productWhyAr'),
        productWhyEn: r.get('productWhyEn'),
      },
      source,
      rank: RANK.skill,
      order: orderIn(r.get('order'), 'skillLinks', r.row, recommendation),
    });
  }

  const pathsByCode = new Map<string, { target: string; parent: string; narrower: boolean; goal: string }>();
  for (const r of read('paths'))
    pathsByCode.set(r.get('code'), {
      target: r.get('target'),
      parent: r.get('parent'),
      narrower: nameKey(r.get('type')) === NARROWER_PATH,
      goal: r.get('goal'),
    });
  for (const r of read('pathLinks')) {
    const path = pathsByCode.get(r.get('path'));
    // Other links tie a recommendation to the occupation it suggests: «المسار المقترح» says it.
    if (!path?.narrower) continue;
    const recommendation = r.get('recommendation');
    const target = jobs.get(path.target);
    if (!recommendation) continue;
    if (!target) {
      report('error', 'pathLinks', r.row, `وظيفة المسار «${r.get('path')}» غير موجودة في ورقة «${LINKED_TABS.jobs.title}»، فلا تظهر.`, recommendation);
      continue;
    }
    const g = group(`${recommendationKey(recommendation)}|narrower|${path.parent}|${nameKey(path.goal)}`, () => ({
      recommendation,
      kind: 'narrower',
      items: [],
      references: [],
      products: [],
      job: path.parent,
      goal: path.goal,
      source: { tab: 'pathLinks', row: r.row },
      orders: [],
    }));
    g.items.push(target);
    for (const id of referencesIn(r.get('evidence'))) if (!g.references.includes(id)) g.references.push(id);
    g.orders.push(orderIn(r.get('order'), 'pathLinks', r.row, recommendation));
  }

  for (const g of groups.values()) {
    const words = LIST_WORDS[g.kind];
    // The occupation as the cited ESCO reference names it; the job's own name otherwise.
    const named: Occupation[] = [];
    for (const id of g.references) {
      const o = occupationOf(references.get(evidenceKey(id)));
      if (o && !named.some((n) => n.ar === o.ar && n.en === o.en)) named.push(o);
    }
    let occupations: Occupation[];
    if (g.kind === 'field') occupations = named.slice(0, 2);
    else {
      const job = jobs.get(g.job);
      const own = named[0] ?? (job ? { ar: job.ar, en: job.en } : undefined);
      if (!own) {
        report('error', g.source.tab, g.source.row, 'لا يُعرف اسم المهنة لهذه القائمة: لا مرجع ESCO ولا وظيفة معروفة، فلا تظهر.', g.recommendation);
        continue;
      }
      occupations = [own];
    }
    const missing = g.items.filter((i) => !i.en).map((i) => i.ar);
    if (missing.length)
      report('warning', g.source.tab, g.source.row, `${missing.map((m) => `«${m}»`).join('، ')} بلا اسم إنجليزي؛ يظهر بالعربي في الصفحة الإنجليزية.`, g.recommendation);
    const numbered = g.orders.every((o) => o !== undefined);
    propose(g.recommendation, {
      cells: {
        id: g.recommendation,
        kind: g.kind === 'narrower' ? 'خطوة عملية' : 'مهارة',
        textAr: words.text(join(g.items.map((i) => itemAr(i.ar, i.en)))),
        textEn: words.textEn(g.items.map((i) => itemEn(i.ar, i.en)).join('; ')),
        whyAr: words.why(occupations),
        whyEn: words.whyEn(occupations),
        evidence: join(g.references),
        goal: g.goal,
        products: join(g.products),
      },
      source: g.source,
      rank: RANK[g.kind],
      order: numbered ? Math.min(...(g.orders as number[])) : undefined,
    });
  }

  for (const r of read('credentialLinks')) {
    const recommendation = r.get('recommendation');
    if (!recommendation) continue;
    const code = r.get('credential');
    const credential = credentials.get(code);
    if (!credential) {
      report('error', 'credentialLinks', r.row, `رمز الاعتماد «${code}» غير موجود في ورقة «${LINKED_TABS.credentials.title}»، فلا يظهر.`, recommendation);
      continue;
    }
    const whyAr = r.get('whyAr');
    const refs = referencesIn(r.get('evidence'));
    propose(recommendation, {
      cells: {
        id: recommendation,
        kind: credential.course ? 'دورة' : 'شهادة',
        certificate: credential.ar,
        need: r.get('need'),
        whyAr,
        whyEn: r.get('whyEn'),
        evidence: r.get('evidence'),
        products: r.get('products'),
        productWhyAr: r.get('productWhyAr'),
        productWhyEn: r.get('productWhyEn'),
        timing: r.get('timing'),
      },
      source: { tab: 'credentialLinks', row: r.row },
      rank: RANK.credential,
      order: orderIn(r.get('order'), 'credentialLinks', r.row, recommendation),
      said: whyAr ? said(whyAr, refs) : undefined,
    });
  }

  for (const r of read('steps')) {
    const recommendation = r.get('recommendation');
    const whyAr = r.get('whyAr');
    propose(recommendation, {
      cells: {
        id: recommendation,
        kind: 'خطوة عملية',
        textAr: r.get('textAr'),
        textEn: r.get('textEn'),
        whyAr,
        whyEn: r.get('whyEn'),
        need: r.get('need'),
        stage: r.get('stage'),
        qualification: r.get('qualification'),
        experience: r.get('experience'),
        goal: r.get('goal'),
        timing: r.get('timing'),
        evidence: r.get('evidence'),
        products: r.get('products'),
        productWhyAr: r.get('productWhyAr'),
        productWhyEn: r.get('productWhyEn'),
      },
      source: { tab: 'steps', row: r.row },
      rank: RANK.step,
      order: orderIn(r.get('order'), 'steps', r.row, recommendation),
      said: whyAr ? said(whyAr, referencesIn(r.get('evidence'))) : undefined,
    });
  }

  for (const r of read('advice'))
    propose(r.get('recommendation'), {
      cells: {
        id: r.get('recommendation'),
        kind: r.get('kind') || 'خطوة عملية',
        textAr: r.get('textAr'),
        textEn: r.get('textEn'),
        whyAr: r.get('whyAr'),
        whyEn: r.get('whyEn'),
        need: r.get('need'),
        goal: r.get('goal'),
        evidence: r.get('evidence'),
        products: r.get('products'),
        timing: r.get('timing'),
      },
      source: { tab: 'advice', row: r.row },
      rank: RANK.advice,
      order: orderIn(r.get('order'), 'advice', r.row, r.get('recommendation')),
    });

  // The link tabs a sheet wrote before «الترتيب» was added to them.
  const unnumberedTabs = (['skillLinks', 'credentialLinks', 'pathLinks'] as const).filter(
    (tab) => tables[tab] && !hasColumn(tables[tab], ORDER)
  );
  for (const tab of unnumberedTabs)
    report('warning', tab, 1, 'الورقة بلا عمود «الترتيب»، فأخذت الخطوات مكانها المرقّم، ورُتب الباقي حسب نوعه: المهارات المشتركة في المجال، فالمعارف والمهارات الأساسية، فالاعتمادات، فمهارات المكتبة، فالقوائم الاختيارية، فالمهن الأدق. أضف العمود ليظهر ترتيبك أنت.');

  const points = new FlatTable('points');
  for (const list of candidates.values()) {
    // A credential link that says what a step of the same recommendation says, with the same
    // references, is the same advice told twice: the step stays.
    const steps = new Set(list.filter((c) => c.source.tab === 'steps' && c.said).map((c) => c.said));
    const kept = list.filter((c) => {
      if (c.source.tab !== 'credentialLinks' || !c.said || !steps.has(c.said)) return true;
      report('warning', 'credentialLinks', c.source.row, `«${c.cells.certificate}» مكرر: خطوة في «${LINKED_TABS.steps.title}» لهذه التوصية تقول السبب نفسه بالمراجع نفسها، فظهرت الخطوة وحدها. احذف أحدهما.`, c.cells.id);
      return false;
    });
    inOrder(kept).forEach((c, i) => points.add({ ...c.cells, order: String(i + 1) }, c.source));
  }

  const flat = { settings, lists, fields, specialties, paths, skills, certificates, recommendations, points, evidence };
  const out: LinkedAdaptation = { tables: {}, sources: {}, problems };
  for (const [key, table] of Object.entries(flat) as [TabKey, FlatTable<TabKey>][]) {
    out.tables[key] = table.rows;
    out.sources[key] = table.sources;
  }
  return out;
}

/** The linked tab a flat tab's problems belong to when they name no row. */
const HOME: Record<TabKey, LinkedTabKey> = {
  settings: 'lists',
  lists: 'lists',
  fields: 'fields',
  specialties: 'specialties',
  paths: 'jobs',
  skills: 'skills',
  certificates: 'credentials',
  recommendations: 'recommendations',
  points: 'steps',
  evidence: 'references',
};

/**
 * The model's words for the flat tabs, as the linked sheet names them. A flat tab whose linked
 * tab has the same name gets the linked title too, so that a note points at the tab being read.
 */
const RENAMED: [RegExp, string][] = [
  [/ورقة «الإعدادات»/g, `ورقة «${LINKED_TABS.lists.title}»`],
  [/ورقة «القوائم»/g, `ورقة «${LINKED_TABS.lists.title}»`],
  [/ورقة «المسارات»/g, `ورقة «${LINKED_TABS.jobs.title}»`],
  [/ورقة «الشهادات»/g, `ورقة «${LINKED_TABS.credentials.title}»`],
  [/ورقة «الأدلة»/g, `ورقة «${LINKED_TABS.references.title}»`],
  [/ورقة «نقاط التوصيات»/g, `أوراق الربط و«${LINKED_TABS.steps.title}»`],
  [/ورقة «المجالات»/g, `ورقة «${LINKED_TABS.fields.title}»`],
  [/ورقة «التخصصات»/g, `ورقة «${LINKED_TABS.specialties.title}»`],
  [/ورقة «المهارات»/g, `ورقة «${LINKED_TABS.skills.title}»`],
  [/ورقة «التوصيات»/g, `ورقة «${LINKED_TABS.recommendations.title}»`],
  [/عمود «الأدلة»/g, 'عمود «المراجع (أرقام الأدلة)»'],
];

/** Each flat row's linked tab and row, by title, and the linked tab of each flat table. */
function linkedPlaces(sources: LinkedAdaptation['sources']): NonNullable<CareerNetwork['linked']> {
  const places: Partial<Record<TabKey, Map<number, SheetPlace>>> = {};
  for (const [tab, rows] of Object.entries(sources) as [TabKey, Map<number, LinkedSource>][])
    places[tab] = new Map([...rows].map(([row, s]) => [row, { tab: LINKED_TABS[s.tab].title, row: s.row }]));
  const homes = {} as Record<TabKey, string>;
  for (const tab of Object.keys(HOME) as TabKey[]) homes[tab] = LINKED_TABS[HOME[tab]].title;
  return { places, homes };
}

/** A problem the model found in a flat table, moved to the linked tab and row it came from. */
export function relocate(problem: Problem, network: Pick<CareerNetwork, 'linked'>): Problem {
  const tab = (Object.keys(NETWORK_TABS) as TabKey[]).find((k) => NETWORK_TABS[k].title === problem.tab);
  const message = RENAMED.reduce((m, [from, to]) => m.replace(from, to), problem.message);
  if (!tab) return { ...problem, message };
  const place = placeOf(network, tab, problem.row);
  return { ...problem, tab: place.tab, row: place.row, message };
}

/** The network from the linked tabs: the model's reading, with every problem at its linked row. */
export function buildLinkedNetwork(tables: Partial<Record<LinkedTabKey, string[][]>>): CareerNetwork {
  const adapted = adaptLinkedSheet(tables);
  const network = buildNetwork(adapted.tables);
  network.linked = linkedPlaces(adapted.sources);
  network.problems = [...adapted.problems, ...network.problems.map((p) => relocate(p, network))];
  return network;
}
