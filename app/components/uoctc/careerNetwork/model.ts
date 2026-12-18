import { normalizeArabic } from '../storeCatalog';
import { cellNumber, latinDigits, splitValues } from './csv';

/*
 * «شبكة الإرشاد المهني»: the data behind «ابحث حسب مسارك المهني» and «ابحث حسب تخصصك».
 *
 * The merchant keeps it in one Google Sheet, one tab per kind of record, every record in Arabic
 * and English. This file turns the tabs into typed records and lists what is wrong in them, so
 * the preview page can show it. Nothing here comes from Salla: the store only gives a linked
 * product's name, availability and address, by the product number written in the sheet.
 *
 * Every text a visitor reads rests on evidence: a row of «الأدلة» with the source's name, its
 * address and the words quoted from it. A text without evidence stays off the visitor's page;
 * the preview page shows it, marked, so the merchant can add its evidence.
 */

export type Engine = 'career' | 'specialty';
export type ListName = 'stage' | 'qualification' | 'experience' | 'goal';
export type Dimension = 'specialty' | 'field' | ListName;
export type PointKind = 'skill' | 'step' | 'course' | 'certificate';
export type Need = 'required' | 'optional';
export type RecommendationStatus = 'draft' | 'published' | 'stopped';
/**
 * «أساسية»: the advice a visitor's choices pick, one per result. «تكميلية»: a section added under
 * it whenever its own conditions match, for advice that serves many specialties (a stage, a goal).
 */
export type RecommendationKind = 'main' | 'addon';
/** «الآن» or «لاحقًا»: whether a course or certificate helps now or is an option for later. */
export type Timing = 'now' | 'later';

/** The years of work experience an option of «الخبرة» stands for. `max` is Infinity when open. */
export interface YearsRange {
  min: number;
  max: number;
}

/**
 * «سنوات الخبرة المطلوبة» of a certificate: the minimum years with each qualification, by the
 * qualification's key; '*' stands for any qualification. A qualification left out does not qualify.
 */
export type RequiredYears = Map<string, number>;

/** One text in both languages. `en` is empty when the sheet has no English for it. */
export interface Bi {
  ar: string;
  en: string;
}

/** A source the texts rest on: a row of «الأدلة». */
export interface Evidence {
  /** «رقم الدليل», as the texts cite it: «PMI-PMP-35H». */
  id: string;
  source: Bi;
  /** The page or file, https only. */
  url: string;
  /** The source's own words, verbatim. */
  quote: string;
  quoteLang: 'ar' | 'en';
  /** «Quoted text»: the same fact in the source's own English words, when it has them. */
  quoteEn: string;
  /** «تاريخ الاطلاع», as written. */
  accessed: string;
  row: number;
}

/** An option of a visitor's question (stage, qualification, experience, goal). */
export interface Choice {
  name: Bi;
  key: string;
  order: number;
  hidden: boolean;
  /** For a stage: the experience question is not asked (a student, a recent graduate). */
  noExperience: boolean;
  /**
   * For a stage: the visitor has not graduated yet («قبل التخرج»: a student), so a certificate
   * that asks for a qualification is for later, whatever qualification they are studying for.
   */
  beforeGraduation: boolean;
  /** For an option of «الخبرة»: the years it stands for, from «من سنة» and «إلى سنة». */
  years?: YearsRange;
  /** For a goal: the kinds of points brought to the top of the result («تقديم النقاط»). */
  promotes: PointKind[];
  row: number;
}

export interface NetworkSpecialty {
  name: Bi;
  key: string;
  order: number;
  hidden: boolean;
  /** «رقم تصنيف سلة»: the store category of this specialty's programs, when the merchant links one. */
  categoryId?: number;
  row: number;
}

export interface NetworkField extends NetworkSpecialty {
  specialties: NetworkSpecialty[];
}

/** A path, skill or certificate of the libraries, named once and reused by recommendations. */
export interface LibraryItem {
  name: Bi;
  key: string;
  description: Bi;
  field: string;
  /** «التخصصات»: the specialties the item serves; empty means its whole field. */
  specialties: string[];
  issuer: string;
  /** What the description rests on. */
  evidence: Evidence[];
  /** For a certificate: the years of experience it asks for, by qualification. */
  requiredYears?: RequiredYears;
  /** For a certificate: «شرط التقدم», what it asks of an applicant, in the source's terms. */
  eligibility: Bi;
  /** What «شرط التقدم» rests on; without it visitors see neither the condition nor a timing. */
  eligibilityEvidence: Evidence[];
  row: number;
}

/** The visitor's choices a recommendation applies to. An empty list means any value. */
export type Conditions = Record<Dimension, string[]>;

export interface RecommendationPoint {
  row: number;
  order: number;
  kind: PointKind;
  /** The visitor's stage, qualification, experience and goal the point is for; empty means any. */
  conditions: Record<ListName, string[]>;
  /** Set by the merchant; otherwise worked out from the certificate's «سنوات الخبرة المطلوبة». */
  timing?: Timing;
  /** «شرط» or «خيار»: whether this certificate or step is required, or an option that helps. */
  need?: Need;
  skill?: LibraryItem;
  certificate?: LibraryItem;
  text: Bi;
  why: Bi;
  /** Store products that serve this point; none means advice without a product. */
  productIds: number[];
  productWhy: Bi;
  /**
   * What the point's text and reason rest on: its own evidence, and its library item's when the
   * reason comes from the library.
   */
  evidence: Evidence[];
  /** A text or reason written for the point needs its own evidence; visitors see sourced points only. */
  sourced: boolean;
  notes: string;
}

export interface Recommendation {
  id: string;
  row: number;
  status: RecommendationStatus;
  kind: RecommendationKind;
  engines: Engine[];
  conditions: Conditions;
  /** The higher number wins between two recommendations that fit equally well. */
  priority: number;
  /** Visitors see the path's line when the path has evidence in «المسارات». */
  path?: { name: Bi; description: Bi; evidence: Evidence[] };
  title: Bi;
  why: Bi;
  whyEvidence: Evidence[];
  next: Bi;
  /** Visitors see the next step when it has evidence. */
  nextEvidence: Evidence[];
  /** «لماذا تناسبه» is written and has evidence: only then can visitors see the recommendation. */
  sourced: boolean;
  notes: string;
  points: RecommendationPoint[];
}

export interface NetworkSettings {
  /** The consultation product of the button at the end of every result. */
  consultationProduct?: number;
  consultationText: Bi;
  consultationButton: Bi;
  /** Shown when the field's general advice stands in for a specialty without its own. */
  noteField: Bi;
  /** Shown when the general advice stands in for the visitor's choice. */
  noteGeneral: Bi;
  /** Shown when no recommendation fits at all. */
  noResult: Bi;
  /**
   * «hide_uncovered»: a specialty without advice of its own, and a field without its field advice,
   * are not offered to visitors, so no choice leads to advice wider than what was chosen.
   */
  hideUncovered: boolean;
  /** «max_addons»: how many «تكميلية» sections a result shows at most. */
  maxAddons: number;
}

export type ProblemLevel = 'error' | 'warning';

/** Something in the sheet the merchant should fix, for the preview page. */
export interface Problem {
  level: ProblemLevel;
  tab: string;
  row?: number;
  recommendation?: string;
  message: string;
}

/** A place in the sheet the merchant edits: a tab, by its title, and a row when one is known. */
export interface SheetPlace {
  tab: string;
  row?: number;
}

export interface CareerNetwork {
  settings: NetworkSettings;
  /** Every option, hidden ones included, in the merchant's order. */
  lists: Record<ListName, Choice[]>;
  /** Every field and its specialties, hidden ones included, in the merchant's order. */
  fields: NetworkField[];
  paths: LibraryItem[];
  skills: LibraryItem[];
  certificates: LibraryItem[];
  /** In the sheet's order, each with its points in their order. */
  recommendations: Recommendation[];
  /** Every complete row of «الأدلة», in the sheet's order. */
  evidence: Evidence[];
  problems: Problem[];
  /**
   * Set when the sheet has the linked tabs: the tab and row behind each row of the tables read
   * here, and the tab that stands for each table when no row is known. See {@link placeOf}.
   */
  linked?: {
    places: Partial<Record<TabKey, Map<number, SheetPlace>>>;
    homes: Record<TabKey, string>;
  };
}

export type TabKey =
  | 'settings'
  | 'lists'
  | 'fields'
  | 'specialties'
  | 'paths'
  | 'skills'
  | 'certificates'
  | 'recommendations'
  | 'points'
  | 'evidence';

/** The tabs the site reads, by their fixed id in the sheet (`gid`) and their name. */
export const NETWORK_TABS: Record<TabKey, { gid: number; title: string }> = {
  settings: { gid: 101, title: 'الإعدادات' },
  lists: { gid: 102, title: 'القوائم' },
  fields: { gid: 103, title: 'المجالات' },
  specialties: { gid: 104, title: 'التخصصات' },
  paths: { gid: 105, title: 'المسارات' },
  skills: { gid: 106, title: 'المهارات' },
  certificates: { gid: 107, title: 'الشهادات' },
  recommendations: { gid: 108, title: 'التوصيات' },
  points: { gid: 109, title: 'نقاط التوصيات' },
  evidence: { gid: 111, title: 'الأدلة' },
};

/**
 * Where a row of one of the tables above stands in the sheet the merchant edits: the same tab and
 * row, or, for the linked tabs, the row it was read from. A point gathered from several linked rows
 * stands at the first of them; without a row, the place is the tab alone.
 */
export function placeOf(network: Pick<CareerNetwork, 'linked'>, tab: TabKey, row?: number): SheetPlace {
  if (!network.linked) return { tab: NETWORK_TABS[tab].title, row };
  const place = row === undefined ? undefined : network.linked.places[tab]?.get(row);
  return place ?? { tab: network.linked.homes[tab] };
}

/** Column titles of each tab, as the header row spells them. */
export const COLUMNS = {
  settings: { key: 'المفتاح', ar: 'عربي', en: 'English' },
  lists: {
    list: 'القائمة',
    ar: 'عربي',
    en: 'English',
    order: 'الترتيب',
    status: 'الحالة',
    noExperience: 'بلا سؤال الخبرة',
    beforeGraduation: 'قبل التخرج',
    yearsFrom: 'من سنة',
    yearsTo: 'إلى سنة',
    promotes: 'تقديم النقاط',
  },
  fields: { ar: 'المجال', en: 'English', order: 'الترتيب', status: 'الحالة', category: 'رقم تصنيف سلة' },
  specialties: {
    field: 'المجال',
    ar: 'التخصص',
    en: 'English',
    order: 'الترتيب',
    status: 'الحالة',
    category: 'رقم تصنيف سلة',
  },
  paths: {
    ar: 'المسار',
    en: 'English',
    field: 'المجال',
    specialties: 'التخصصات',
    descAr: 'الوصف',
    descEn: 'Description',
    evidence: 'الأدلة',
  },
  skills: {
    ar: 'المهارة',
    en: 'English',
    field: 'المجال',
    specialties: 'التخصصات',
    descAr: 'الوصف',
    descEn: 'Description',
    evidence: 'الأدلة',
  },
  certificates: {
    ar: 'الشهادة',
    en: 'English',
    issuer: 'الجهة المانحة',
    field: 'المجال',
    specialties: 'التخصصات',
    descAr: 'الوصف',
    descEn: 'Description',
    evidence: 'الأدلة',
    years: 'سنوات الخبرة المطلوبة',
    eligibilityAr: 'شرط التقدم',
    eligibilityEn: 'Eligibility',
    eligibilityEvidence: 'أدلة شرط التقدم',
  },
  recommendations: {
    id: 'رقم التوصية',
    status: 'الحالة',
    kind: 'نوع التوصية',
    engine: 'المحرك',
    field: 'المجال',
    specialty: 'التخصص',
    stage: 'المرحلة',
    qualification: 'المؤهل',
    experience: 'الخبرة',
    goal: 'الهدف',
    priority: 'الأولوية',
    path: 'المسار المقترح',
    titleAr: 'العنوان',
    titleEn: 'Title',
    whyAr: 'لماذا تناسبه',
    whyEn: 'Why it fits',
    whyEvidence: 'أدلة لماذا تناسبه',
    nextAr: 'الخطوة التالية',
    nextEn: 'Next step',
    nextEvidence: 'أدلة الخطوة التالية',
    notes: 'ملاحظات داخلية',
  },
  points: {
    id: 'رقم التوصية',
    order: 'الترتيب',
    kind: 'النوع',
    skill: 'مهارة من المكتبة',
    certificate: 'شهادة من المكتبة',
    need: 'شرط أو خيار',
    timing: 'التوقيت',
    stage: 'المرحلة',
    qualification: 'المؤهل',
    experience: 'الخبرة',
    goal: 'الهدف',
    textAr: 'النص',
    textEn: 'Text',
    whyAr: 'لماذا',
    whyEn: 'Why',
    evidence: 'الأدلة',
    products: 'أرقام المنتجات',
    productWhyAr: 'سبب ترشيح المنتج',
    productWhyEn: 'Why this program',
    notes: 'ملاحظات داخلية',
  },
  evidence: {
    id: 'رقم الدليل',
    ar: 'المصدر',
    en: 'Source',
    url: 'الرابط',
    quote: 'النص المقتبس',
    quoteEn: 'Quoted text',
    accessed: 'تاريخ الاطلاع',
  },
} as const;

/**
 * Columns added after the first sheets went out. A sheet without them still works: a missing one
 * reads as empty instead of being reported.
 */
const OPTIONAL_COLUMNS: string[] = [
  'قبل التخرج',
  'من سنة',
  'إلى سنة',
  'تقديم النقاط',
  'التخصصات',
  'سنوات الخبرة المطلوبة',
  'شرط التقدم',
  'Eligibility',
  'أدلة شرط التقدم',
  'نوع التوصية',
  'التوقيت',
  'المرحلة',
  'المؤهل',
  'الخبرة',
  'الهدف',
  'Quoted text',
];

/** The words visitors see when the sheet leaves a setting empty. */
export const DEFAULT_SETTINGS: NetworkSettings = {
  consultationText: {
    ar: 'إذا رغبت في مناقشة خياراتك المهنية ووضع خطة تطوير تناسب خبرتك وأهدافك، يمكنك الاطلاع على تفاصيل الاستشارة المهنية والتطويرية.',
    en: "If you'd like to discuss your career options and build a development plan that fits your experience and goals, see the details of the career and development consultation.",
  },
  consultationButton: { ar: 'تفاصيل الاستشارة', en: 'Consultation details' },
  noteField: {
    ar: 'لا تتوفر لدينا توصية خاصة بتخصص «{التخصص}» حتى الآن، وهذه توصيتنا العامة لمجال «{المجال}».',
    en: "We don't have advice for {specialty} yet, so here is our general advice for {field}.",
  },
  noteGeneral: {
    ar: 'لا تتوفر لدينا توصية خاصة بـ«{الاختيار}» حتى الآن، وهذه إرشادات عامة تناسب اختياراتك.',
    en: "We don't have advice for {choice} yet, so here is general guidance that suits your choices.",
  },
  noResult: {
    ar: 'لا تتوفر توصية جاهزة لهذه الاختيارات حاليًا.',
    en: "There's no ready recommendation for these choices yet.",
  },
  hideUncovered: true,
  maxAddons: 3,
};

const SETTING_KEYS: Record<
  string,
  Exclude<keyof NetworkSettings, 'consultationProduct' | 'hideUncovered' | 'maxAddons'>
> = {
  consultation_text: 'consultationText',
  consultation_button: 'consultationButton',
  note_field: 'noteField',
  note_general: 'noteGeneral',
  no_result: 'noResult',
};

const LIST_NAMES: Record<string, ListName> = {
  [normalizeArabic('المرحلة')]: 'stage',
  [normalizeArabic('المؤهل')]: 'qualification',
  [normalizeArabic('الخبرة')]: 'experience',
  [normalizeArabic('الهدف')]: 'goal',
};

/** The list names as the sheet spells them. */
export const LIST_LABELS: Record<ListName, string> = {
  stage: 'المرحلة',
  qualification: 'المؤهل',
  experience: 'الخبرة',
  goal: 'الهدف',
};

const KINDS: Record<string, PointKind> = {
  [normalizeArabic('مهارة')]: 'skill',
  [normalizeArabic('خطوة عملية')]: 'step',
  [normalizeArabic('خطوة')]: 'step',
  [normalizeArabic('دورة')]: 'course',
  [normalizeArabic('شهادة')]: 'certificate',
};

const STATUSES: Record<string, RecommendationStatus> = {
  [normalizeArabic('مسودة')]: 'draft',
  [normalizeArabic('منشور')]: 'published',
  [normalizeArabic('منشورة')]: 'published',
  [normalizeArabic('موقوف')]: 'stopped',
  [normalizeArabic('موقوفة')]: 'stopped',
};

const ENGINES: Record<string, Engine[]> = {
  [normalizeArabic('المسار المهني')]: ['career'],
  [normalizeArabic('التخصص')]: ['specialty'],
  [normalizeArabic('الاثنين')]: ['career', 'specialty'],
};

const RECOMMENDATION_KINDS: Record<string, RecommendationKind> = {
  [normalizeArabic('أساسية')]: 'main',
  [normalizeArabic('أساسي')]: 'main',
  [normalizeArabic('تكميلية')]: 'addon',
  [normalizeArabic('تكميلي')]: 'addon',
};

const TIMINGS: Record<string, Timing> = {
  [normalizeArabic('الآن')]: 'now',
  [normalizeArabic('لاحقا')]: 'later',
  [normalizeArabic('لاحقًا')]: 'later',
};

/** The dimensions a point can be limited to. */
export const LIST_NAMES_ORDER: ListName[] = ['stage', 'qualification', 'experience', 'goal'];

/** Names compared the way a person reads them: hamza forms, taa marbuta, diacritics, case. */
export function nameKey(value: string): string {
  return normalizeArabic(value).toLowerCase();
}

/** A recommendation number compared without case, spaces or Arabic digits: «r ٠٠١» is «R001». */
export function recommendationKey(value: string): string {
  return latinDigits(value).replace(/\s+/g, '').toUpperCase();
}

/** An evidence number, compared the same way: «pmi-pmp-35h» is «PMI-PMP-35H». */
export const evidenceKey = recommendationKey;

/** A sign that closes a Latin name, as in «Security+», «A+» or «C#». */
const CLOSING_SIGNS = /([A-Za-z])([+#]+)(?![A-Za-z0-9])/g;

/**
 * The text of the page's language; English falls back to the Arabic when it is missing.
 * On an Arabic page a sign that closes a Latin name takes the line's direction and shows on the
 * name's other side («+Security»), so a left-to-right mark follows it to keep it in place.
 */
export function pick(text: Bi, locale: 'ar' | 'en'): string {
  if (locale === 'en') return text.en || text.ar;
  return (text.ar || text.en).replace(CLOSING_SIGNS, '$1$2\u200E');
}

interface Row<K extends string> {
  row: number;
  get: (column: K) => string;
}

function readTab<K extends string>(
  tab: TabKey,
  rows: string[][] | undefined,
  columns: Record<K, string>,
  problems: Problem[]
): Row<K>[] {
  const title = NETWORK_TABS[tab].title;
  if (!rows) {
    // Only the merchant's preview builds without a tab: the visitor's read fails instead.
    problems.push({
      level: 'error',
      tab: title,
      message: `لم تُقرأ ورقة «${title}»، ولن يرى الزائر أي توصية حتى تُقرأ.`,
    });
    return [];
  }
  const header = (rows[0] ?? []).map((h) => nameKey(h));
  const index = {} as Record<K, number>;
  for (const [column, label] of Object.entries(columns) as [K, string][]) {
    index[column] = header.indexOf(nameKey(label));
    if (index[column] < 0 && !OPTIONAL_COLUMNS.includes(label))
      problems.push({
        level: 'error',
        tab: title,
        row: 1,
        message: `العمود «${label}» غير موجود في صف العناوين.`,
      });
  }
  const out: Row<K>[] = [];
  rows.slice(1).forEach((cells, i) => {
    if (!cells.some((c) => c.trim())) return;
    out.push({
      row: i + 2,
      get: (column) => (index[column] >= 0 ? (cells[index[column]] ?? '').trim() : ''),
    });
  });
  return out;
}

function orderOf(value: string, row: number, problems: Problem[], tab: string): number {
  if (!value) return Number.MAX_SAFE_INTEGER;
  const n = cellNumber(value);
  if (n === undefined) {
    problems.push({ level: 'warning', tab, row, message: `الترتيب «${value}» ليس رقمًا.` });
    return Number.MAX_SAFE_INTEGER;
  }
  return n;
}

function isHidden(value: string, row: number, problems: Problem[], tab: string): boolean {
  const key = nameKey(value);
  if (!key || key === nameKey('ظاهر')) return false;
  if (key === nameKey('مخفي')) return true;
  problems.push({
    level: 'warning',
    tab,
    row,
    message: `الحالة «${value}» غير معروفة؛ اختر «ظاهر» أو «مخفي». عوملت كـ«ظاهر».`,
  });
  return false;
}

function categoryOf(value: string, row: number, problems: Problem[], tab: string) {
  if (!value) return undefined;
  const n = cellNumber(value);
  if (n === undefined || !Number.isInteger(n) || n <= 0) {
    problems.push({ level: 'error', tab, row, message: `رقم تصنيف سلة «${value}» غير صحيح.` });
    return undefined;
  }
  return n;
}

const byOrder = <T extends { order: number; row: number }>(a: T, b: T) =>
  a.order - b.order || a.row - b.row;

function isHttps(value: string): boolean {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

/** The complete rows of «الأدلة». A row without its address, quote or source is left out. */
function readEvidence(rows: string[][] | undefined, problems: Problem[]): Evidence[] {
  const title = NETWORK_TABS.evidence.title;
  const out: Evidence[] = [];
  const seen = new Set<string>();
  for (const r of readTab('evidence', rows, COLUMNS.evidence, problems)) {
    const id = evidenceKey(r.get('id'));
    if (!id) {
      problems.push({ level: 'warning', tab: title, row: r.row, message: 'صف بلا «رقم الدليل»؛ تجاهله الموقع.' });
      continue;
    }
    if (seen.has(id)) {
      problems.push({ level: 'error', tab: title, row: r.row, message: `رقم الدليل ${id} مكرر؛ يُستخدم أول صف فقط.` });
      continue;
    }
    seen.add(id);
    const url = r.get('url');
    const quote = r.get('quote');
    const ar = r.get('ar');
    const en = r.get('en');
    const missing: string[] = [];
    if (!isHttps(url)) missing.push('رابط صحيح يبدأ بـ https://');
    if (!quote) missing.push('«النص المقتبس»');
    if (!ar && !en) missing.push('اسم المصدر');
    if (missing.length) {
      problems.push({ level: 'error', tab: title, row: r.row, message: `الدليل ${id} ينقصه ${missing.join(' و')}، فلا يُحتسب دليلًا.` });
      continue;
    }
    if (!ar || !en)
      problems.push({ level: 'warning', tab: title, row: r.row, message: `الدليل ${id} ينقصه اسم المصدر ${ar ? 'بالإنجليزي' : 'بالعربي'}؛ يظهر الاسم الآخر مكانه.` });
    out.push({
      id,
      source: { ar, en },
      url,
      quote,
      quoteLang: /[\u0600-\u06FF]/.test(quote) ? 'ar' : 'en',
      quoteEn: r.get('quoteEn'),
      accessed: r.get('accessed'),
      row: r.row,
    });
  }
  return out;
}

type EvidenceIndex = Map<string, Evidence>;

/** The evidence a cell cites, by number, each once; numbers «الأدلة» lacks are reported. */
function citedEvidence(cell: string, index: EvidenceIndex, report: (message: string) => void): Evidence[] {
  const out: Evidence[] = [];
  for (const token of splitValues(cell)) {
    const found = index.get(evidenceKey(token));
    if (!found) report(`رقم الدليل «${token}» غير موجود في ورقة «الأدلة» أو بياناته ناقصة.`);
    else if (!out.includes(found)) out.push(found);
  }
  return out;
}

/** A cell of «سنوات الخبرة المطلوبة»: «3», or «البكالوريوس: 3، الدبلوم: 5». */
function readRequiredYears(
  cell: string,
  qualifications: Choice[],
  report: (message: string) => void
): RequiredYears | undefined {
  const text = latinDigits(cell).trim();
  if (!text) return undefined;
  const out: RequiredYears = new Map();
  if (/^\d+(\.\d+)?$/.test(text)) {
    out.set('*', Number(text));
    return out;
  }
  for (const part of text.split(/[،,؛;\n\r]+/)) {
    const pair = part.trim();
    if (!pair) continue;
    const match = pair.match(/^(.+?)\s*[:=：]\s*(\d+(?:\.\d+)?)$/);
    if (!match) {
      report(`«${pair}» في «سنوات الخبرة المطلوبة» ليس بالصيغة «المؤهل: عدد السنوات».`);
      continue;
    }
    const name = match[1].trim();
    const any = ['*', nameKey('أي مؤهل')].includes(nameKey(name));
    const option = qualifications.find((q) => q.key === nameKey(name));
    if (!any && !option) {
      report(`المؤهل «${name}» في «سنوات الخبرة المطلوبة» ليس من خيارات «المؤهل» في ورقة «القوائم».`);
      continue;
    }
    out.set(any ? '*' : option!.key, Number(match[2]));
  }
  return out.size ? out : undefined;
}

/** The specialties a cell names, each checked against the sheet; the names as written. */
function readSpecialtyList(
  cell: string,
  field: string,
  fields: NetworkField[],
  report: (message: string) => void
): string[] {
  const names = splitValues(cell);
  const pool = field ? fields.filter((f) => f.key === nameKey(field)) : fields;
  for (const name of names)
    if (!pool.some((f) => f.specialties.some((s) => s.key === nameKey(name))))
      report(
        field
          ? `التخصص «${name}» ليس من تخصصات «${field}» في ورقة «التخصصات».`
          : `التخصص «${name}» غير موجود في ورقة «التخصصات».`
      );
  return names;
}

function readLibrary(
  tab: 'paths' | 'skills' | 'certificates',
  rows: string[][] | undefined,
  fields: NetworkField[],
  qualifications: Choice[],
  index: EvidenceIndex,
  problems: Problem[]
): LibraryItem[] {
  const fieldKeys = new Set(fields.map((f) => f.key));
  const title = NETWORK_TABS[tab].title;
  const columns = COLUMNS[tab] as Record<string, string>;
  const items: LibraryItem[] = [];
  const seen = new Set<string>();
  for (const r of readTab(tab, rows, columns, problems)) {
    const ar = r.get('ar');
    if (!ar) {
      problems.push({ level: 'warning', tab: title, row: r.row, message: 'صف بلا اسم بالعربي؛ تجاهله الموقع.' });
      continue;
    }
    const key = nameKey(ar);
    if (seen.has(key)) {
      problems.push({ level: 'warning', tab: title, row: r.row, message: `«${ar}» مكرر؛ يُستخدم أول صف فقط.` });
      continue;
    }
    seen.add(key);
    const field = r.get('field');
    if (field && !fieldKeys.has(nameKey(field)))
      problems.push({ level: 'warning', tab: title, row: r.row, message: `المجال «${field}» غير موجود في ورقة «المجالات».` });
    const en = r.get('en');
    if (!en)
      problems.push({ level: 'warning', tab: title, row: r.row, message: `«${ar}» ينقصه الاسم بالإنجليزي.` });
    const description = { ar: r.get('descAr'), en: r.get('descEn') };
    const report = (message: string) => problems.push({ level: 'error', tab: title, row: r.row, message });
    const evidence = citedEvidence(r.get('evidence'), index, report);
    if (description.ar && !evidence.length)
      problems.push({ level: 'warning', tab: title, row: r.row, message: `وصف «${ar}» بلا دليل في عمود «الأدلة»، فلا يراه الزائر حيث يظهر.` });
    const specialties = readSpecialtyList(r.get('specialties'), field, fields, (message) =>
      problems.push({ level: 'warning', tab: title, row: r.row, message })
    );
    const requiredYears = readRequiredYears(r.get('years'), qualifications, (message) =>
      problems.push({ level: 'warning', tab: title, row: r.row, message })
    );
    const eligibility = { ar: r.get('eligibilityAr'), en: r.get('eligibilityEn') };
    const eligibilityEvidence = citedEvidence(r.get('eligibilityEvidence'), index, report);
    if ((eligibility.ar || requiredYears) && !eligibilityEvidence.length)
      problems.push({ level: 'error', tab: title, row: r.row, message: `«شرط التقدم» لـ«${ar}» بلا دليل في «أدلة شرط التقدم»، فلا يرى الزائر الشرط ولا توقيت الشهادة.` });
    if (requiredYears && !eligibility.ar)
      problems.push({ level: 'warning', tab: title, row: r.row, message: `«${ar}» له «سنوات الخبرة المطلوبة» بلا «شرط التقدم» مكتوبًا؛ يرى الزائر التوقيت دون نص الشرط.` });
    if (eligibility.ar && !eligibility.en)
      problems.push({ level: 'warning', tab: title, row: r.row, message: `«شرط التقدم» لـ«${ar}» ينقصه الإنجليزي.` });
    items.push({
      name: { ar, en },
      key,
      description,
      field,
      specialties,
      issuer: r.get('issuer'),
      evidence,
      requiredYears,
      eligibility,
      eligibilityEvidence,
      row: r.row,
    });
  }
  return items;
}

function missingEnglish(problems: Problem[], tab: string, row: number, id: string, what: string) {
  problems.push({ level: 'warning', tab, row, recommendation: id, message: `${what} ينقصه الإنجليزي؛ تظهر العربية في الصفحة الإنجليزية.` });
}

/** The tabs of the sheet as typed records, with every problem found in them. */
export function buildNetwork(tables: Partial<Record<TabKey, string[][]>>): CareerNetwork {
  const problems: Problem[] = [];

  // الإعدادات
  const settings: NetworkSettings = { ...DEFAULT_SETTINGS };
  const settingsTitle = NETWORK_TABS.settings.title;
  for (const r of readTab('settings', tables.settings, COLUMNS.settings, problems)) {
    const key = r.get('key').toLowerCase();
    if (key === 'consultation_product') {
      const value = latinDigits(r.get('ar') || r.get('en')).trim();
      if (!value) {
        problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: 'رقم منتج الاستشارة فارغ، فلا يظهر زر الاستشارة.' });
      } else if (/^\d+$/.test(value)) {
        settings.consultationProduct = Number(value);
      } else {
        problems.push({ level: 'error', tab: settingsTitle, row: r.row, message: `رقم منتج الاستشارة «${value}» غير صحيح، فلا يظهر زر الاستشارة.` });
      }
      continue;
    }
    if (key === 'hide_uncovered') {
      const value = nameKey(r.get('ar') || r.get('en'));
      if (value === nameKey('لا') || value === 'no') settings.hideUncovered = false;
      else if (value === nameKey('نعم') || value === 'yes' || !value) settings.hideUncovered = true;
      else problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: `«hide_uncovered» يقبل «نعم» أو «لا»؛ عومل كـ«نعم».` });
      continue;
    }
    if (key === 'max_addons') {
      const value = cellNumber(r.get('ar') || r.get('en'));
      if (value === undefined || value < 0 || !Number.isInteger(value))
        problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: `«max_addons» ليس عددًا صحيحًا؛ يظهر ${DEFAULT_SETTINGS.maxAddons} على الأكثر.` });
      else settings.maxAddons = value;
      continue;
    }
    const target = SETTING_KEYS[key];
    if (!target) {
      if (key) problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: `المفتاح «${r.get('key')}» غير معروف.` });
      continue;
    }
    const ar = r.get('ar');
    const en = r.get('en');
    if (!ar)
      problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: `«${key}» فارغ بالعربي؛ يظهر النص الافتراضي.` });
    if (ar && !en)
      problems.push({ level: 'warning', tab: settingsTitle, row: r.row, message: `«${key}» ينقصه الإنجليزي؛ يظهر النص الافتراضي في الصفحة الإنجليزية.` });
    settings[target] = {
      ar: ar || DEFAULT_SETTINGS[target].ar,
      en: ar && en ? en : DEFAULT_SETTINGS[target].en,
    };
  }

  // القوائم
  const lists: Record<ListName, Choice[]> = { stage: [], qualification: [], experience: [], goal: [] };
  const listsTitle = NETWORK_TABS.lists.title;
  for (const r of readTab('lists', tables.lists, COLUMNS.lists, problems)) {
    const listName = LIST_NAMES[normalizeArabic(r.get('list'))];
    const ar = r.get('ar');
    if (!listName) {
      problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `القائمة «${r.get('list')}» غير معروفة؛ اختر المرحلة أو المؤهل أو الخبرة أو الهدف.` });
      continue;
    }
    if (!ar) {
      problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: 'خيار بلا نص بالعربي؛ تجاهله الموقع.' });
      continue;
    }
    const key = nameKey(ar);
    if (lists[listName].some((c) => c.key === key)) {
      problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«${ar}» مكرر في القائمة نفسها.` });
      continue;
    }
    const en = r.get('en');
    if (!en) problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«${ar}» ينقصه الإنجليزي.` });
    let years: YearsRange | undefined;
    const from = r.get('yearsFrom');
    const to = r.get('yearsTo');
    if (from || to) {
      const min = from ? cellNumber(from) : 0;
      const max = to ? cellNumber(to) : Infinity;
      if (listName !== 'experience')
        problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«من سنة» و«إلى سنة» لخيارات «الخبرة» فقط؛ تجاهلهما الموقع لـ«${ar}».` });
      else if (min === undefined || max === undefined || min > max)
        problems.push({ level: 'error', tab: listsTitle, row: r.row, message: `سنوات «${ar}» غير صحيحة («من سنة» ${from || '—'}، «إلى سنة» ${to || '—'}).` });
      else years = { min, max };
    }
    const promotes: PointKind[] = [];
    for (const token of splitValues(r.get('promotes'))) {
      const kind = KINDS[normalizeArabic(token)];
      if (!kind)
        problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«${token}» في «تقديم النقاط» ليس نوع نقطة؛ اختر مهارة أو خطوة عملية أو دورة أو شهادة.` });
      else if (!promotes.includes(kind)) promotes.push(kind);
    }
    if (promotes.length && listName !== 'goal')
      problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«تقديم النقاط» لخيارات «الهدف» فقط؛ تجاهله الموقع لـ«${ar}».` });
    const beforeGraduation = nameKey(r.get('beforeGraduation')) === nameKey('نعم');
    if (beforeGraduation && listName !== 'stage')
      problems.push({ level: 'warning', tab: listsTitle, row: r.row, message: `«قبل التخرج» لخيارات «المرحلة» فقط؛ تجاهله الموقع لـ«${ar}».` });
    lists[listName].push({
      name: { ar, en },
      key,
      order: orderOf(r.get('order'), r.row, problems, listsTitle),
      hidden: isHidden(r.get('status'), r.row, problems, listsTitle),
      noExperience: nameKey(r.get('noExperience')) === nameKey('نعم'),
      beforeGraduation: listName === 'stage' && beforeGraduation,
      years: listName === 'experience' ? years : undefined,
      promotes: listName === 'goal' ? promotes : [],
      row: r.row,
    });
  }
  for (const name of Object.keys(lists) as ListName[]) {
    lists[name].sort(byOrder);
    if (!lists[name].some((c) => !c.hidden))
      problems.push({ level: 'error', tab: listsTitle, message: `قائمة «${LIST_LABELS[name]}» ليس فيها خيار ظاهر.` });
  }
  const yearless = lists.experience.filter((c) => !c.hidden && !c.years).map((c) => `«${c.name.ar}»`);
  if (yearless.length)
    problems.push({ level: 'warning', tab: listsTitle, message: `خيارات الخبرة ${yearless.join(' و')} بلا «من سنة» و«إلى سنة»، فلا يُحسب لصاحبها هل الشهادة تناسبه الآن أم لاحقًا.` });

  // المجالات والتخصصات
  const fields: NetworkField[] = [];
  const fieldsTitle = NETWORK_TABS.fields.title;
  for (const r of readTab('fields', tables.fields, COLUMNS.fields, problems)) {
    const ar = r.get('ar');
    if (!ar) continue;
    const key = nameKey(ar);
    if (fields.some((f) => f.key === key)) {
      problems.push({ level: 'warning', tab: fieldsTitle, row: r.row, message: `المجال «${ar}» مكرر.` });
      continue;
    }
    const en = r.get('en');
    if (!en) problems.push({ level: 'warning', tab: fieldsTitle, row: r.row, message: `المجال «${ar}» ينقصه الاسم بالإنجليزي.` });
    fields.push({
      name: { ar, en },
      key,
      order: orderOf(r.get('order'), r.row, problems, fieldsTitle),
      hidden: isHidden(r.get('status'), r.row, problems, fieldsTitle),
      categoryId: categoryOf(r.get('category'), r.row, problems, fieldsTitle),
      row: r.row,
      specialties: [],
    });
  }
  const specialtiesTitle = NETWORK_TABS.specialties.title;
  for (const r of readTab('specialties', tables.specialties, COLUMNS.specialties, problems)) {
    const ar = r.get('ar');
    if (!ar) continue;
    const field = fields.find((f) => f.key === nameKey(r.get('field')));
    if (!field) {
      problems.push({ level: 'warning', tab: specialtiesTitle, row: r.row, message: `مجال التخصص «${ar}» («${r.get('field')}») غير موجود في ورقة «المجالات»، فلا يظهر.` });
      continue;
    }
    const key = nameKey(ar);
    if (field.specialties.some((s) => s.key === key)) {
      problems.push({ level: 'warning', tab: specialtiesTitle, row: r.row, message: `التخصص «${ar}» مكرر في مجاله.` });
      continue;
    }
    const en = r.get('en');
    if (!en) problems.push({ level: 'warning', tab: specialtiesTitle, row: r.row, message: `التخصص «${ar}» ينقصه الاسم بالإنجليزي.` });
    field.specialties.push({
      name: { ar, en },
      key,
      order: orderOf(r.get('order'), r.row, problems, specialtiesTitle),
      hidden: isHidden(r.get('status'), r.row, problems, specialtiesTitle),
      categoryId: categoryOf(r.get('category'), r.row, problems, specialtiesTitle),
      row: r.row,
    });
  }
  fields.sort(byOrder);
  for (const f of fields) f.specialties.sort(byOrder);

  // الأدلة والمكتبات
  const evidence = readEvidence(tables.evidence, problems);
  const index: EvidenceIndex = new Map(evidence.map((e) => [e.id, e]));
  const paths = readLibrary('paths', tables.paths, fields, lists.qualification, index, problems);
  const skills = readLibrary('skills', tables.skills, fields, lists.qualification, index, problems);
  const certificates = readLibrary('certificates', tables.certificates, fields, lists.qualification, index, problems);
  const find = (items: LibraryItem[], name: string) => items.find((i) => i.key === nameKey(name));

  // التوصيات
  const recommendations: Recommendation[] = [];
  const recsTitle = NETWORK_TABS.recommendations.title;
  const optionsOf: Record<ListName, Map<string, Choice>> = {
    stage: new Map(lists.stage.map((c) => [c.key, c])),
    qualification: new Map(lists.qualification.map((c) => [c.key, c])),
    experience: new Map(lists.experience.map((c) => [c.key, c])),
    goal: new Map(lists.goal.map((c) => [c.key, c])),
  };
  for (const r of readTab('recommendations', tables.recommendations, COLUMNS.recommendations, problems)) {
    const id = recommendationKey(r.get('id'));
    if (!id) {
      problems.push({ level: 'warning', tab: recsTitle, row: r.row, message: 'صف بلا «رقم التوصية»؛ تجاهله الموقع.' });
      continue;
    }
    if (recommendations.some((x) => x.id === id)) {
      problems.push({ level: 'error', tab: recsTitle, row: r.row, recommendation: id, message: `رقم التوصية ${id} مكرر؛ يُستخدم أول صف فقط.` });
      continue;
    }
    const statusText = r.get('status');
    let status: RecommendationStatus = 'draft';
    if (statusText) {
      const found = STATUSES[normalizeArabic(statusText)];
      if (found) status = found;
      else problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `الحالة «${statusText}» غير معروفة؛ عوملت كـ«مسودة».` });
    }
    const kindText = r.get('kind');
    let kind: RecommendationKind = 'main';
    if (kindText) {
      const found = RECOMMENDATION_KINDS[normalizeArabic(kindText)];
      if (found) kind = found;
      else problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `نوع التوصية «${kindText}» غير معروف؛ اختر «أساسية» أو «تكميلية». عوملت كـ«أساسية».` });
    }
    const engineText = r.get('engine');
    let engines: Engine[] = ['career', 'specialty'];
    if (engineText) {
      const found = ENGINES[normalizeArabic(engineText)];
      if (found) engines = found;
      else problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `المحرك «${engineText}» غير معروف؛ عوملت كـ«الاثنين».` });
    }
    const conditions: Conditions = {
      field: splitValues(r.get('field')),
      specialty: splitValues(r.get('specialty')),
      stage: splitValues(r.get('stage')),
      qualification: splitValues(r.get('qualification')),
      experience: splitValues(r.get('experience')),
      goal: splitValues(r.get('goal')),
    };
    for (const value of conditions.field) {
      const field = fields.find((f) => f.key === nameKey(value));
      if (!field)
        problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `المجال «${value}» غير موجود في ورقة «المجالات»، فلن تطابقه أي اختيارات.` });
      else if (field.hidden)
        problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `المجال «${value}» مخفي، فلن يختاره الزائر.` });
    }
    const conditionFields = conditions.field.length
      ? fields.filter((f) => conditions.field.some((v) => nameKey(v) === f.key))
      : fields;
    for (const value of conditions.specialty) {
      const owner = conditionFields.find((f) => f.specialties.some((s) => s.key === nameKey(value)));
      if (!owner)
        problems.push({
          level: 'warning',
          tab: recsTitle,
          row: r.row,
          recommendation: id,
          message: conditions.field.length
            ? `التخصص «${value}» ليس من تخصصات المجال المختار، فلن تطابقه أي اختيارات.`
            : `التخصص «${value}» غير موجود في ورقة «التخصصات»، فلن تطابقه أي اختيارات.`,
        });
      else if (owner.specialties.find((s) => s.key === nameKey(value))?.hidden)
        problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `التخصص «${value}» مخفي، فلن يختاره الزائر.` });
    }
    for (const list of Object.keys(optionsOf) as ListName[]) {
      for (const value of conditions[list]) {
        const option = optionsOf[list].get(nameKey(value));
        if (!option)
          problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `«${value}» ليست من خيارات «${LIST_LABELS[list]}» في ورقة «القوائم»، فلن تطابقها أي اختيارات.` });
        else if (option.hidden)
          problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `«${value}» مخفية في ورقة «القوائم»، فلن يختارها الزائر.` });
      }
    }
    if (engines.length === 1 && engines[0] === 'specialty') {
      const asked = LIST_NAMES_ORDER.filter((d) => conditions[d].length);
      if (asked.length)
        problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `محرك التخصص لا يسأل عن ${asked.map((d) => LIST_LABELS[d]).join(' ولا ')}، فلن تظهر فيه هذه التوصية.` });
    }
    if (kind === 'addon' && !Object.values(conditions).some((v) => v.length))
      problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: 'توصية تكميلية بلا شروط، فتظهر تحت كل نتيجة.' });
    const priorityText = r.get('priority');
    const priority = priorityText ? cellNumber(priorityText) : 0;
    if (priority === undefined)
      problems.push({ level: 'warning', tab: recsTitle, row: r.row, recommendation: id, message: `الأولوية «${priorityText}» ليست رقمًا؛ عوملت كصفر.` });
    const pathText = r.get('path');
    let path: Recommendation['path'];
    if (pathText) {
      const item = find(paths, pathText);
      if (item) {
        path = { name: item.name, description: item.description, evidence: item.evidence };
        if (!item.evidence.length)
          problems.push({ level: 'error', tab: recsTitle, row: r.row, recommendation: id, message: `المسار «${pathText}» بلا دليل في ورقة «المسارات»، فلا يظهر سطره للزائر.` });
      } else {
        path = { name: { ar: pathText, en: '' }, description: { ar: '', en: '' }, evidence: [] };
        problems.push({ level: 'error', tab: recsTitle, row: r.row, recommendation: id, message: `المسار «${pathText}» غير موجود في ورقة «المسارات»، فلا يظهر سطره للزائر.` });
      }
    }
    const title = { ar: r.get('titleAr'), en: r.get('titleEn') };
    const why = { ar: r.get('whyAr'), en: r.get('whyEn') };
    const next = { ar: r.get('nextAr'), en: r.get('nextEn') };
    const report = (message: string) =>
      problems.push({ level: 'error', tab: recsTitle, row: r.row, recommendation: id, message });
    const whyEvidence = citedEvidence(r.get('whyEvidence'), index, report);
    const nextEvidence = citedEvidence(r.get('nextEvidence'), index, report);
    if (!title.ar)
      problems.push({ level: 'error', tab: recsTitle, row: r.row, recommendation: id, message: 'التوصية بلا «العنوان».' });
    if (!why.ar)
      report('التوصية بلا «لماذا تناسبه»، فلا يراها الزائر.');
    else if (!whyEvidence.length)
      report('«لماذا تناسبه» بلا دليل في «أدلة لماذا تناسبه»، فلا يرى الزائر هذه التوصية.');
    if (next.ar && !nextEvidence.length)
      report('«الخطوة التالية» بلا دليل في «أدلة الخطوة التالية»، فلا يراها الزائر.');
    for (const [text, label] of [
      [title, '«العنوان»'],
      [why, '«لماذا تناسبه»'],
      [next, '«الخطوة التالية»'],
    ] as const)
      if (text.ar && !text.en) missingEnglish(problems, recsTitle, r.row, id, label);
    recommendations.push({
      id,
      row: r.row,
      status,
      kind,
      engines,
      conditions,
      priority: priority ?? 0,
      path,
      title,
      why,
      whyEvidence,
      next,
      nextEvidence,
      sourced: !!why.ar && whyEvidence.length > 0,
      notes: r.get('notes'),
      points: [],
    });
  }

  // نقاط التوصيات
  const pointsTitle = NETWORK_TABS.points.title;
  for (const r of readTab('points', tables.points, COLUMNS.points, problems)) {
    const id = recommendationKey(r.get('id'));
    const rec = recommendations.find((x) => x.id === id);
    if (!rec) {
      problems.push({
        level: 'warning',
        tab: pointsTitle,
        row: r.row,
        recommendation: id || undefined,
        message: id ? `رقم التوصية ${id} غير موجود في ورقة «التوصيات»، فلا تظهر هذه النقطة.` : 'نقطة بلا «رقم التوصية».',
      });
      continue;
    }
    const kindText = r.get('kind');
    let kind: PointKind = 'step';
    if (KINDS[normalizeArabic(kindText)]) kind = KINDS[normalizeArabic(kindText)];
    else
      problems.push({ level: 'warning', tab: pointsTitle, row: r.row, recommendation: id, message: kindText ? `النوع «${kindText}» غير معروف؛ عوملت كـ«خطوة عملية».` : 'النقطة بلا «النوع»؛ عوملت كـ«خطوة عملية».' });
    const skillText = r.get('skill');
    const certificateText = r.get('certificate');
    const skill = skillText ? find(skills, skillText) : undefined;
    const certificate = certificateText ? find(certificates, certificateText) : undefined;
    if (skillText && !skill)
      problems.push({ level: 'warning', tab: pointsTitle, row: r.row, recommendation: id, message: `المهارة «${skillText}» غير موجودة في ورقة «المهارات».` });
    if (certificateText && !certificate)
      problems.push({ level: 'warning', tab: pointsTitle, row: r.row, recommendation: id, message: `الشهادة «${certificateText}» غير موجودة في ورقة «الشهادات».` });
    const library = certificate ?? skill;
    const needText = r.get('need');
    let need: Need | undefined;
    if (needText) {
      const key = nameKey(needText);
      if (key === nameKey('شرط')) need = 'required';
      else if (key === nameKey('خيار')) need = 'optional';
      else problems.push({ level: 'warning', tab: pointsTitle, row: r.row, recommendation: id, message: `«${needText}» في «شرط أو خيار» غير معروف؛ اختر «شرط» أو «خيار».` });
    }
    const textAr = r.get('textAr');
    const whyAr = r.get('whyAr');
    const text = {
      ar: textAr || library?.name.ar || '',
      en: r.get('textEn') || (textAr ? '' : (library?.name.en ?? '')),
    };
    const why = {
      ar: whyAr || library?.description.ar || '',
      en: r.get('whyEn') || (whyAr ? '' : (library?.description.en ?? '')),
    };
    if (!text.ar) {
      problems.push({ level: 'error', tab: pointsTitle, row: r.row, recommendation: id, message: 'نقطة بلا «النص» ولا اختيار من المكتبة، فلا تظهر.' });
      continue;
    }
    if (!text.en) missingEnglish(problems, pointsTitle, r.row, id, `نص النقطة «${text.ar}»`);
    if (why.ar && !why.en) missingEnglish(problems, pointsTitle, r.row, id, `سبب النقطة «${text.ar}»`);
    // A text or reason written here is the merchant's own: it needs evidence of its own. One taken
    // from the library rests on the library item's evidence.
    const own = citedEvidence(r.get('evidence'), index, (message) =>
      problems.push({ level: 'error', tab: pointsTitle, row: r.row, recommendation: id, message })
    );
    const whyFromLibrary = !whyAr && !!library?.description.ar;
    const evidence = [...own];
    if (whyFromLibrary && library)
      for (const e of library.evidence) if (!evidence.includes(e)) evidence.push(e);
    const sourced = textAr || whyAr ? own.length > 0 : evidence.length > 0;
    if (!sourced)
      problems.push({ level: 'error', tab: pointsTitle, row: r.row, recommendation: id, message: `النقطة «${text.ar}» بلا دليل في عمود «الأدلة»، فلا يراها الزائر.` });
    const productIds: number[] = [];
    for (const token of splitValues(r.get('products'))) {
      const digits = latinDigits(token).replace(/\s+/g, '');
      if (/^\d+$/.test(digits)) {
        if (!productIds.includes(Number(digits))) productIds.push(Number(digits));
      } else {
        problems.push({ level: 'error', tab: pointsTitle, row: r.row, recommendation: id, message: `رقم المنتج «${token}» غير صحيح.` });
      }
    }
    const productWhy = { ar: r.get('productWhyAr'), en: r.get('productWhyEn') };
    if (productIds.length && productWhy.ar && !productWhy.en)
      missingEnglish(problems, pointsTitle, r.row, id, '«سبب ترشيح المنتج»');
    const warn = (message: string) =>
      problems.push({ level: 'warning', tab: pointsTitle, row: r.row, recommendation: id, message });
    const pointConditions = {} as Record<ListName, string[]>;
    for (const list of LIST_NAMES_ORDER) {
      pointConditions[list] = splitValues(r.get(list));
      for (const value of pointConditions[list]) {
        const option = optionsOf[list].get(nameKey(value));
        if (!option) warn(`«${value}» ليست من خيارات «${LIST_LABELS[list]}» في ورقة «القوائم»، فلا تظهر النقطة «${text.ar}» لأحد.`);
        else if (option.hidden) warn(`«${value}» مخفية في ورقة «القوائم»، فلن يختارها الزائر.`);
      }
    }
    const limited = LIST_NAMES_ORDER.filter((d) => pointConditions[d].length);
    if (limited.length && rec.engines.length === 1 && rec.engines[0] === 'specialty')
      warn(`محرك التخصص لا يسأل عن ${limited.map((d) => LIST_LABELS[d]).join(' ولا ')}، فلا تظهر فيه النقطة «${text.ar}».`);
    const timingText = r.get('timing');
    let timing: Timing | undefined;
    if (timingText) {
      timing = TIMINGS[normalizeArabic(timingText)];
      if (!timing) warn(`«${timingText}» في «التوقيت» غير معروف؛ اختر «الآن» أو «لاحقًا»، أو اتركه ليُحسب من شرط الشهادة.`);
    }
    // A library item serves its field, or only the specialties it names: say so when the
    // recommendation it is linked to is for another field or specialty.
    if (library) {
      const recFields = rec.conditions.field.map(nameKey);
      const recSpecialties = rec.conditions.specialty.map(nameKey);
      const itemSpecialties = library.specialties.map(nameKey);
      if (library.field && recFields.length && !recFields.includes(nameKey(library.field)))
        warn(`«${library.name.ar}» في المكتبة لمجال «${library.field}»، والتوصية لمجال آخر؛ راجع الربط أو عمود «المجال».`);
      else if (itemSpecialties.length && recSpecialties.length && !recSpecialties.some((v) => itemSpecialties.includes(v)))
        warn(`«${library.name.ar}» لا تذكر تخصص التوصية في عمود «التخصصات»؛ راجع الربط أو أضف التخصص.`);
    }
    rec.points.push({
      row: r.row,
      order: orderOf(r.get('order'), r.row, problems, pointsTitle),
      kind,
      conditions: pointConditions,
      timing,
      need,
      skill,
      certificate,
      text,
      why,
      productIds,
      productWhy,
      evidence,
      sourced,
      notes: r.get('notes'),
    });
  }
  for (const rec of recommendations) {
    rec.points.sort(byOrder);
    if (!rec.points.length)
      problems.push({ level: 'warning', tab: recsTitle, row: rec.row, recommendation: rec.id, message: 'التوصية بلا نقاط في ورقة «نقاط التوصيات»؛ يظهر عنوانها وسببها وخطوتها التالية فقط.' });
  }
  // Library items no recommendation uses reach no visitor: list them once per tab.
  const usedKeys = new Set<string>();
  for (const rec of recommendations) {
    if (rec.path) usedKeys.add(`paths:${nameKey(rec.path.name.ar)}`);
    for (const p of rec.points) {
      if (p.skill) usedKeys.add(`skills:${p.skill.key}`);
      if (p.certificate) usedKeys.add(`certificates:${p.certificate.key}`);
    }
  }
  for (const [tab, items] of [
    ['paths', paths],
    ['skills', skills],
    ['certificates', certificates],
  ] as const) {
    const unused = items.filter((i) => !usedKeys.has(`${tab}:${i.key}`)).map((i) => `«${i.name.ar}»`);
    if (unused.length)
      problems.push({
        level: 'warning',
        tab: NETWORK_TABS[tab].title,
        message: `${unused.length} لا تربطها أي توصية، فلا يراها زائر: ${unused.slice(0, 8).join('، ')}${unused.length > 8 ? ` و${unused.length - 8} غيرها` : ''}.`,
      });
  }

  problems.sort((a, b) => (a.level === b.level ? 0 : a.level === 'error' ? -1 : 1));
  return { settings, lists, fields, paths, skills, certificates, recommendations, evidence, problems };
}

/** The options a visitor can pick, in the merchant's order. */
export function visibleChoices(network: CareerNetwork, list: ListName): Choice[] {
  return network.lists[list].filter((c) => !c.hidden);
}

/** The fields a visitor can pick, each with its specialties a visitor can pick. */
export function visibleFields(network: CareerNetwork): NetworkField[] {
  return network.fields
    .filter((f) => !f.hidden)
    .map((f) => ({ ...f, specialties: f.specialties.filter((s) => !s.hidden) }));
}

/** A field by its Arabic name, read the way a person reads it. */
export function findField(network: CareerNetwork, name: string | undefined) {
  if (!name) return undefined;
  const key = nameKey(name);
  return network.fields.find((f) => f.key === key);
}

/** A specialty by its Arabic name: in the given field, or in any field. */
export function findSpecialty(network: CareerNetwork, name: string | undefined, field?: string) {
  if (!name) return undefined;
  const key = nameKey(name);
  const owner = findField(network, field);
  const pool = owner ? [owner] : network.fields;
  for (const f of pool) {
    const found = f.specialties.find((s) => s.key === key);
    if (found) return found;
  }
  return undefined;
}

/** The parts of a recommendation a visitor would read that have no evidence. */
export function unsourcedParts(rec: Recommendation): number {
  let n = rec.sourced ? 0 : 1;
  if (rec.next.ar && !rec.nextEvidence.length) n++;
  if (rec.path && !rec.path.evidence.length) n++;
  return n + rec.points.filter((p) => !p.sourced).length;
}

/** Every piece of evidence a recommendation cites, once each, in reading order. */
export function recommendationEvidence(rec: Recommendation): Evidence[] {
  const all = [
    ...rec.whyEvidence,
    ...(rec.path?.evidence ?? []),
    ...rec.points.flatMap((p) => p.evidence),
    ...rec.nextEvidence,
  ];
  return all.filter((e, i) => all.indexOf(e) === i);
}

/** Every product number a recommendation links, once each, in its points' order. */
export function recommendationProducts(rec: Recommendation | undefined): number[] {
  if (!rec) return [];
  return [...new Set(rec.points.flatMap((p) => p.productIds))];
}
