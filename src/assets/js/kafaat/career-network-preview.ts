import { ready } from './shared';
import { element as el, button, table } from './careerNetwork/dom';
import { type Category, categoryNumericId, choiceCategories, loadCategories, loadSelected } from './storeCatalog';
import { showableProduct } from './careerNetwork/store';
import { NetworkResult, networkSheetId, loadCareerNetwork } from './careerNetwork/NetworkResult';
import { CoverageOverview, ExampleComparisons, OptionEffects } from './careerNetwork/NetworkOverview';
import {
  matchRecommendation,
  type Answers,
  type BlockReason,
  type Candidate,
  type MatchLevel,
} from './careerNetwork/match';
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
} from './careerNetwork/model';
import { finderOptions, findOption, type FinderOption } from './careerNetwork/options';
import { SheetReadError } from './careerNetwork/sheet';
import { fill, useCopy, useUoLocale } from './i18n';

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
async function storeProblems(network: CareerNetwork) {
  if (!(await ready())) return { problems: [] as Problem[], consultation: undefined };
  const ids = network.recommendations.flatMap(r => r.points.flatMap(p => p.productIds));
  if (network.settings.consultationProduct) ids.push(network.settings.consultationProduct);
  const categoryIds = network.fields.flatMap(f => [f, ...f.specialties]).filter(x => x.categoryId);
  const [products, categories] = await Promise.all([
    loadSelected([...new Set(ids)]).catch(() => undefined),
    loadCategories().catch(() => undefined)
  ]);
  const problems: Problem[] = [];
  if (products) {
    for (const rec of network.recommendations)
      for (const point of rec.points)
        for (const id of point.productIds) {
          const p = products.get(id);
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
  const consultation = consultationId ? products?.get(consultationId) : undefined;
  if (consultationId && products && !showableProduct(consultation))
    problems.push({
      level: 'error',
      ...placeOf(network, 'settings'),
      message: `منتج الاستشارة ${consultationId} لا يظهر في المتجر أو غير متاح، فلا يظهر زر الاستشارة.`,
    });
  if (categories) {
    const known = new Set<number>();
    const walk = (nodes: Category[]) => {
      for (const node of nodes) {
        const id = categoryNumericId(node);
        if (id !== undefined) known.add(id);
        walk(node.sub_categories ?? node.items ?? []);
      }
    };
    walk(categories);
    for (const item of categoryIds)
      if (item.categoryId && !known.has(item.categoryId))
        problems.push({
          level: 'warning',
          ...placeOf(network, 'specialties' in item ? 'fields' : 'specialties', item.row),
          message: `رقم تصنيف سلة ${item.categoryId} («${item.name.ar}») غير موجود في المتجر، فيؤخذ التصنيف باسمه إن وُجد.`,
        });
    // A result lists the store's programs of its specialty's category, found by name: say
    // where none is found, so the merchant can add it in Salla.
    const tree = categories;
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
}

function problemList(problems: Problem[]) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  return problems.length
    ? el('ul', 'uo-np-problems', problems.map(p =>
      el('li', 'uo-np-problem uo-np-problem--'+p.level,
        el('span', 'uo-np-level', c.levels[p.level]),
        el('span', 'uo-np-where', ['«'+p.tab+'»', p.row ? fill(c.row, {n:p.row}) : '', p.recommendation ?? '']
          .filter(Boolean).join(' — ')),
        el('span', {lang:'ar',dir:'rtl'}, p.message))))
    : el('p', 'note', c.noProblems);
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
  return table(c.candidateColumns, candidates.map(x => {
    const dimension = x.blocked?.dimension ? c.dimensions[x.blocked.dimension] : '';
    const reason = beyond.has(x.rec.id)
      ? fill(c.beyondMax, { max })
      : !x.blocked
        ? x.matched.map((m) => c.dimensions[m]).join(c.listSeparator) || c.noneMatched
        : fill(c.blocked[x.blocked.reason], { dimension });
    return el('tr', x.eligible ? 'uo-np-fits' : null,
      [x.rec.id, c.statuses[x.rec.status], x.eligible ? c.yes : c.no, x.eligible ? x.score : '—', reason]
        .map(cell => el('td', null, cell)));
  }));
}

function check(text: string, checked: boolean, update: (value:boolean) => void, name?: string) {
  const input = el('input', {type:'checkbox', checked});
  input.onchange = () => update(input.checked);
  return el('label', name ?? null, input, text);
}

function renderSimulation(network: CareerNetwork, sim: Simulation, setSim: (value:Simulation) => void) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  const locale = useUoLocale();
  const set = (patch: Partial<Simulation>) => setSim({...sim,...patch});
  const options = finderOptions(network);
  const say = (o: FinderOption) => pick(o.label, locale);
  const stageOption = chosen(options.stage, sim.stage);
  const askExperience = !stageOption?.noExperience;
  const fieldOption = findOption(options.fields, sim.field);
  const specialtyOption = fieldOption && findOption(fieldOption.specialties, sim.specialty);
  const answers: Answers = (() => {
    const base = { field: fieldOption?.value, specialty: specialtyOption?.value };
    if (sim.engine === 'specialty') return base;
    return {
      ...base,
      stage: stageOption?.value,
      qualification: chosen(options.qualification, sim.qualification)?.value,
      experience: askExperience ? chosen(options.experience, sim.experience)?.value : undefined,
      goals: options.goal.filter((g) => sim.goals.some((x) => findOption([g], x))).map((g) => g.value),
    };
  })();
  const result = matchRecommendation(network, sim.engine, answers, {drafts:sim.drafts, unsourced:sim.drafts});

  // The candidates that concern the visitor: any that fits, and any written for their field or
  // specialty or for no field at all; the rest are counted.
  const concerns = (x: Candidate) => {
    const { field, specialty } = x.rec.conditions;
    if (x.eligible || (!field.length && !specialty.length)) return true;
    const f = answers.field ? nameKey(answers.field) : undefined;
    const sp = answers.specialty ? nameKey(answers.specialty) : undefined;
    return (!!f && field.some((v) => nameKey(v) === f)) || (!!sp && specialty.some((v) => nameKey(v) === sp));
  };
  const shownCandidates = result.candidates.filter(concerns);
  const beyond = new Set(result.addonCandidates
    .filter(x => x.eligible && !result.addons.includes(x.rec)).map(x => x.rec.id));

  function select(key: Exclude<Dimension,'goal'>, items: FinderOption[], value?: string, placeholder?: string) {
    const input = el('select', {disabled:key === 'specialty' && !fieldOption},
      placeholder && el('option',{value:''},placeholder),
      items.map(o => el('option',{value:o.value},say(o))));
    input.value = value ?? '';
    input.onchange = () => set(key === 'field' ? {field:input.value,specialty:''} : {[key]:input.value});
    return el('label',null,c.dimensions[key],input);
  }

  const tabs = el('div', {class:'tabbar',role:'group','aria-label':c.simulator},
    (['career','specialty'] as const).map(engine =>
      button(c.engines[engine], () => set({engine}),
        {'aria-pressed':sim.engine === engine, 'aria-selected':sim.engine === engine})));
  const form = el('div','formbox uo-np-form',
    el('div','formgrid',
      select('field', options.fields, fieldOption?.value, c.chooseField),
      select('specialty', fieldOption?.specialties ?? [], specialtyOption?.value, c.anySpecialty),
      sim.engine === 'career' && [
        select('stage', options.stage, answers.stage),
        select('qualification', options.qualification, answers.qualification),
        askExperience
          ? select('experience', options.experience, answers.experience)
          : el('label',null,c.dimensions.experience,el('span','note',c.noExperience))
      ]),
    sim.engine === 'career' && el('fieldset','uo-np-goals',
      el('legend',null,c.dimensions.goal),
      el('div','goals', options.goal.map(g =>
        check(say(g), sim.goals.some(x => !!findOption([g], x)), value =>
          set({goals:value ? [...sim.goals,g.value] : sim.goals.filter(x => !findOption([g], x))}))))),
    check(c.drafts, sim.drafts, drafts => set({drafts}), 'uo-np-drafts'));
  const comparisons = el('div','uo-np-columns',(['ar','en'] as const).map(lang =>
    el('div','uo-np-column',
      el('h3',null,lang === 'ar' ? c.arabic : c.english),
      el('div','uo-np-result',NetworkResult({network,result,answers,locale:lang,preview:sim.drafts})))));
  const explanation = el('div','uo-np-why',
    el('h3',null,c.why),
    el('p',null,el('strong',null,c.shown+': '),result.rec
      ? result.rec.id+' ('+c.statuses[result.rec.status]+') — '+c.levelNames[result.level]+' — '+c.score+' '+result.score
      : c.levelNames.none),
    result.rec && el('p',null,el('strong',null,c.matched+': '),
      result.matched.map(m => c.dimensions[m]).join(c.listSeparator) || c.noneMatched),
    el('h4',null,c.candidates),
    CandidateRows({candidates:shownCandidates}),
    result.candidates.length > shownCandidates.length && el('p','note',
      fill(c.otherCandidates, {n:result.candidates.length - shownCandidates.length})),
    el('h4',null,c.addonCandidates),
    CandidateRows({candidates:result.addonCandidates, beyond, max:network.settings.maxAddons}));
  return [el('h2',{id:'np-simulator'},c.simulator), el('p','note',c.simulatorNote),
    tabs, form, comparisons, explanation];
}

function recommendationList(network: CareerNetwork, previewRecommendation: (rec:Recommendation) => void) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  const input = el('input',{type:'search',placeholder:c.filter,'aria-label':c.filter});
  const counter = el('span','note');
  const list = table([...c.columns, el('span','sr-only',c.preview)], []);
  const body = list.querySelector('tbody')!;
  function listed(query:string) {
    const words = nameKey(query).split(/\s+/).filter(Boolean);
    if (!words.length) return network.recommendations;
    return network.recommendations.filter((rec) => {
      const text = nameKey(
        [rec.id, rec.title.ar, rec.title.en, ...Object.values(rec.conditions).flat()].join(' ')
      );
      return words.every((w) => text.includes(w));
    });
  }
  function draw() {
    const matches = listed(input.value);
    counter.textContent = fill(c.filtered,{n:matches.length,total:network.recommendations.length});
    body.replaceChildren(...matches.map(rec => {
      const conditions = DIMENSIONS.filter((d) => rec.conditions[d].length).map(
        (d) => `${c.dimensions[d]}: ${rec.conditions[d].join(c.listSeparator)}`
      );
      const products = rec.points.reduce((n, p) => n + p.productIds.length, 0);
      const missing = unsourcedParts(rec);
      const cited = recommendationEvidence(rec).length;
      return el('tr', {'data-status':rec.status},
        el('td',null,rec.id),
        el('td',null,c.statuses[rec.status]),
        el('td',null,engineName(rec, c.engineNames)),
        el('td',null,
          el('span',{lang:'ar',dir:'rtl'},conditions.join(' — ') || c.any),
          el('span',{class:'uo-np-title',lang:'ar',dir:'rtl'},rec.title.ar),
          rec.notes && el('span',{class:'uo-np-notes',lang:'ar',dir:'rtl'},rec.notes)),
        el('td',null,rec.points.length),
        el('td',null,products),
        el('td',missing ? 'uo-np-missing' : null, missing ? fill(c.evidenceMissing, { cited, missing }) : cited),
        el('td',null,button(c.preview, () => previewRecommendation(rec))));
    }));
  }
  input.oninput = draw;
  draw();
  return el('section',{class:'uo-np-block','aria-labelledby':'np-all'},
    el('h2',{id:'np-all'},c.all), el('div','uo-np-filter',input,counter), list);
}

function renderNetwork(network: CareerNetwork, body: HTMLElement, metadata: HTMLElement) {
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  const options = finderOptions(network);
  const simulator = el('section',{class:'uo-np-block','aria-labelledby':'np-simulator'});
  function setSim(sim: Simulation) {
    const controls = 'input,button,select';
    const focus = Array.from(simulator.querySelectorAll(controls)).indexOf(document.activeElement!);
    simulator.replaceChildren(...renderSimulation(network,sim,setSim));
    if (focus >= 0) simulator.querySelectorAll<HTMLElement>(controls)[focus]?.focus({preventScroll:true});
  }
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
    simulator.scrollIntoView({ behavior: 'smooth', block: 'start' });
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
    simulator.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const counts = {
    published: network.recommendations.filter((r) => r.status === 'published').length,
    drafts: network.recommendations.filter((r) => r.status === 'draft').length,
    stopped: network.recommendations.filter((r) => r.status === 'stopped').length,
    points: network.recommendations.reduce((n, r) => n + r.points.length, 0),
    evidence: network.evidence.length,
  };
  setSim(START);
  const problems = el('div',null);
  const summary = el('div',null,
    el('p',null,el('strong',null,c.read+': '),
      el('span',{dir:'ltr'},new Date().toLocaleTimeString('en-GB'))),
    el('p',null,fill(c.counts,counts)));
  function updateProblems(values:Problem[]) {
    problems.replaceChildren(el('h2',null,c.problems+' ('+values.length+')'), problemList(values));
  }
  updateProblems(network.problems);
  metadata.replaceChildren(summary);
  body.replaceChildren(problems, CoverageOverview({network}), OptionEffects({network}),
    ExampleComparisons({network,onTry:tryExample}), simulator,
    recommendationList(network,previewRecommendation));
  void storeProblems(network).then(store => {
    if (store.consultation) summary.append(el('p',null,fill(c.consultation,{name:store.consultation.name})));
    updateProblems([...network.problems,...store.problems]);
  });
}

/** Partial sheet reads (including drafts and data diagnostics) belong here only. */
export function init() {
  const body = document.querySelector<HTMLElement>('[data-np-body]');
  const refresh = document.querySelector<HTMLButtonElement>('[data-np-refresh]');
  const metadata = document.querySelector<HTMLElement>('[data-np-read]');
  if (!body || !refresh || !metadata) return;
  document.querySelector('[data-np-sheet]')!.textContent = networkSheetId();
  const c = useCopy<PreviewCopy>('uoctc.network.preview');
  const read = async () => {
    refresh.disabled = true;
    if (metadata.hasChildNodes()) refresh.textContent = c.refreshing;
    try {
      const network = await loadCareerNetwork(true);
      renderNetwork(network, body, metadata);
    } catch (error) {
      if (!(error instanceof SheetReadError)) throw error;
      if (!metadata.hasChildNodes()) {
        body.replaceChildren(el('p',{class:'uo-np-failed','data-kind':error.kind},c.unreachable));
      }
    } finally {
      refresh.disabled = false;
      refresh.textContent = c.refresh;
    }
  };
  refresh.onclick = read;
  void read();
}
