import { taxonomy } from '../data/site';
import { themeText } from '../i18n';
import { coverOf } from './match';
import {
  nameKey,
  visibleChoices,
  visibleFields,
  type Bi,
  type CareerNetwork,
  type Engine,
  type ListName,
} from './model';

/*
 * The options of the two finders. They come from the network's sheet («القوائم», «المجالات»,
 * «التخصصات»); until it loads, or when it cannot be read, the questions keep the options the
 * page always had, so the form never shows empty.
 *
 * With «hide_uncovered» (the default), a finder offers a field only when advice is written for
 * the whole field, and a specialty only when advice is written for it, both for every visitor
 * of that finder (see `coverOf`): no choice a visitor can make leads to advice wider than it.
 */

export interface FinderOption {
  /** The Arabic name: what the page stores and the matching compares. */
  value: string;
  label: Bi;
  /** For a stage: the experience question is skipped. */
  noExperience?: boolean;
}

export interface FinderField extends FinderOption {
  specialties: FinderOption[];
}

export type FinderOptions = Record<ListName, FinderOption[]> & { fields: FinderField[] };

/** A text in both languages from the theme's own files, as the sheet gives its names. */
const both = (key: string): Bi => ({ ar: themeText('ar', key), en: themeText('en', key) });

/**
 * The page's own options, in the order of `uoctc.finder.options.<list>.<i>` in the locale files.
 * Each is the Arabic name the page stores and the sheet's lists match on; what the visitor reads
 * is the label from the files (a test checks that the Arabic file gives these same names).
 */
export const OWN_CHOICES: Record<ListName, string[]> = {
  stage: ['طالب', 'حديث التخرج', 'باحث عن عمل', 'موظف', 'مدير أو قيادي', 'أعمل لحسابي الخاص'],
  qualification: ['الثانوية العامة', 'الدبلوم', 'البكالوريوس', 'الدراسات العليا'],
  experience: ['بدون خبرة', 'أقل من 3 سنوات', 'من 3 إلى 5 سنوات', 'من 6 إلى 10 سنوات', 'أكثر من 10 سنوات'],
  goal: [
    'الحصول على شهادة احترافية',
    'تطوير مهاراتي المهنية',
    'التقدم الوظيفي',
    'الاستعداد لسوق العمل',
    'تطوير مهاراتي القيادية',
    'تغيير مساري المهني',
    'استكشاف فرص التطوير',
  ],
};

/** The stages for which the experience question is skipped. */
const NO_EXPERIENCE = new Set(['طالب', 'حديث التخرج']);

const ownList = (list: ListName): FinderOption[] =>
  OWN_CHOICES[list].map((value, i) => ({
    value,
    label: both(`uoctc.finder.options.${list}.${i}`),
    noExperience: list === 'stage' && NO_EXPERIENCE.has(value),
  }));

/** The page's own options, in Arabic and English. */
export const FALLBACK_OPTIONS: FinderOptions = {
  stage: ownList('stage'),
  qualification: ownList('qualification'),
  experience: ownList('experience'),
  goal: ownList('goal'),
  // The training taxonomy: its store names, shown as `uoctc.taxonomy.fields.*` in the files.
  fields: taxonomy.map((f, i) => ({
    value: f.name,
    label: both(`uoctc.taxonomy.fields.${i}.name`),
    noExperience: false,
    specialties: f.specialties.map((s, j) => ({
      value: s,
      label: both(`uoctc.taxonomy.fields.${i}.specialties.${j}`),
      noExperience: false,
    })),
  })),
};

/** The finders' options from the network, or the page's own while it has none. */
export function finderOptions(network: CareerNetwork | undefined, engine?: Engine): FinderOptions {
  if (!network) return FALLBACK_OPTIONS;
  const choices = (list: ListName) => {
    const items = visibleChoices(network, list).map((c) => ({
      value: c.name.ar,
      label: c.name,
      noExperience: c.noExperience,
    }));
    return items.length ? items : FALLBACK_OPTIONS[list];
  };
  const gate = network.settings.hideUncovered && engine ? engine : undefined;
  const all = visibleFields(network);
  const covered = gate
    ? all
        .filter((f) => coverOf(network, gate, f.name.ar))
        .map((f) => ({ ...f, specialties: f.specialties.filter((s) => coverOf(network, gate, f.name.ar, s.name.ar)) }))
    : all;
  // A sheet with no advice for any field yet keeps every field, so the finder still answers.
  const fields = (covered.length ? covered : all).map((f) => ({
    value: f.name.ar,
    label: f.name,
    specialties: f.specialties.map((s) => ({ value: s.name.ar, label: s.name })),
  }));
  return {
    stage: choices('stage'),
    qualification: choices('qualification'),
    experience: choices('experience'),
    goal: choices('goal'),
    fields: fields.length ? fields : FALLBACK_OPTIONS.fields,
  };
}

/** The option a stored value stands for, read the way a person reads it. */
export function findOption<T extends FinderOption>(options: T[], value: string | undefined) {
  if (!value) return undefined;
  const key = nameKey(value);
  return options.find((o) => nameKey(o.value) === key);
}
