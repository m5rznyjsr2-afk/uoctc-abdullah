import { fill, forwardArrow, locale, useCopy, useTaxonomyNames } from './i18n';
import { taxonomy } from './data/site';
import { loadCareerNetwork, renderAnswer } from './careerNetwork/NetworkResult';
import { type Answers } from './careerNetwork/match';
import { pick, type CareerNetwork, type Engine } from './careerNetwork/model';
import { finderOptions, findOption, type FinderOption } from './careerNetwork/options';
import {
  LANGUAGE_TAGS, TYPE_TAGS, categorySources, fieldRestSources, loadCategories, loadPrograms,
  mapStoreCatalog, programSources, restOfField, tagFrom, type Product,
} from './storeCatalog';

interface TrainingCopy {
  title: string;
  lead: string;
  programs: string;
  ways: string;
  careerTab: string;
  specialtyTab: string;
  steps: string[];
  stage: string;
  qualification: string;
  field: string;
  specialty: string;
  experience: string;
  chooseField: string;
  chooseSpecialty: string;
  optional: string;
  fieldFirst: string;
  back: string;
  next: string;
  recommend: string;
  needGoal: string;
  needGoalNote: string;
  showResult: string;
}

interface CatalogCopy {
  field: string;
  chooseField: string;
  specialty: string;
  allSpecialties: string;
  language: string;
  allLanguages: string;
  type: string;
  allPrograms: string;
  reset: string;
  /** With `{{field}}`, filled through `fill`. */
  fieldPrograms: string;
  /** With `{{field}}`. */
  otherPrograms: string;
  more: string;
  loading: string;
  failed: string;
  /** The store has no «الدورات التدريبية» category: nothing to list, and nothing failed. */
  unavailable: string;
  details: string;
  none: string;
  /** The names of LANGUAGE_TAGS, in their order. */
  languageTags: string[];
  /** The names of TYPE_TAGS, in their order. */
  typeTags: string[];
}

function select(panel: HTMLElement, name: string) {
  return panel.querySelector<HTMLSelectElement>('select[name="' + name + '"]')!;
}

function element(tag: string, text = '', className = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

/** Keep answers by Arabic name when a sheet replaces the built-in choices. */
function choices(box: HTMLSelectElement, items: FinderOption[], placeholder?: string, value = box.value) {
  const selected = findOption(items, value);
  box.replaceChildren(...items.map(o => new Option(pick(o.label, locale), o.value)));
  if (placeholder !== undefined) box.prepend(new Option(placeholder, ''));
  box.value = selected?.value ?? (placeholder === undefined ? items[0]?.value ?? '' : '');
}

function finders(root: HTMLElement) {
  const c = useCopy<TrainingCopy>('uoctc.training');
  const career = root.querySelector<HTMLElement>('#careerPanel')!;
  const specialty = root.querySelector<HTMLElement>('#specialtyPanel')!;
  const stage = select(career, 'stage');
  const qualification = select(career, 'qualification');
  const experience = select(career, 'experience');
  const goals = career.querySelector<HTMLElement>('.goals')!;
  const back = career.querySelector<HTMLButtonElement>('[data-back]')!;
  const next = career.querySelector<HTMLButtonElement>('[data-next]')!;
  const engines: Engine[] = ['career', 'specialty'];
  const panels = { career, specialty };
  const answers: Partial<Record<Engine, Answers>> = {};
  let step = 0;
  let network: CareerNetwork | undefined;
  let isError = false;
  let pending = false;
  let options = finderOptions(undefined);
  let fields = { career: options.fields, specialty: options.fields };

  function result(engine: Engine, scroll = false) {
    const target = panels[engine].querySelector<HTMLElement>('.result')!;
    renderAnswer(target, { engine, answers: answers[engine] ?? null, network, isError });
    if (scroll) target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function specialties(engine: Engine, value = '') {
    const field = findOption(fields[engine], select(panels[engine], 'field').value);
    const box = select(panels[engine], 'specialty');
    const hint = engine === 'career' ? c.optional : c.fieldFirst;
    box.disabled = !field;
    choices(box, field?.specialties ?? [], field ? c.chooseSpecialty : hint, value);
  }

  function showExperience() {
    experience.parentElement!.hidden = !!findOption(options.stage, stage.value)?.noExperience;
  }

  const checkedGoals = () => Array.from(
    goals.querySelectorAll<HTMLInputElement>('input:checked'), input => input.value
  );

  function populate() {
    options = finderOptions(network, 'career');
    fields = { career: options.fields, specialty: finderOptions(network, 'specialty').fields };
    choices(stage, options.stage);
    choices(qualification, options.qualification);
    choices(experience, options.experience);
    showExperience();
    const selected = checkedGoals();
    goals.replaceChildren(...options.goal.map(goal => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'goal';
      input.value = goal.value;
      input.checked = selected.some(value => findOption([goal], value));
      label.append(input, pick(goal.label, locale));
      return label;
    }));
    for (const engine of engines) {
      const panel = panels[engine];
      choices(select(panel, 'field'), fields[engine], c.chooseField);
      specialties(engine, select(panel, 'specialty').value);
      if (answers[engine]) result(engine);
    }
  }

  async function requestNetwork() {
    if (network || pending) return;
    pending = true;
    isError = false;
    try {
      network = await loadCareerNetwork();
    } catch {
      isError = true;
    } finally {
      pending = false;
    }
    populate();
  }

  function open(active?: Engine) {
    for (const engine of engines) {
      panels[engine].hidden = active !== engine;
      root.querySelector('#' + engine + 'Tab')!.setAttribute('aria-selected', String(active === engine));
    }
    if (active) void requestNetwork();
  }

  function goTo(index: number) {
    step = index;
    back.hidden = step === 0;
    next.textContent = (step === 2 ? c.recommend : c.next) + ' ' + forwardArrow(locale);
    career.querySelector('.step-label')!.textContent = c.steps[step];
    career.querySelectorAll<HTMLElement>('[data-step]').forEach(node => {
      node.hidden = Number(node.dataset.step) !== step;
    });
    delete answers.career;
    result('career');
  }

  for (const engine of engines) {
    const panel = panels[engine];
    root.querySelector('#' + engine + 'Tab')!.addEventListener('click', () => {
      open(panel.hidden ? engine : undefined);
    });
    select(panel, 'field').addEventListener('change', () => specialties(engine));
  }

  stage.addEventListener('change', showExperience);
  back.addEventListener('click', () => goTo(Math.max(0, step - 1)));
  next.addEventListener('click', () => {
    const field = select(career, 'field');
    if (step === 1 && !field.value) return field.focus();
    if (step < 2) return goTo(step + 1);
    const goals = checkedGoals();
    if (!goals.length) {
      delete answers.career;
      career.querySelector('.result')!.replaceChildren(
        element('h3', c.needGoal), element('p', c.needGoalNote, 'note')
      );
      return;
    }
    answers.career = {
      stage: stage.value,
      qualification: qualification.value,
      field: field.value || undefined,
      specialty: select(career, 'specialty').value || undefined,
      experience: experience.parentElement!.hidden ? undefined : experience.value,
      goals,
    };
    result('career', true);
  });
  specialty.addEventListener('change', () => {
    delete answers.specialty;
    result('specialty');
  });
  specialty.querySelector('[data-result]')!.addEventListener('click', () => {
    const field = select(specialty, 'field');
    if (!field.value) return field.focus();
    answers.specialty = { field: field.value, specialty: select(specialty, 'specialty').value || undefined };
    result('specialty', true);
  });

  function applyLink() {
    if (!root.isConnected) return;
    const route = location.hash.match(/^#\/training(?:\?([^#]*))?(?:#(.*))?$/);
    const search = new URLSearchParams(route ? route[1] : location.search);
    const mode = search.get('mode');
    if (mode === 'specialty') {
      const index = search.get('field');
      const preset = index ? taxonomy[Number(index)] : undefined;
      const specialization = search.get('specialty') ?? '';
      if (preset) {
        choices(select(specialty, 'field'), fields.specialty, c.chooseField, preset.name);
        specialties('specialty', preset.specialties.includes(specialization) ? specialization : '');
      }
      open('specialty');
    } else if (mode === 'career' || location.hash === '#navigator' || route?.[2] === 'navigator') {
      open('career');
    }
  }

  populate();
  applyLink();
  window.addEventListener('hashchange', applyLink);
}

const PAGE_SIZE = 20;

function programRow(product: Product, copy: CatalogCopy) {
  const row = element('article', '', 'program-row');
  const text = element('div');
  text.append(element('h3', product.name));
  const note = [tagFrom(product, LANGUAGE_TAGS), tagFrom(product, TYPE_TAGS)].filter(Boolean).join(' ');
  if (note) text.append(element('p', note, 'note'));
  const link = document.createElement('a');
  link.className = 'btn';
  link.href = product.url;
  link.textContent = copy.details + ' ' + forwardArrow(locale);
  row.append(text, link);
  return row;
}

function catalog(root: HTMLElement) {
  const c = useCopy<CatalogCopy>('uoctc.catalog');
  const names = useTaxonomyNames();
  const field = select(root, 'field');
  const specialty = select(root, 'specialty');
  const language = select(root, 'language');
  const type = select(root, 'type');
  const tools = root.querySelector<HTMLElement>('.program-tools')!;
  const meta = root.querySelector<HTMLElement>('.catalog-meta span')!;
  const [first, rest] = root.querySelectorAll<HTMLElement>('.catalog-list');
  const heading = root.querySelector<HTMLElement>('.catalog-subhead')!;
  const more = root.querySelector<HTMLElement>('.catalog-more')!;
  let limit = PAGE_SIZE;
  let revision = 0;
  let own: Product[] = [];
  let others: Product[] = [];
  const index = () => field.value === '' ? null : Number(field.value);
  const fieldName = () => field.value ? names[Number(field.value)]?.name ?? '' : '';

  function message(text: string, busy = false) {
    first.hidden = false;
    first.setAttribute('aria-busy', String(busy));
    const state = element('div', '', 'catalog-state');
    state.append(element('p', text));
    first.replaceChildren(state);
    heading.hidden = rest.hidden = more.hidden = true;
  }

  function draw() {
    const shown = own.slice(0, limit);
    const remaining = others.slice(0, limit - shown.length);
    if (!shown.length && !remaining.length) return message(c.none);
    first.setAttribute('aria-busy', 'false');
    first.hidden = !shown.length;
    first.replaceChildren(...shown.map(p => programRow(p, c)));
    heading.hidden = rest.hidden = !remaining.length;
    heading.textContent = fill(shown.length ? c.otherPrograms : c.fieldPrograms, { field: fieldName() });
    rest.replaceChildren(...remaining.map(p => programRow(p, c)));
    more.hidden = own.length + others.length <= limit;
  }

  function tags(items: Product[]) {
    const showLanguage = items.some(p => tagFrom(p, LANGUAGE_TAGS));
    const showType = items.some(p => tagFrom(p, TYPE_TAGS));
    language.parentElement!.hidden = !showLanguage;
    type.parentElement!.hidden = !showType;
    tools.classList.toggle('uo-program-tools--two', !showLanguage && !showType);
  }

  async function update() {
    const run = ++revision;
    limit = PAGE_SIZE;
    const i = index();
    const name = specialty.value ? specialty.selectedOptions[0].textContent : '';
    meta.textContent = name || fieldName() || c.allPrograms;
    message(c.loading, true);
    try {
      const map = mapStoreCatalog(await loadCategories());
      if (run !== revision) return;
      if (!map) return message(c.unavailable);
      const all = loadPrograms(programSources(map, null, ''));
      void all.then(tags, () => {});
      const [programs, fieldPrograms, certificates] = await Promise.all([
        i === null ? all : loadPrograms(programSources(map, i, specialty.value)),
        loadPrograms(fieldRestSources(map, i, specialty.value)).catch(() => []),
        // Without a field, only courses appear in the training list.
        loadPrograms(categorySources(i === null ? map.certificates : undefined)).catch(() => []),
      ]);
      if (run !== revision) return;
      const leaveOut = new Set(certificates.map(p => String(p.id)));
      const matches = (p: Product) =>
        !leaveOut.has(String(p.id)) &&
        (!language.value || tagFrom(p, LANGUAGE_TAGS) === language.value) &&
        (!type.value || tagFrom(p, TYPE_TAGS) === type.value);
      own = programs.filter(matches);
      others = restOfField(programs, fieldPrograms).filter(matches);
      draw();
    } catch {
      if (run === revision) message(c.failed);
    }
  }

  function refreshSpecialties() {
    const i = index();
    specialty.disabled = i === null;
    specialty.replaceChildren(new Option(c.allSpecialties, ''));
    if (i === null) return;
    taxonomy[i]?.specialties.forEach((name, j) => {
      specialty.add(new Option(names[i]?.specialties[j] ?? name, name));
    });
  }

  LANGUAGE_TAGS.forEach((tag, i) => language.add(new Option(c.languageTags[i] ?? tag, tag)));
  TYPE_TAGS.forEach((tag, i) => type.add(new Option(c.typeTags[i] ?? tag, tag)));
  field.addEventListener('change', refreshSpecialties);
  tools.addEventListener('change', update);
  root.querySelector('.catalog-reset')!.addEventListener('click', () => {
    field.value = language.value = type.value = '';
    refreshSpecialties();
    void update();
  });
  more.querySelector('button')!.addEventListener('click', () => {
    limit += PAGE_SIZE;
    draw();
  });
  void update();
}

export function init() {
  const root = document.querySelector<HTMLElement>('[data-site-page="training"] #navigator');
  if (!root) return;
  finders(root);
  catalog(root.querySelector<HTMLElement>('#programs')!);
}
