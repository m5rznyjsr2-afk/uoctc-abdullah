import { useMemo } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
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
import type { StoreChoice } from '../storeCatalog';
import { showableProduct, useChoicePrograms, useNetworkProducts } from './useCareerNetwork';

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

/** The numbers of the sources a text rests on, after the text: [1، 2]. */
function Cite({ numbers, c }: { numbers: number[]; c: ResultCopy }) {
  if (!numbers.length) return null;
  return (
    <sup className="uo-network-cite">{fillCopy(c.cite, { numbers: numbers.join(c.listSeparator) })}</sup>
  );
}

function Unsourced({ c }: { c: ResultCopy }) {
  return <span className="uo-network-unsourced">{c.unsourced}</span>;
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

interface PointProps {
  point: RecommendationPoint;
  locale: UoLocale;
  c: ResultCopy;
  fill: (text: Bi) => string;
  products: Map<number, Product> | undefined;
  cite: number[];
  timing?: TimingVerdict;
  eligibility?: Eligibility;
}

function Point({ point, locale, c, fill, products, cite, timing, eligibility }: PointProps) {
  const arrow = forwardArrow(locale);
  const why = fill(point.why);
  const reason = fill(point.productWhy);
  // A product that Salla hides, stops or does not know takes its button with it; the advice stays.
  const programs = point.productIds.map((id) => products?.get(id)).filter(showableProduct);
  return (
    <li className="uo-network-point" data-kind={point.kind}>
      <div className="uo-network-tags">
        <span className="uo-network-kind">{c.kinds[point.kind]}</span>
        {point.need && (
          <span className={`uo-network-need uo-network-need--${point.need}`}>
            {c.need[point.need]}
          </span>
        )}
        {timing && <span className={`uo-network-timing uo-network-timing--${timing}`}>{c.timing[timing]}</span>}
        {!point.sourced && <Unsourced c={c} />}
      </div>
      <h4>
        {fill(point.text)}
        {!why && <Cite numbers={cite} c={c} />}
      </h4>
      {why && (
        <p>
          {why}
          <Cite numbers={cite} c={c} />
        </p>
      )}
      {eligibility && (
        <p className="uo-network-eligibility">
          <strong>{`${c.eligibility}: `}</strong>
          {eligibility.text}
          <Cite numbers={eligibility.cite} c={c} />
          {!eligibility.sourced && <Unsourced c={c} />}
        </p>
      )}
      {programs.map((p) => (
        <div className="uo-network-program" key={p.id}>
          <div>
            <span className="uo-network-program-label">{c.program}</span>
            <strong>{p.name}</strong>
            {reason && <p>{reason}</p>}
          </div>
          <Link to={p.url} className="btn">
            {`${c.details} ${arrow}`}
          </Link>
        </div>
      ))}
    </li>
  );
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
  const sections = useMemo(
    () => resultSections(network, result, answers, preview).filter((s) => preview || s.rec.sourced),
    [network, result, answers, preview]
  );
  const ids = useMemo(
    () => [
      ...new Set(sections.flatMap((s) => s.points.flatMap((p) => p.productIds))),
      ...(consultationId ? [consultationId] : []),
    ],
    [sections, consultationId]
  );
  const products = useNetworkProducts(ids);
  const names = answerNames(network, answers, locale);
  const fill = (text: Bi) => fillPlaceholders(pick(text, locale), names);
  const note = levelNote(network, result, answers, locale);
  const field = findField(network, answers.field);
  const specialty = findSpecialty(network, answers.specialty, answers.field);
  const consultation = consultationId ? products.data?.get(consultationId) : undefined;
  // The store's own programs of the choice: whatever the merchant files under its Salla category.
  const choice = useMemo<StoreChoice | null>(
    () =>
      field || answers.field
        ? {
            field: field?.name.ar ?? answers.field,
            specialty: specialty?.name.ar ?? answers.specialty,
            fieldCategory: field?.categoryId,
            specialtyCategory: specialty?.categoryId,
          }
        : null,
    [field, specialty, answers.field, answers.specialty]
  );
  const store = useChoicePrograms(choice, ids);
  const storeName = store?.level === 'specialty' ? names.specialty : names.field;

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

  const renderSection = (v: SectionView) => {
    const { role } = v.section;
    return (
      <section className={`uo-network-section uo-network-section--${role}`} key={v.section.rec.id}>
        {role === 'field' && (
          <p className="uo-network-section-label">{fillCopy(c.fieldSection, { field: names.field })}</p>
        )}
        {role === 'addon' && <p className="uo-network-section-label">{c.addonSection}</p>}
        <h3 className={role === 'main' ? 'uo-network-title' : 'uo-network-subtitle'}>{v.title}</h3>
        {v.why && (
          <p className="uo-network-why">
            {v.why}
            <Cite numbers={v.whyCite} c={c} />
            {!v.section.rec.sourced && <Unsourced c={c} />}
          </p>
        )}
        {v.path && (
          <p className="uo-network-path">
            <strong>{`${c.path}: `}</strong>
            {v.path.name}
            {v.path.description && <span>{` — ${v.path.description}`}</span>}
            <Cite numbers={v.path.cite} c={c} />
            {!v.path.sourced && <Unsourced c={c} />}
          </p>
        )}
        {v.points.length > 0 && (
          <ol className="uo-network-points">
            {v.points.map((p) => (
              <Point
                key={p.point.row}
                point={p.point}
                locale={locale}
                c={c}
                fill={fill}
                products={products.data}
                cite={p.cite}
                timing={p.timing}
                eligibility={p.eligibility}
              />
            ))}
          </ol>
        )}
        {v.next && (
          <div className="uo-network-next uo-network-next--section">
            <strong>{c.next}</strong>
            <p>
              {v.next}
              <Cite numbers={v.nextCite} c={c} />
              {!v.nextSourced && <Unsourced c={c} />}
            </p>
          </div>
        )}
      </section>
    );
  };

  return (
    <div className="uo-network-result" lang={locale} dir={locale === 'en' ? 'ltr' : 'rtl'}>
      {note && <p className="uo-network-note">{note}</p>}
      {lead.map(renderSection)}
      {next && start && (
        <div className="uo-network-next">
          <strong>{c.next}</strong>
          <p>
            {next}
            <Cite numbers={nextCite} c={c} />
            {!start.nextEvidence.length && <Unsourced c={c} />}
          </p>
        </div>
      )}
      {added.map(renderSection)}
      {sources.length > 0 && (
        <div className="uo-network-sources">
          <h4>{c.sources}</h4>
          <ol>
            {sources.map(({ page, quotes }, i) => {
              const [first] = quotes;
              const dates = [...new Set(quotes.map((q) => q.accessed).filter(Boolean))];
              const shownQuotes = quotes.map((q) => ({ id: q.id, ...quoteFor(q, locale) }));
              return (
                <li key={page}>
                  <span className="uo-network-source-number">{fillCopy(c.cite, { numbers: i + 1 })}</span>
                  <div>
                    <a href={first.url} target="_blank" rel="noopener">
                      {pick(first.source, locale)}
                    </a>
                    {dates.length > 0 && (
                      <span className="uo-network-accessed">
                        {fillCopy(c.accessed, { dates: dates.join(c.listSeparator) })}
                      </span>
                    )}
                    <details open={preview}>
                      <summary>
                        {quoteSummary(
                          c,
                          shownQuotes.some((q) => q.lang !== locale),
                          shownQuotes.length
                        )}
                      </summary>
                      {shownQuotes.map((q) => (
                        <blockquote key={q.id} lang={q.lang} dir={q.lang === 'en' ? 'ltr' : 'rtl'}>
                          {q.text}
                        </blockquote>
                      ))}
                    </details>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {store && store.programs.length > 0 && (
        <div className="uo-network-store">
          <h4>
            {fillCopy(c.storePrograms, {
              name: store.level === 'field' ? fillCopy(c.fieldName, { field: storeName }) : storeName,
            })}
          </h4>
          {store.programs.map((p) => (
            <div className="uo-network-program" key={p.id}>
              <strong>{p.name}</strong>
              <Link to={p.url} className="btn">
                {`${c.details} ${arrow}`}
              </Link>
            </div>
          ))}
        </div>
      )}
      {store?.category?.url && (
        <Link to={store.category.url} className="textlink uo-network-browse">
          {`${fillCopy(c.browse, { name: storeName })} ${arrow}`}
        </Link>
      )}
      {showableProduct(consultation) && (
        <div className="uo-network-consult">
          <p>{fill(network.settings.consultationText)}</p>
          <Link to={consultation.url} className="btn light">
            {`${fill(network.settings.consultationButton)} ${arrow}`}
          </Link>
        </div>
      )}
    </div>
  );
}

interface NetworkAnswerProps {
  engine: Engine;
  /** The choices the visitor submitted; nothing is shown before. */
  answers: Answers | null;
  network: CareerNetwork | undefined;
  isError: boolean;
}

/** A finder's result for the visitor: published recommendations only, in the page's language. */
export function NetworkAnswer({ engine, answers, network, isError }: NetworkAnswerProps) {
  const locale = useUoLocale();
  const c = useCopy<ResultCopy>('uoctc.network.result');
  const result = useMemo(
    () => (network && answers ? matchRecommendation(network, engine, answers) : undefined),
    [network, engine, answers]
  );
  if (!answers) return null;
  if (!network || !result) return <p className="note">{isError ? c.failed : c.loading}</p>;
  return <NetworkResult network={network} result={result} answers={answers} locale={locale} />;
}
