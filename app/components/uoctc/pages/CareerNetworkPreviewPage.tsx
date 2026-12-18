import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import type { Category } from '@salla.sa/twilight-theme-engine/types';
import { CoverageOverview, ExampleComparisons, OptionEffects } from '../careerNetwork/NetworkOverview';
import { NetworkResult } from '../careerNetwork/NetworkResult';
import {
  matchRecommendation,
  type Answers,
  type BlockReason,
  type Candidate,
  type MatchLevel,
} from '../careerNetwork/match';
import {
  findSpecialty,
  nameKey,
  pick,
  placeOf,
  recommendationEvidence,
  unsourcedParts,
  visibleFields,
  type CareerNetwork,
  type Dimension,
  type Engine,
  type Problem,
  type ProblemLevel,
  type Recommendation,
  type RecommendationStatus,
} from '../careerNetwork/model';
import { finderOptions, findOption, type FinderOption } from '../careerNetwork/options';
import { SheetReadError } from '../careerNetwork/sheet';
import {
  showableProduct,
  useCareerNetwork,
  useNetworkProducts,
} from '../careerNetwork/useCareerNetwork';
import { fill, useCopy, useUoLocale } from '../i18n';
import { categoryNumericId, choiceCategories } from '../storeCatalog';
import { PageHero, UoPage } from '../UoPage';

/** A recommendation's conditions, in the order the page lists them. */
const DIMENSIONS: Dimension[] = ['field', 'specialty', 'stage', 'qualification', 'experience', 'goal'];

/**
 * The page's words. The notes on the data it lists come from the sheet's own checks, in Arabic,
 * as the sheet is written.
 */
interface PreviewCopy {
  title: string;
  lead: string;
  source: string;
  sheet: string;
  read: string;
  refresh: string;
  refreshing: string;
  loading: string;
  unreachable: string;
  /** With {{published}}, {{drafts}}, {{stopped}}, {{points}} and {{evidence}}. */
  counts: string;
  /** With {{name}}. */
  consultation: string;
  problems: string;
  noProblems: string;
  levels: Record<ProblemLevel, string>;
  /** With {{n}}. */
  row: string;
  simulator: string;
  simulatorNote: string;
  engines: Record<Engine, string>;
  /** The visitor's choices, and a recommendation's conditions, by name. */
  dimensions: Record<Dimension, string>;
  drafts: string;
  chooseField: string;
  anySpecialty: string;
  noExperience: string;
  arabic: string;
  english: string;
  why: string;
  shown: string;
  levelNames: Record<MatchLevel, string>;
  score: string;
  matched: string;
  noneMatched: string;
  candidates: string;
  candidateColumns: string[];
  /** With {{n}}. */
  otherCandidates: string;
  addonCandidates: string;
  /** With {{max}}. */
  beyondMax: string;
  yes: string;
  no: string;
  /** Why a recommendation does not show; `unstated` and `mismatch` with {{dimension}}. */
  blocked: Record<BlockReason, string>;
  all: string;
  filter: string;
  /** With {{n}} and {{total}}. */
  filtered: string;
  /** The table of all recommendations; the last column, of buttons, is named by `preview`. */
  columns: string[];
  /** A recommendation's evidence when some is missing: {{cited}} and {{missing}}. */
  evidenceMissing: string;
  statuses: Record<RecommendationStatus, string>;
  engineNames: { career: string; specialty: string; both: string };
  any: string;
  preview: string;
  /** Between the items of a list inside a sentence: «، » in Arabic, ", " in English. */
  listSeparator: string;
}

interface Simulation {
  engine: Engine;
  drafts: boolean;
  field: string;
  specialty: string;
  stage: string;
  qualification: string;
  experience: string;
  goals: string[];
}

const START: Simulation = {
  engine: 'career',
  drafts: true,
  field: '',
  specialty: '',
  stage: '',
  qualification: '',
  experience: '',
  goals: [],
};

const chosen = (options: FinderOption[], value: string) => findOption(options, value) ?? options[0];

function engineName(rec: Recommendation, names: { career: string; specialty: string; both: string }) {
  return rec.engines.length === 2 ? names.both : names[rec.engines[0]];
}

/**
 * Products and store categories the sheet names, checked against the store, and the fields and
 * specialties whose results find no store category of their name (no programs, or the field's).
 */
function useStoreProblems(network: CareerNetwork | undefined) {
  const ids = useMemo(() => {
    if (!network) return [];
    const all = network.recommendations.flatMap((r) => r.points.flatMap((p) => p.productIds));
    if (network.settings.consultationProduct) all.push(network.settings.consultationProduct);
    return all;
  }, [network]);
  const products = useNetworkProducts(ids);
  const categoryIds = useMemo(
    () =>
      network
        ? network.fields.flatMap((f) => [f, ...f.specialties]).filter((x) => x.categoryId)
        : [],
    [network]
  );
  const categories = useQuery({ ...category.queries.list(), enabled: !!network });
  return useMemo(() => {
    const problems: Problem[] = [];
    if (!network) return { problems, consultation: undefined };
    if (products.data) {
      for (const rec of network.recommendations)
        for (const point of rec.points)
          for (const id of point.productIds) {
            const p = products.data.get(id);
            if (!p)
              problems.push({
                level: 'error',
                ...placeOf(network, 'points', point.row),
                recommendation: rec.id,
                message: `المنتج ${id} لا يظهر في المتجر (الرقم خطأ أو المنتج محجوب)، فيختفي زره ويبقى نص النقطة.`,
              });
            else {
              const name = p.name;
              if (!showableProduct(p))
                problems.push({
                  level: 'warning',
                  ...placeOf(network, 'points', point.row),
                  recommendation: rec.id,
                  message: `المنتج ${id} («${name}») غير متاح الآن، فيختفي زره ويبقى نص النقطة.`,
                });
            }
          }
    }
    const consultationId = network.settings.consultationProduct;
    const consultation = consultationId ? products.data?.get(consultationId) : undefined;
    if (consultationId && products.data && !showableProduct(consultation))
      problems.push({
        level: 'error',
        ...placeOf(network, 'settings'),
        message: `منتج الاستشارة ${consultationId} لا يظهر في المتجر أو غير متاح، فلا يظهر زر الاستشارة.`,
      });
    if (categories.data) {
      const known = new Set<number>();
      const walk = (nodes: Category[]) => {
        for (const node of nodes) {
          const id = categoryNumericId(node);
          if (id !== undefined) known.add(id);
          walk(node.sub_categories ?? node.items ?? []);
        }
      };
      walk(categories.data);
      for (const item of categoryIds)
        if (item.categoryId && !known.has(item.categoryId))
          problems.push({
            level: 'warning',
            ...placeOf(network, 'specialties' in item ? 'fields' : 'specialties', item.row),
            message: `رقم تصنيف سلة ${item.categoryId} («${item.name.ar}») غير موجود في المتجر، فيؤخذ التصنيف باسمه إن وُجد.`,
          });
      // A result lists the store's programs of its specialty's category, found by name: say
      // where none is found, so the merchant can add it in Salla.
      const tree = categories.data;
      if (tree.length)
        for (const f of visibleFields(network)) {
          const choice = { field: f.name.ar, fieldCategory: f.categoryId };
          if (!choiceCategories(tree, choice).field.length) {
            problems.push({
              level: 'warning',
              ...placeOf(network, 'fields', f.row),
              message: `مجال «${f.name.ar}» ليس له تصنيف بالاسم نفسه تحت «الدورات التدريبية» في سلة، فلا تعرض نتائجه برامج من المتجر.`,
            });
            continue;
          }
          const missing = f.specialties.filter(
            (s) =>
              !choiceCategories(tree, {
                ...choice,
                specialty: s.name.ar,
                specialtyCategory: s.categoryId,
              }).specialty.length
          );
          if (missing.length)
            problems.push({
              level: 'warning',
              ...placeOf(network, 'fields', f.row),
              message: `${missing.length} من تخصصات «${f.name.ar}» ليس لها تصنيف فرعي بالاسم نفسه في سلة، فتعرض نتائجها برامج المجال: ${missing.map((s) => s.name.ar).join('، ')}.`,
            });
        }
    }
    return { problems, consultation: showableProduct(consultation) ? consultation : undefined };
  }, [network, products.data, categories.data, categoryIds]);
}

function ProblemList({ problems }: { problems: Problem[] }) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  if (!problems.length) return <p className="note">{c.noProblems}</p>;
  return (
    <ul className="uo-np-problems">
      {problems.map((p, i) => (
        <li key={i} className={`uo-np-problem uo-np-problem--${p.level}`}>
          <span className="uo-np-level">{c.levels[p.level]}</span>
          <span className="uo-np-where">
            {[`«${p.tab}»`, p.row ? fill(c.row, { n: p.row }) : '', p.recommendation ?? '']
              .filter(Boolean)
              .join(' — ')}
          </span>
          <span lang="ar" dir="rtl">
            {p.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

function CandidateRows({
  candidates,
  beyond = new Set<string>(),
  max = 0,
}: {
  candidates: Candidate[];
  /** Add-ons that fit but are left out: a result shows `max` at most. */
  beyond?: Set<string>;
  max?: number;
}) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  return (
    <div className="uo-np-table-wrap">
      <table className="uo-np-table">
        <thead>
          <tr>
            {c.candidateColumns.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {candidates.map((x) => {
            const dimension = x.blocked?.dimension ? c.dimensions[x.blocked.dimension] : '';
            const reason = beyond.has(x.rec.id)
              ? fill(c.beyondMax, { max })
              : !x.blocked
                ? x.matched.map((m) => c.dimensions[m]).join(c.listSeparator) || c.noneMatched
                : fill(c.blocked[x.blocked.reason], { dimension });
            return (
              <tr key={x.rec.id} className={x.eligible ? 'uo-np-fits' : undefined}>
                <td>{x.rec.id}</td>
                <td>{c.statuses[x.rec.status]}</td>
                <td>{x.eligible ? c.yes : c.no}</td>
                <td>{x.eligible ? x.score : '—'}</td>
                <td>{reason}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * The merchant's preview of the career guidance network: what the sheet holds, what is wrong in
 * it, and any result in both languages and both finders, drafts included. Not linked from the
 * site and not indexed.
 */
export function CareerNetworkPreviewPage() {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  const locale = useUoLocale();
  // The preview keeps the tabs it could read and lists the others, which the visitor's read refuses.
  const { network, isPending, isError, error, refetch, isFetching, dataUpdatedAt, sheetId } =
    useCareerNetwork({ partial: true });
  const store = useStoreProblems(network);
  const [sim, setSim] = useState<Simulation>(START);
  const [query, setQuery] = useState('');
  const simulatorRef = useRef<HTMLElement>(null);
  const options = finderOptions(network);
  const say = (o: FinderOption) => pick(o.label, locale);
  const set = (patch: Partial<Simulation>) => setSim((s) => ({ ...s, ...patch }));

  const stageOption = chosen(options.stage, sim.stage);
  const askExperience = !stageOption?.noExperience;
  const fieldOption = findOption(options.fields, sim.field);
  const specialtyOption = fieldOption && findOption(fieldOption.specialties, sim.specialty);
  const answers: Answers = useMemo(() => {
    const base = { field: fieldOption?.value, specialty: specialtyOption?.value };
    if (sim.engine === 'specialty') return base;
    return {
      ...base,
      stage: stageOption?.value,
      qualification: chosen(options.qualification, sim.qualification)?.value,
      experience: askExperience ? chosen(options.experience, sim.experience)?.value : undefined,
      goals: options.goal.filter((g) => sim.goals.some((x) => findOption([g], x))).map((g) => g.value),
    };
  }, [sim, fieldOption, specialtyOption, stageOption, askExperience, options]);
  const result = useMemo(
    () =>
      network
        ? matchRecommendation(network, sim.engine, answers, { drafts: sim.drafts, unsourced: sim.drafts })
        : undefined,
    [network, sim.engine, sim.drafts, answers]
  );

  const previewRecommendation = (rec: Recommendation) => {
    const first = (values: string[]) => values[0] ?? '';
    const asked = (['stage', 'qualification', 'experience', 'goal'] as const).some(
      (d) => rec.conditions[d].length
    );
    const specialty = first(rec.conditions.specialty);
    const field =
      first(rec.conditions.field) ||
      (network && specialty
        ? (network.fields.find((f) => findSpecialty(network, specialty, f.name.ar))?.name.ar ?? '')
        : '');
    // A condition on experience needs a stage that asks it.
    const stage =
      first(rec.conditions.stage) ||
      (rec.conditions.experience.length
        ? (options.stage.find((o) => !o.noExperience)?.value ?? '')
        : '');
    setSim({
      engine: rec.engines.length === 1 ? rec.engines[0] : asked ? 'career' : 'specialty',
      drafts: true,
      field,
      specialty,
      stage,
      qualification: first(rec.conditions.qualification),
      experience: first(rec.conditions.experience),
      goals: rec.conditions.goal.slice(0, 1),
    });
    simulatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const tryExample = (engine: Engine, a: Answers) => {
    setSim({
      engine,
      drafts: false,
      field: a.field ?? '',
      specialty: a.specialty ?? '',
      stage: a.stage ?? '',
      qualification: a.qualification ?? '',
      experience: a.experience ?? '',
      goals: a.goals ?? [],
    });
    simulatorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // The candidates that concern the visitor: any that fits, and any written for their field or
  // specialty or for no field at all; the rest are counted.
  const concerns = (x: Candidate) => {
    const { field, specialty } = x.rec.conditions;
    if (x.eligible || (!field.length && !specialty.length)) return true;
    const f = answers.field ? nameKey(answers.field) : undefined;
    const sp = answers.specialty ? nameKey(answers.specialty) : undefined;
    return (!!f && field.some((v) => nameKey(v) === f)) || (!!sp && specialty.some((v) => nameKey(v) === sp));
  };
  const shownCandidates = result ? result.candidates.filter(concerns) : [];
  const beyond = new Set(
    result
      ? result.addonCandidates
          .filter((x) => x.eligible && !result.addons.includes(x.rec))
          .map((x) => x.rec.id)
      : []
  );

  const listed = useMemo(() => {
    if (!network) return [];
    const words = nameKey(query).split(/\s+/).filter(Boolean);
    if (!words.length) return network.recommendations;
    return network.recommendations.filter((rec) => {
      const text = nameKey(
        [rec.id, rec.title.ar, rec.title.en, ...Object.values(rec.conditions).flat()].join(' ')
      );
      return words.every((w) => text.includes(w));
    });
  }, [network, query]);

  const counts = network && {
    published: network.recommendations.filter((r) => r.status === 'published').length,
    drafts: network.recommendations.filter((r) => r.status === 'draft').length,
    stopped: network.recommendations.filter((r) => r.status === 'stopped').length,
    points: network.recommendations.reduce((n, r) => n + r.points.length, 0),
    evidence: network.evidence.length,
  };
  const problems = network ? [...network.problems, ...store.problems] : [];
  const readFailed = isError && !network;

  return (
    <UoPage name="training">
      <PageHero page="training" title={c.title} lead={c.lead} />
      <section className="section uo-np">
        <div className="wrap">
          <div className="uo-np-status">
            <div>
              <p>
                <strong>{`${c.source}: `}</strong>
                {`${c.sheet} `}
                <code dir="ltr">{sheetId}</code>
              </p>
              {network && dataUpdatedAt > 0 && (
                <p>
                  <strong>{`${c.read}: `}</strong>
                  <span dir="ltr">{new Date(dataUpdatedAt).toLocaleTimeString('en-GB')}</span>
                </p>
              )}
              {counts && (
                <p>{fill(c.counts, counts)}</p>
              )}
              {store.consultation && <p>{fill(c.consultation, { name: store.consultation.name })}</p>}
            </div>
            {/* The server never fetches, so the first read counts as pending, not refreshing:
                otherwise the server and the browser would render different text. */}
            <button
              type="button"
              className="btn light"
              disabled={isPending || isFetching}
              onClick={() => void refetch()}
            >
              {isFetching && network ? c.refreshing : c.refresh}
            </button>
          </div>
          {isPending && !network && <p className="note">{c.loading}</p>}
          {readFailed && (
            <p className="uo-np-failed" data-kind={(error as SheetReadError)?.kind}>
              {c.unreachable}
            </p>
          )}

          {network && result && (
            <>
              <h2>{`${c.problems} (${problems.length})`}</h2>
              <ProblemList problems={problems} />

              <CoverageOverview network={network} />
              <OptionEffects network={network} />
              <ExampleComparisons network={network} onTry={tryExample} />

              <section ref={simulatorRef} className="uo-np-block" aria-labelledby="np-simulator">
                <h2 id="np-simulator">{c.simulator}</h2>
                <p className="note">{c.simulatorNote}</p>
                <div className="tabbar" role="group" aria-label={c.simulator}>
                  {(['career', 'specialty'] as Engine[]).map((engine) => (
                    <button
                      key={engine}
                      type="button"
                      aria-pressed={sim.engine === engine}
                      aria-selected={sim.engine === engine}
                      onClick={() => set({ engine })}
                    >
                      {c.engines[engine]}
                    </button>
                  ))}
                </div>
                <div className="formbox uo-np-form">
                  <div className="formgrid">
                    <label>
                      {c.dimensions.field}
                      <select
                        value={fieldOption?.value ?? ''}
                        onChange={(e) => set({ field: e.target.value, specialty: '' })}
                      >
                        <option value="">{c.chooseField}</option>
                        {options.fields.map((f) => (
                          <option key={f.value} value={f.value}>
                            {say(f)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {c.dimensions.specialty}
                      <select
                        value={specialtyOption?.value ?? ''}
                        disabled={!fieldOption}
                        onChange={(e) => set({ specialty: e.target.value })}
                      >
                        <option value="">{c.anySpecialty}</option>
                        {fieldOption?.specialties.map((s) => (
                          <option key={s.value} value={s.value}>
                            {say(s)}
                          </option>
                        ))}
                      </select>
                    </label>
                    {sim.engine === 'career' && (
                      <>
                        <label>
                          {c.dimensions.stage}
                          <select
                            value={stageOption?.value ?? ''}
                            onChange={(e) => set({ stage: e.target.value })}
                          >
                            {options.stage.map((x) => (
                              <option key={x.value} value={x.value}>
                                {say(x)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {c.dimensions.qualification}
                          <select
                            value={chosen(options.qualification, sim.qualification)?.value ?? ''}
                            onChange={(e) => set({ qualification: e.target.value })}
                          >
                            {options.qualification.map((x) => (
                              <option key={x.value} value={x.value}>
                                {say(x)}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          {c.dimensions.experience}
                          {askExperience ? (
                            <select
                              value={chosen(options.experience, sim.experience)?.value ?? ''}
                              onChange={(e) => set({ experience: e.target.value })}
                            >
                              {options.experience.map((x) => (
                                <option key={x.value} value={x.value}>
                                  {say(x)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="note">{c.noExperience}</span>
                          )}
                        </label>
                      </>
                    )}
                  </div>
                  {sim.engine === 'career' && (
                    <fieldset className="uo-np-goals">
                      <legend>{c.dimensions.goal}</legend>
                      <div className="goals">
                        {options.goal.map((g) => {
                          const checked = sim.goals.some((x) => findOption([g], x));
                          return (
                            <label key={g.value}>
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) =>
                                  set({
                                    goals: e.target.checked
                                      ? [...sim.goals, g.value]
                                      : sim.goals.filter((x) => !findOption([g], x)),
                                  })
                                }
                              />
                              {say(g)}
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  )}
                  <label className="uo-np-drafts">
                    <input
                      type="checkbox"
                      checked={sim.drafts}
                      onChange={(e) => set({ drafts: e.target.checked })}
                    />
                    {c.drafts}
                  </label>
                </div>

                <div className="uo-np-columns">
                  {(['ar', 'en'] as const).map((l) => (
                    <div key={l} className="uo-np-column">
                      <h3>{l === 'ar' ? c.arabic : c.english}</h3>
                      <div className="uo-np-result">
                        <NetworkResult
                          network={network}
                          result={result}
                          answers={answers}
                          locale={l}
                          preview={sim.drafts}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="uo-np-why">
                  <h3>{c.why}</h3>
                  <p>
                    <strong>{`${c.shown}: `}</strong>
                    {result.rec
                      ? `${result.rec.id} (${c.statuses[result.rec.status]}) — ${c.levelNames[result.level]} — ${c.score} ${result.score}`
                      : c.levelNames.none}
                  </p>
                  {result.rec && (
                    <p>
                      <strong>{`${c.matched}: `}</strong>
                      {result.matched.map((m) => c.dimensions[m]).join(c.listSeparator) || c.noneMatched}
                    </p>
                  )}
                  <h4>{c.candidates}</h4>
                  <CandidateRows candidates={shownCandidates} />
                  {result.candidates.length > shownCandidates.length && (
                    <p className="note">{fill(c.otherCandidates, { n: result.candidates.length - shownCandidates.length })}</p>
                  )}
                  <h4>{c.addonCandidates}</h4>
                  <CandidateRows
                    candidates={result.addonCandidates}
                    beyond={beyond}
                    max={network.settings.maxAddons}
                  />
                </div>
              </section>

              <section className="uo-np-block" aria-labelledby="np-all">
                <h2 id="np-all">{c.all}</h2>
                <div className="uo-np-filter">
                  <input
                    type="search"
                    value={query}
                    placeholder={c.filter}
                    aria-label={c.filter}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <span className="note">{fill(c.filtered, { n: listed.length, total: network.recommendations.length })}</span>
                </div>
                <div className="uo-np-table-wrap">
                  <table className="uo-np-table">
                    <thead>
                      <tr>
                        {c.columns.map((h, i) => (
                          <th key={i}>{h}</th>
                        ))}
                        <th>
                          <span className="sr-only">{c.preview}</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {listed.map((rec) => {
                        const conditions = DIMENSIONS.filter((d) => rec.conditions[d].length).map(
                          (d) => `${c.dimensions[d]}: ${rec.conditions[d].join(c.listSeparator)}`
                        );
                        const products = rec.points.reduce((n, p) => n + p.productIds.length, 0);
                        const missing = unsourcedParts(rec);
                        const cited = recommendationEvidence(rec).length;
                        return (
                          <tr key={rec.id} data-status={rec.status}>
                            <td>{rec.id}</td>
                            <td>{c.statuses[rec.status]}</td>
                            <td>{engineName(rec, c.engineNames)}</td>
                            <td>
                              <span lang="ar" dir="rtl">
                                {conditions.join(' — ') || c.any}
                              </span>
                              <span className="uo-np-title" lang="ar" dir="rtl">
                                {rec.title.ar}
                              </span>
                              {rec.notes && (
                                <span className="uo-np-notes" lang="ar" dir="rtl">
                                  {rec.notes}
                                </span>
                              )}
                            </td>
                            <td>{rec.points.length}</td>
                            <td>{products}</td>
                            <td className={missing ? 'uo-np-missing' : undefined}>
                              {missing ? fill(c.evidenceMissing, { cited, missing }) : cited}
                            </td>
                            <td>
                              <button
                                type="button"
                                className="btn light"
                                onClick={() => previewRecommendation(rec)}
                              >
                                {c.preview}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )}
        </div>
      </section>
    </UoPage>
  );
}
