import { useMemo } from 'react';
import { fill, useCopy, useUoLocale } from '../i18n';
import {
  engineCoverage,
  inert,
  optionEffects,
  resultSummary,
  untimedItems,
  type OptionEffect,
  type ResultSummary,
  type UntimedItem,
} from './coverage';
import { PREVIEW_EXAMPLES, type ExampleGroup } from './examples';
import { answerNames, fillPlaceholders, type Answers, type TimingVerdict } from './match';
import {
  findField,
  findSpecialty,
  LIST_NAMES_ORDER,
  nameKey,
  pick,
  placeOf,
  type CareerNetwork,
  type Engine,
  type ListName,
  type PointKind,
  type Recommendation,
  type YearsRange,
} from './model';

/*
 * The preview page's account of the sheet as a whole: which choices each finder answers with
 * advice of their own, what each stage, qualification, experience and goal option changes in a
 * result, and visitors set side by side whose advice differs. Everything here is worked out from
 * the sheet as it stands; nothing is written by hand but the examples' choices.
 */

interface OverviewCopy {
  coverage: string;
  /**
   * With {{settings}}: the tab that holds «hide_uncovered» in the sheet as read. `hidden` when
   * visitors don't see what has no advice, `shown` when they do.
   */
  coverageNote: { hidden: string; shown: string };
  engines: Record<Engine, string>;
  /** With {{n}} and {{total}}, as are specialtiesCovered and count. */
  fieldsCovered: string;
  specialtiesCovered: string;
  fieldColumns: string[];
  none: string;
  count: string;
  /** With {{engine}}. */
  onlyIn: string;
  /** With {{n}}. */
  untimed: string;
  /**
   * With {{certificates}}: the certificates tab. `linked` when the sheet has the linked tabs,
   * where a point's «التوقيت» is a column to add.
   */
  untimedNote: { plain: string; linked: string };
  untimedColumns: string[];
  /** What an item lacks for its timing; `timing` with {{certificates}}. */
  missing: Record<UntimedItem['missing'], string>;
  /** A tab ({{tab}}), and its row ({{row}}) when known, as the problem list names them. */
  where: { tab: string; row: string };
  eligibilityShown: string;
  effects: string;
  effectsNote: string;
  lists: Record<ListName, string>;
  effectColumns: string[];
  /**
   * What an option changes: `recommendations` and `addons` with {{list}}, the counts with {{n}},
   * `promotes` with {{kinds}}, `years` with {{range}}.
   */
  effect: {
    recommendations: string;
    addons: string;
    points: string;
    certificates: string;
    closes: string;
    promotes: string;
    years: string;
    noExperience: string;
    beforeGraduation: string;
    inert: string;
  };
  /** A span of years: `open` with {{min}} («3 فأكثر»), `span` with {{min}} and {{max}}. */
  range: { open: string; span: string };
  kinds: Record<PointKind, string>;
  then: string;
  examples: string;
  examplesNote: string;
  aspect: string;
  rows: Record<'main' | 'order' | 'field' | 'addons' | 'certificates' | 'closed', string>;
  levels: Record<'field' | 'general' | 'none', string>;
  need: Record<'required' | 'optional', string>;
  timing: Record<TimingVerdict, string>;
  untimedMark: string;
  fromSection: Record<'field' | 'addon', string>;
  specialtyOnly: string;
  tryIt: string;
  arrow: string;
  /** Between the places a recommendation is written for: «، » in Arabic, ", " in English. */
  listSeparator: string;
  /** Between the recommendations or sections an option brings: «، » in Arabic, "; " in English. */
  itemSeparator: string;
}

const ENGINES: Engine[] = ['career', 'specialty'];

/** A span of years as the copy writes it: «3», «3 فأكثر», «3–5». */
function yearsText(c: OverviewCopy, { min, max }: YearsRange): string {
  if (min === max) return String(min);
  return fill(max === Infinity ? c.range.open : c.range.span, { min, max });
}

/** Lines in a cell: one line as text, several as a list; none as a dash. */
function Lines({ lines }: { lines: string[] }) {
  if (!lines.length) return <>—</>;
  if (lines.length === 1) return <>{lines[0]}</>;
  return (
    <ul className="uo-np-lines">
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}

/** Which fields and specialties each finder answers with advice of their own, and what is left. */
export function CoverageOverview({ network }: { network: CareerNetwork }) {
  const c = useCopy<OverviewCopy>('uoctc.network.overview');
  const locale = useUoLocale();
  const coverage = useMemo(() => ENGINES.map((e) => engineCoverage(network, e)), [network]);
  const untimed = useMemo(() => untimedItems(network), [network]);
  // The tabs as the sheet being read names them: the flat tabs, or the linked ones.
  const settingsTab = placeOf(network, 'settings').tab;
  const certificatesTab = placeOf(network, 'certificates').tab;
  const missing = (what: UntimedItem['missing']) => fill(c.missing[what], { certificates: certificatesTab });
  const [career, specialty] = coverage;
  const both = (pickOne: (e: (typeof coverage)[number]['fields'][number]) => string, i: number) => {
    const a = pickOne(career.fields[i]);
    const b = pickOne(specialty.fields[i]);
    return a === b ? [a] : [`${c.engines.career}: ${a}`, `${c.engines.specialty}: ${b}`];
  };

  return (
    <section className="uo-np-block" aria-labelledby="np-coverage">
      <h2 id="np-coverage">{c.coverage}</h2>
      <p className="note">{fill(network.settings.hideUncovered ? c.coverageNote.hidden : c.coverageNote.shown, {
          settings: settingsTab,
        })}</p>
      <ul className="uo-np-totals">
        {coverage.map((x) => (
          <li key={x.engine} data-engine={x.engine}>
            <strong>{c.engines[x.engine]}</strong>
            <span className={x.coveredFields < x.fields.length ? 'uo-np-missing' : undefined}>
              {fill(c.fieldsCovered, { n: x.coveredFields, total: x.fields.length })}
            </span>
            <span className={x.coveredSpecialties < x.totalSpecialties ? 'uo-np-missing' : undefined}>
              {fill(c.specialtiesCovered, { n: x.coveredSpecialties, total: x.totalSpecialties })}
            </span>
          </li>
        ))}
      </ul>
      <div className="uo-np-table-wrap">
        <table className="uo-np-table uo-np-coverage">
          <thead>
            <tr>
              {c.fieldColumns.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {career.fields.map((field, i) => {
              const other = specialty.fields[i];
              const gaps: string[] = [];
              for (const name of field.uncovered)
                gaps.push(
                  other.uncovered.some((x) => x.ar === name.ar)
                    ? pick(name, locale)
                    : `${pick(name, locale)} (${fill(c.onlyIn, { engine: c.engines.career })})`
                );
              for (const name of other.uncovered)
                if (!field.uncovered.some((x) => x.ar === name.ar))
                  gaps.push(`${pick(name, locale)} (${fill(c.onlyIn, { engine: c.engines.specialty })})`);
              const noAdvice = !field.advice || !other.advice;
              return (
                <tr key={field.name.ar} className={gaps.length || noAdvice ? 'uo-np-gap' : undefined}>
                  <td>{pick(field.name, locale)}</td>
                  <td className={noAdvice ? 'uo-np-missing' : undefined}>
                    <Lines lines={both((f) => f.advice?.id ?? c.none, i)} />
                  </td>
                  <td>
                    <Lines lines={both((f) => fill(c.count, { n: f.covered, total: f.total }), i)} />
                  </td>
                  <td className={gaps.length ? 'uo-np-missing' : undefined}>
                    <Lines lines={gaps} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h3>{fill(c.untimed, { n: untimed.length })}</h3>
      <p className="note">{fill(network.linked ? c.untimedNote.linked : c.untimedNote.plain, {
          certificates: certificatesTab,
        })}</p>
      {untimed.length > 0 && (
        <div className="uo-np-table-wrap">
          <table className="uo-np-table uo-np-untimed">
            <thead>
              <tr>
                {c.untimedColumns.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {untimed.map((item) => {
                const place = placeOf(network, item.missing === 'timing' ? 'points' : 'certificates', item.row);
                return (
                  <tr key={`${item.name.ar}|${item.recommendations[0]}`}>
                    <td>{pick(item.name, locale)}</td>
                    <td dir="ltr">{item.recommendations.join(', ')}</td>
                    <td>
                      {missing(item.missing)}
                      <span className="uo-np-notes">
                        {place.row
                          ? fill(c.where.row, { tab: place.tab, row: place.row })
                          : fill(c.where.tab, { tab: place.tab })}
                      </span>
                      {item.eligibility && <span className="uo-np-notes">{c.eligibilityShown}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

/** What each stage, qualification, experience and goal option changes in a result. */
export function OptionEffects({ network }: { network: CareerNetwork }) {
  const c = useCopy<OverviewCopy>('uoctc.network.overview');
  const locale = useUoLocale();
  const effects = useMemo(() => optionEffects(network), [network]);
  const scope = (rec: Recommendation) => {
    const specialties = rec.conditions.specialty.map((s) => {
      const found = findSpecialty(network, s, rec.conditions.field[0]);
      return found ? pick(found.name, locale) : s;
    });
    const fields = rec.conditions.field.map((f) => {
      const found = findField(network, f);
      return found ? pick(found.name, locale) : f;
    });
    const where = specialties.length ? specialties : fields;
    return where.length ? `${rec.id} (${where.join(c.listSeparator)})` : rec.id;
  };
  const titled = (rec: Recommendation) => `${rec.id} — ${pick(rec.title, locale)}`;
  const sep = c.itemSeparator;
  const lines = (x: OptionEffect) => {
    if (inert(x)) return [c.effect.inert];
    const out: string[] = [];
    if (x.recommendations.length) out.push(fill(c.effect.recommendations, { list: x.recommendations.map(scope).join(sep) }));
    if (x.addons.length) out.push(fill(c.effect.addons, { list: x.addons.map(titled).join(sep) }));
    if (x.points) out.push(fill(c.effect.points, { n: x.points }));
    if (x.certificates) out.push(fill(c.effect.certificates, { n: x.certificates }));
    if (x.closes) out.push(fill(c.effect.closes, { n: x.closes }));
    if (x.promotes.length) out.push(fill(c.effect.promotes, { kinds: x.promotes.map((k) => c.kinds[k]).join(c.then) }));
    if (x.years) out.push(fill(c.effect.years, { range: yearsText(c, x.years) }));
    if (x.noExperience) out.push(c.effect.noExperience);
    if (x.beforeGraduation) out.push(c.effect.beforeGraduation);
    return out;
  };

  return (
    <section className="uo-np-block" aria-labelledby="np-effects">
      <h2 id="np-effects">{c.effects}</h2>
      <p className="note">{c.effectsNote}</p>
      {LIST_NAMES_ORDER.map((list) => (
        <div key={list} className="uo-np-effects" data-list={list}>
          <h3>{c.lists[list]}</h3>
          <div className="uo-np-table-wrap">
            <table className="uo-np-table">
              <thead>
                <tr>
                  {c.effectColumns.map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {effects[list].map((x) => (
                  <tr key={x.name.ar} className={inert(x) ? 'uo-np-gap' : undefined}>
                    <td>{pick(x.name, locale)}</td>
                    <td className={inert(x) ? 'uo-np-missing' : undefined}>
                      <Lines lines={lines(x)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </section>
  );
}

type Row = keyof OverviewCopy['rows'];
const ROWS: Row[] = ['main', 'order', 'field', 'addons', 'certificates', 'closed'];

/** One group of visitors set side by side: the same specialty, different choices. */
function ExampleTable({
  network,
  group,
  onTry,
}: {
  network: CareerNetwork;
  group: ExampleGroup;
  onTry: (engine: Engine, answers: Answers) => void;
}) {
  const c = useCopy<OverviewCopy>('uoctc.network.overview');
  const locale = useUoLocale();
  const summaries = useMemo(
    () => group.examples.map((ex) => resultSummary(network, group.engine, ex.answers)),
    [network, group]
  );
  const first = group.examples[0].answers;
  const sameChoice = group.examples.every(
    (ex) =>
      nameKey(ex.answers.field ?? '') === nameKey(first.field ?? '') &&
      nameKey(ex.answers.specialty ?? '') === nameKey(first.specialty ?? '')
  );
  const specialtyName = (answers: Answers) => answerNames(network, answers, locale).choice;
  const choiceName = (list: ListName, value: string | undefined) => {
    if (!value) return undefined;
    const choice = network.lists[list].find((x) => x.key === nameKey(value));
    return choice ? pick(choice.name, locale) : value;
  };
  const choices = (answers: Answers) =>
    group.engine === 'specialty'
      ? c.specialtyOnly
      : [
          choiceName('stage', answers.stage),
          choiceName('qualification', answers.qualification),
          choiceName('experience', answers.experience),
          ...(answers.goals ?? []).map((g) => choiceName('goal', g)),
        ]
          .filter(Boolean)
          .join(' — ');

  const cells = (s: ResultSummary, answers: Answers): Record<Row, string[]> => {
    const names = answerNames(network, answers, locale);
    const titled = (rec: Recommendation) => `${rec.id} — ${fillPlaceholders(pick(rec.title, locale), names)}`;
    const main = s.sections.find((x) => x.role === 'main');
    return {
      main: s.result.rec
        ? [`${titled(s.result.rec)}${s.result.level !== 'exact' ? ` (${c.levels[s.result.level]})` : ''}`]
        : [c.levels.none],
      order: main?.points.length
        ? [
            main.points
              .map((p) => `${c.kinds[p.kind]}${p.need === 'required' ? ` (${c.need.required})` : ''}`)
              .join(c.arrow),
          ]
        : [],
      field: s.sections.filter((x) => x.role === 'field').map((x) => titled(x.rec)),
      addons: s.sections.filter((x) => x.role === 'addon').map((x) => titled(x.rec)),
      certificates: s.certificates.map((x) =>
        [
          `${pick(x.name, locale)}${x.need ? ` (${c.need[x.need]})` : ''}`,
          group.engine === 'career' ? (x.timing ? c.timing[x.timing] : c.untimedMark) : '',
          x.role !== 'main' ? c.fromSection[x.role] : '',
        ]
          .filter(Boolean)
          .join(' — ')
      ),
      closed: s.closed.map((n) => pick(n, locale)),
    };
  };
  const table = summaries.map((s, i) => cells(s, group.examples[i].answers));
  const title = group.title ? pick(group.title, locale) : specialtyName(first);
  const field = !group.title && first.field ? answerNames(network, first, locale).field : undefined;

  return (
    <div className="uo-np-example" data-engine={group.engine}>
      <h3>
        {title}
        {field && <span className="uo-np-example-field">{` — ${field}`}</span>}
      </h3>
      <div className="uo-np-table-wrap">
        <table className="uo-np-table uo-np-compare">
          <thead>
            <tr>
              <th>{c.aspect}</th>
              {group.examples.map((ex, i) => (
                <th key={i}>
                  {ex.label ? pick(ex.label, locale) : specialtyName(ex.answers)}
                  <span className="uo-np-choices">{choices(ex.answers)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => (
              <tr key={row} data-row={row}>
                <th scope="row">{c.rows[row]}</th>
                {table.map((cell, i) => {
                  const changed =
                    sameChoice && i > 0 && JSON.stringify(cell[row]) !== JSON.stringify(table[0][row]);
                  return (
                    <td key={i} className={changed ? 'uo-np-changed' : undefined}>
                      <Lines lines={cell[row]} />
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr className="uo-np-try">
              <th scope="row" />
              {group.examples.map((ex, i) => (
                <td key={i}>
                  <button type="button" className="btn light" onClick={() => onTry(group.engine, ex.answers)}>
                    {c.tryIt}
                  </button>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Visitors set side by side, group by group, to show how the advice follows their choices. */
export function ExampleComparisons({
  network,
  onTry,
}: {
  network: CareerNetwork;
  onTry: (engine: Engine, answers: Answers) => void;
}) {
  const c = useCopy<OverviewCopy>('uoctc.network.overview');
  return (
    <section className="uo-np-block" aria-labelledby="np-examples">
      <h2 id="np-examples">{c.examples}</h2>
      <p className="note">{c.examplesNote}</p>
      {PREVIEW_EXAMPLES.map((group, i) => (
        <ExampleTable key={i} network={network} group={group} onTry={onTry} />
      ))}
    </section>
  );
}
