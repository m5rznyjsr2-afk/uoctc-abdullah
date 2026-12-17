import { element as el } from './dom';
import { choicePrograms, showableProduct } from './store';
import { loadSelected, type Product } from '../storeCatalog';
import { settings } from '../shared';
import { DEFAULT_SHEET_ID, sheetIdFrom, fetchCareerNetwork } from './sheet';
import { fill as fillCopy, forwardArrow, useCopy, useUoLocale, type UoLocale } from '../i18n';
import {
  answerNames,
  fillPlaceholders,
  levelNote,
  matchRecommendation,
  resultSections,
  timingOf,
  type Answers,
  type MatchResult,
  type ResultSection,
  type TimingVerdict,
} from './match';
import {
  findField,
  findSpecialty,
  pick,
  type Bi,
  type CareerNetwork,
  type Engine,
  type Evidence,
  type Need,
  type PointKind,
  type Recommendation,
  type RecommendationPoint,
} from './model';

interface ResultCopy {
  kinds: Record<PointKind, string>;
  need: Record<Need, string>;
  /** Whether a course or certificate helps the visitor now, later, or depends on its condition. */
  timing: Record<TimingVerdict, string>;
  /** Before a certificate's condition of entry, in its source's terms. */
  eligibility: string;
  path: string;
  next: string;
  /** Over the field's advice that follows a specialty's own; with {{field}}. */
  fieldSection: string;
  /** Over a section added for the visitor's stage, goal or other choices. */
  addonSection: string;
  program: string;
  details: string;
  /** Over the store's programs of the visitor's specialty, or of its field; with {{name}}. */
  storePrograms: string;
  /** A field's name where a sentence needs it, with {{field}}: «مجال الهندسة». */
  fieldName: string;
  /** With {{name}}. */
  browse: string;
  loading: string;
  failed: string;
  sources: string;
  /**
   * The summary over a source's own words: `one` or `many`, put in `otherLanguage` (with
   * {{quote}}) when they are in the other language. See quoteSummary.
   */
  quote: { one: string; many: string; otherLanguage: string };
  /** With {{dates}}: the dates joined by listSeparator. */
  accessed: string;
  /** Between the items of a list inside a sentence: «، » in Arabic, ", " in English. */
  listSeparator: string;
  /** The preview page's mark on a part that cites no evidence. */
  unsourced: string;
  /** A citation, with {{numbers}}: the source numbers joined by listSeparator. */
  cite: string;
}

/** The summary over a source's quotes: one or several, and whether they are in the other language. */
function quoteSummary(c: ResultCopy, otherLanguage: boolean, count: number): string {
  const quote = count > 1 ? c.quote.many : c.quote.one;
  return otherLanguage ? fillCopy(c.quote.otherLanguage, { quote }) : quote;
}

/** A certificate's condition of entry under the point that names it. */
interface Eligibility {
  text: string;
  cite: number[];
  sourced: boolean;
}


/** A page a result cites, with the quotes from it that the result rests on, in the order cited. */
interface Source {
  page: string;
  quotes: Evidence[];
}

/** Quotes from one page are one source: its link without the part after «#». */
const pageOf = (evidence: Evidence) => evidence.url.split('#')[0];

/** A quote as the page's language shows it: the source's English words on an English page, when the sheet has them. */
function quoteFor(evidence: Evidence, locale: UoLocale): { text: string; lang: 'ar' | 'en' } {
  if (locale === 'en' && evidence.quoteEn) return { text: evidence.quoteEn, lang: 'en' };
  return { text: evidence.quote, lang: evidence.quoteLang };
}

/** One section of a result, ready to show, with the numbers of its sources. */
interface SectionView {
  section: ResultSection;
  title: string;
  why: string;
  whyCite: number[];
  path?: { name: string; description: string; cite: number[]; sourced: boolean };
  points: { point: RecommendationPoint; cite: number[]; timing?: TimingVerdict; eligibility?: Eligibility }[];
  next: string;
  nextCite: number[];
  nextSourced: boolean;
}

interface NetworkResultProps {
  network: CareerNetwork;
  result: MatchResult;
  answers: Answers;
  /** The language of the result, which the preview page shows side by side. */
  locale: UoLocale;
  /**
   * The preview page: a part that cites no evidence is shown, marked, where a visitor would not
   * see it, and the quotes are open.
   */
  preview?: boolean;
}

export const networkSheetId = () => sheetIdFrom(settings.career_network_sheet) ?? DEFAULT_SHEET_ID;
let complete: { pending: Promise<CareerNetwork>; time: number } | undefined;

/** Partial results are never cached for visitor use. Retry a failed read once. */
export function loadCareerNetwork(partial = false): Promise<CareerNetwork> {
  if (!partial && complete && Date.now() - complete.time < 300_000) return complete.pending;
  const read = () => fetchCareerNetwork(networkSheetId(), { partial });
  const pending = read().catch(read);
  if (!partial) {
    complete = { pending, time: Date.now() };
    pending.catch(() => { if (pending === complete?.pending) complete = undefined; });
  }
  return pending;
}

/**
 * One result of a finder: the recommendation's advice point by point, then, under a specialty's
 * own advice, the field's, then the sections added for the visitor's other choices; a program
 * under the point it serves when the merchant linked one; where to start; the sources every
 * part rests on; a few of the store's programs filed under the specialty's Salla category (or
 * its field's, when the specialty's lists none) with a link to that category; and the
 * consultation at the end of every result.
 *
 * A point that names a certificate shows its condition of entry, and, when the visitor's
 * qualification and experience tell it, whether it helps them now or is an option for later.
 *
 * A visitor sees only what cites evidence from «الأدلة»: each part ends with the numbers of its
 * sources, and the sources follow the advice, each with its link and the words quoted from it.
 * A source is a page: its quotes share one number and it is listed once. The numbers run in
 * reading order, a source cited again keeps its first number, and each citation lists its
 * numbers from lowest to highest.
 */
export function NetworkResult({ network, result, answers, locale, preview = false }: NetworkResultProps) {
  const c = useCopy<ResultCopy>('uoctc.network.result', locale);
  const arrow = forwardArrow(locale);
  const consultationId = network.settings.consultationProduct;
  const sections = resultSections(network, result, answers, preview).filter(s => preview || s.rec.sourced);
  const ids = [...new Set(sections.flatMap(s => s.points.flatMap(p => p.productIds)))];
  if (consultationId) ids.push(consultationId);
  const names = answerNames(network, answers, locale);
  const fill = (text: Bi) => fillPlaceholders(pick(text, locale), names);
  const note = levelNote(network, result, answers, locale);
  const field = findField(network, answers.field);
  const specialty = findSpecialty(network, answers.specialty, answers.field);

  // What is shown, in reading order, numbering the sources as they first appear.
  const sources: Source[] = [];
  const cite = (evidence: Evidence[]) => {
    const numbers: number[] = [];
    for (const e of evidence) {
      const page = pageOf(e);
      let index = sources.findIndex((s) => s.page === page);
      if (index < 0) index = sources.push({ page, quotes: [] }) - 1;
      const { quotes } = sources[index];
      if (!quotes.some((q) => q.id === e.id)) quotes.push(e);
      if (!numbers.includes(index + 1)) numbers.push(index + 1);
    }
    return numbers.sort((a, b) => a - b);
  };
  const nextOf = (rec: Recommendation) =>
    rec.next.ar && (preview || rec.nextEvidence.length) ? rec : undefined;
  const view = (section: ResultSection, withNext: boolean): SectionView => {
    const { rec } = section;
    const why = fill(rec.why);
    const whyCite = why ? cite(rec.whyEvidence) : [];
    const path =
      rec.path && (preview || rec.path.evidence.length)
        ? {
            name: pick(rec.path.name, locale),
            description: pick(rec.path.description, locale),
            cite: cite(rec.path.evidence),
            sourced: rec.path.evidence.length > 0,
          }
        : undefined;
    const points = section.points.map((point) => {
      const pointCite = cite(point.evidence);
      const certificate = point.certificate;
      const text = certificate && (preview || certificate.eligibilityEvidence.length) ? fill(certificate.eligibility) : '';
      const eligibility = text
        ? {
            text,
            cite: cite(certificate!.eligibilityEvidence),
            sourced: certificate!.eligibilityEvidence.length > 0,
          }
        : undefined;
      return { point, cite: pointCite, timing: timingOf(network, point, answers), eligibility };
    });
    const own = withNext ? nextOf(rec) : undefined;
    return {
      section,
      title: fill(rec.title),
      why,
      whyCite,
      path,
      points,
      next: own ? fill(own.next) : '',
      nextCite: own ? cite(own.nextEvidence) : [],
      nextSourced: !!own?.nextEvidence.length,
    };
  };
  // The advice and its field's come first; where to start follows them (the advice's own, or
  // else its field's); each added section keeps its own.
  const lead = sections.filter((s) => s.role !== 'addon').map((s) => view(s, false));
  const start = [result.rec, result.field].find(
    (rec): rec is Recommendation => !!rec && (preview || rec.sourced) && !!nextOf(rec)
  );
  const next = start ? fill(start.next) : '';
  const nextCite = start ? cite(start.nextEvidence) : [];
  const added = sections.filter((s) => s.role === 'addon').map((s) => view(s, true));

  const citation = (numbers: number[]) => numbers.length > 0 &&
    el('sup', 'uo-network-cite', fillCopy(c.cite, { numbers: numbers.join(c.listSeparator) }));
  const unsourced = () => el('span', 'uo-network-unsourced', c.unsourced);
  const programLink = (p: Product) => el('a', {href: p.url, class: 'btn'}, c.details + ' ' + arrow);
  const programRows: [HTMLElement, RecommendationPoint][] = [];
  const pointView = ({ point, timing, cite, eligibility }: SectionView['points'][number]) => {
    const why = fill(point.why);
    const item = el('li', {class: 'uo-network-point', 'data-kind': point.kind},
      el('div', 'uo-network-tags',
        el('span', 'uo-network-kind', c.kinds[point.kind]),
        point.need && el('span', 'uo-network-need uo-network-need--'+point.need, c.need[point.need]),
        timing && el('span', 'uo-network-timing uo-network-timing--'+timing, c.timing[timing]),
        !point.sourced && unsourced()),
      el('h4', null, fill(point.text), !why && citation(cite)),
      why && el('p', null, why, citation(cite)),
      eligibility && el('p', 'uo-network-eligibility',
        el('strong', null, c.eligibility+': '), eligibility.text,
        citation(eligibility.cite), !eligibility.sourced && unsourced()));
    if (point.productIds.length) programRows.push([item, point]);
    return item;
  };
  const renderSection = (v: SectionView) => {
    const { role } = v.section;
    return el('section', 'uo-network-section uo-network-section--'+role,
      role === 'field' && el('p', 'uo-network-section-label', fillCopy(c.fieldSection, { field: names.field })),
      role === 'addon' && el('p', 'uo-network-section-label', c.addonSection),
      el('h3', role === 'main' ? 'uo-network-title' : 'uo-network-subtitle', v.title),
      v.why && el('p', 'uo-network-why', v.why, citation(v.whyCite), !v.section.rec.sourced && unsourced()),
      v.path && el('p', 'uo-network-path',
        el('strong', null, c.path+': '), v.path.name,
        v.path.description && el('span', null, ' — '+v.path.description), citation(v.path.cite),
        !v.path.sourced && unsourced()),
      v.points.length > 0 && el('ol', 'uo-network-points', v.points.map(pointView)),
      v.next && el('div', 'uo-network-next uo-network-next--section',
        el('strong', null, c.next), el('p', null, v.next, citation(v.nextCite), !v.nextSourced && unsourced())));
  };
  const sourceView = ({quotes}: Source, i: number) => {
    const [first] = quotes;
    const dates = [...new Set(quotes.map(q => q.accessed).filter(Boolean))];
    const shown = quotes.map(q => quoteFor(q, locale));
    return el('li', null,
      el('span', 'uo-network-source-number', fillCopy(c.cite, {numbers:i + 1})),
      el('div', null,
        el('a', {href:first.url, target:'_blank', rel:'noopener'}, pick(first.source, locale)),
        dates.length > 0 && el('span', 'uo-network-accessed', fillCopy(c.accessed, {dates: dates.join(c.listSeparator)})),
        el('details', {open:preview},
          el('summary', null, quoteSummary(c, shown.some(q => q.lang !== locale), shown.length)),
          shown.map(q => el('blockquote', {lang:q.lang, dir:q.lang === 'en' ? 'ltr' : 'rtl'}, q.text)))));
  };
  const node = el('div', {class:'uo-network-result', lang:locale, dir:locale === 'en' ? 'ltr' : 'rtl'},
    note && el('p', 'uo-network-note', note),
    lead.map(renderSection),
    next && start && el('div', 'uo-network-next',
      el('strong', null, c.next), el('p', null, next, citation(nextCite), !start.nextEvidence.length && unsourced())),
    added.map(renderSection),
    sources.length > 0 && el('div', 'uo-network-sources', el('h4', null, c.sources), el('ol', null, sources.map(sourceView))));

  // Show advice immediately. Missing store responses must never suppress the recommendation
  // or fabricate a link. An older request updates only its own (possibly detached) result.
  const end = document.createComment('consultation');
  node.append(end);
  if (ids.length) void loadSelected(ids).then(products => {
    for (const [item, point] of programRows) {
      const reason = fill(point.productWhy);
      for (const id of point.productIds) {
        const product = products.get(id);
        if (!showableProduct(product)) continue;
        item.append(el('div', 'uo-network-program',
          el('div', null, el('span', 'uo-network-program-label', c.program), el('strong', null, product.name),
            reason && el('p', null, reason)),
          programLink(product)));
      }
    }
    const consultation = consultationId ? products.get(consultationId) : undefined;
    if (showableProduct(consultation)) node.append(el('div','uo-network-consult',
      el('p', null, fill(network.settings.consultationText)),
      el('a', {class:'btn light', href:consultation.url}, fill(network.settings.consultationButton)+' '+arrow)));
  }).catch(() => {});
  if (field || answers.field) void choicePrograms({
    field: field?.name.ar ?? answers.field,
    specialty: specialty?.name.ar ?? answers.specialty,
    fieldCategory: field?.categoryId,
    specialtyCategory: specialty?.categoryId
  }, ids).then(store => {
    if (!store) return;
    const name = store.level === 'specialty' ? names.specialty : names.field;
    if (store.programs.length) end.before(el('div','uo-network-store',
      el('h4', null, fillCopy(c.storePrograms, {name: store.level === 'field' ? fillCopy(c.fieldName,{field:name}) : name})),
      store.programs.map(p => el('div', 'uo-network-program', el('strong', null, p.name), programLink(p)))));
    if (store.category?.url) end.before(el('a', {class:'textlink uo-network-browse', href:store.category.url},
      fillCopy(c.browse, {name})+' '+arrow));
  }).catch(() => {});
  return node;
}

interface NetworkAnswerProps {
  engine: Engine;
  /** The choices the visitor submitted; nothing is shown before. */
  answers: Answers | null;
  network: CareerNetwork | undefined;
  isError: boolean;
}

/** A finder's result for the visitor: published recommendations only, in the page's language. */
export function renderAnswer(target: HTMLElement, { engine, answers, network, isError }: NetworkAnswerProps) {
  target.replaceChildren();
  if (!answers) return;
  const locale = useUoLocale();
  const c = useCopy<ResultCopy>('uoctc.network.result');
  const result = network && matchRecommendation(network, engine, answers);
  target.append(network && result
    ? NetworkResult({ network, result, answers, locale })
    : el('p', 'note', isError ? c.failed : c.loading));
}
