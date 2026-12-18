import {
  LIST_NAMES_ORDER,
  findField,
  findSpecialty,
  nameKey,
  pick,
  type CareerNetwork,
  type Dimension,
  type Engine,
  type PointKind,
  type Recommendation,
  type RecommendationPoint,
  type YearsRange,
} from './model';

/*
 * Which recommendation a visitor sees.
 *
 * A recommendation can be shown when it is published (drafts too on the preview page), it is
 * meant for this engine, every condition the merchant wrote matches the visitor's choice, and its
 * «لماذا تناسبه» cites evidence (the preview page shows it without, marked). A condition left
 * empty accepts any choice. A condition on something the visitor was not asked
 * (the specialty engine asks no stage or goal; a student is not asked about experience) cannot
 * match: the visitor is never assumed to have what they did not say.
 *
 * Among those, the most specific wins. The weights are tiers, so a matched specialty always
 * outweighs everything below it: specialty, then field, then goal, then stage and experience,
 * then qualification. On equal weight the higher «الأولوية» wins, then the earlier row.
 *
 * What the visitor is told depends on how close the winner is:
 *   exact   — written for their specialty (or their field, when they gave no specialty);
 *   field   — their specialty has none, so the field's general advice stands in;
 *   general — neither has one, so advice without a field or specialty stands in;
 *   none    — nothing fits at all.
 *
 * Only «أساسية» recommendations compete for that place. Under a specialty's own advice the
 * field's best advice follows as a second section, and every «تكميلية» recommendation whose
 * conditions match (a stage, a goal) adds a section of its own, up to «max_addons».
 *
 * A point can have conditions of its own (stage, qualification, experience, goal): it is shown
 * only to the visitors they match, so two people with the same specialty can read different
 * points. A goal can bring kinds of points to the top («تقديم النقاط»). A certificate the
 * visitor's qualification cannot lead to (its «سنوات الخبرة المطلوبة» name neither that
 * qualification nor «*») is not offered to them at all.
 */

export const WEIGHTS: Record<Dimension, number> = {
  specialty: 64,
  field: 32,
  goal: 8,
  stage: 2,
  experience: 2,
  qualification: 1,
};

const DIMENSIONS = Object.keys(WEIGHTS) as Dimension[];

/** The visitor's choices, as the sheet's Arabic names. Experience is left out when not asked. */
export interface Answers {
  field?: string;
  specialty?: string;
  stage?: string;
  qualification?: string;
  experience?: string;
  goals?: string[];
}

export type MatchLevel = 'exact' | 'field' | 'general' | 'none';

export type BlockReason = 'draft' | 'stopped' | 'engine' | 'unstated' | 'mismatch' | 'unsourced';

export interface Candidate {
  rec: Recommendation;
  eligible: boolean;
  score: number;
  /** The conditions written on the recommendation that the visitor's choices matched. */
  matched: Dimension[];
  /** Why it cannot be shown, for the preview page. */
  blocked?: { reason: BlockReason; dimension?: Dimension };
}

export interface MatchResult {
  level: MatchLevel;
  rec?: Recommendation;
  score: number;
  matched: Dimension[];
  /** Under a specialty's own advice: the best advice written for the whole field. */
  field?: Recommendation;
  /** The «تكميلية» recommendations shown under the advice, best first. */
  addons: Recommendation[];
  /** Every «أساسية» recommendation, the ones that can be shown first, best first. */
  candidates: Candidate[];
  /** Every «تكميلية» recommendation, the same way. */
  addonCandidates: Candidate[];
}

export interface MatchOptions {
  /** Drafts count as published: the preview page. */
  drafts?: boolean;
  /** A recommendation whose «لماذا تناسبه» cites no evidence can still win: the preview page. */
  unsourced?: boolean;
}

function visitorValues(answers: Answers, dimension: Dimension): string[] {
  const values =
    dimension === 'goal' ? (answers.goals ?? []) : [answers[dimension as Exclude<Dimension, 'goal'>]];
  return values.filter((v): v is string => !!v).map(nameKey);
}

/** How one recommendation fares against the visitor's choices. */
export function evaluate(
  rec: Recommendation,
  engine: Engine,
  answers: Answers,
  options: MatchOptions = {}
): Candidate {
  const base = { rec, eligible: false, score: 0, matched: [] as Dimension[] };
  if (rec.status === 'stopped') return { ...base, blocked: { reason: 'stopped' } };
  if (rec.status === 'draft' && !options.drafts) return { ...base, blocked: { reason: 'draft' } };
  if (!rec.engines.includes(engine)) return { ...base, blocked: { reason: 'engine' } };
  let score = 0;
  const matched: Dimension[] = [];
  for (const dimension of DIMENSIONS) {
    const wanted = rec.conditions[dimension];
    if (!wanted.length) continue;
    const given = visitorValues(answers, dimension);
    if (!given.length) return { ...base, blocked: { reason: 'unstated', dimension } };
    if (!wanted.some((w) => given.includes(nameKey(w))))
      return { ...base, blocked: { reason: 'mismatch', dimension } };
    score += WEIGHTS[dimension];
    matched.push(dimension);
  }
  // Checked after the conditions, so the preview page names a mismatch before a missing source.
  if (!rec.sourced && !options.unsourced) return { ...base, blocked: { reason: 'unsourced' } };
  return { rec, eligible: true, score, matched };
}

function levelOf(rec: Recommendation, answers: Answers): MatchLevel {
  if (rec.conditions.specialty.length) return 'exact';
  if (rec.conditions.field.length) return answers.specialty ? 'field' : 'exact';
  return answers.field || answers.specialty ? 'general' : 'exact';
}

const byFit = (a: Candidate, b: Candidate) =>
  Number(b.eligible) - Number(a.eligible) ||
  b.score - a.score ||
  b.rec.priority - a.rec.priority ||
  a.rec.row - b.rec.row;

/** Advice written for a whole field: a field and no specialty. */
const isFieldAdvice = (rec: Recommendation) => rec.conditions.field.length > 0 && !rec.conditions.specialty.length;

/** The recommendation for the visitor's choices in one engine, how close it is, and what follows it. */
export function matchRecommendation(
  network: CareerNetwork,
  engine: Engine,
  answers: Answers,
  options: MatchOptions = {}
): MatchResult {
  const all = network.recommendations.map((rec) => evaluate(rec, engine, answers, options));
  const candidates = all.filter((x) => x.rec.kind === 'main').sort(byFit);
  const addonCandidates = all.filter((x) => x.rec.kind === 'addon').sort(byFit);
  const addons = addonCandidates
    .filter((x) => x.eligible)
    .slice(0, network.settings.maxAddons)
    .map((x) => x.rec);
  const best = candidates[0]?.eligible ? candidates[0] : undefined;
  if (!best) return { level: 'none', score: 0, matched: [], addons, candidates, addonCandidates };
  const field = best.rec.conditions.specialty.length
    ? candidates.find((x) => x.eligible && isFieldAdvice(x.rec))?.rec
    : undefined;
  return {
    level: levelOf(best.rec, answers),
    rec: best.rec,
    score: best.score,
    matched: best.matched,
    field,
    addons,
    candidates,
    addonCandidates,
  };
}

/** The certificate whose requirement a point applies, when it has one the visitor can be measured against. */
function measuredCertificate(point: RecommendationPoint) {
  if (point.kind !== 'certificate' && point.kind !== 'course') return undefined;
  const certificate = point.certificate;
  if (!certificate?.requiredYears || !certificate.eligibilityEvidence.length) return undefined;
  return { certificate, years: certificate.requiredYears };
}

/** The visitor's stage as the sheet lists it. */
function stageChoice(network: CareerNetwork, answers: Answers) {
  return answers.stage ? network.lists.stage.find((c) => c.key === nameKey(answers.stage!)) : undefined;
}

/**
 * A certificate the visitor's qualification cannot lead to: its «سنوات الخبرة المطلوبة» name
 * qualifications, but neither theirs nor «*» (an engineer grade, for a diploma holder). Before
 * graduation («قبل التخرج») none is closed: the qualification held is not the one studied for,
 * and every certificate that asks for one is for later.
 */
export function closedToQualification(
  point: RecommendationPoint,
  answers: Answers,
  network?: CareerNetwork
): boolean {
  const measured = measuredCertificate(point);
  if (!measured || !answers.qualification) return false;
  if (network && stageChoice(network, answers)?.beforeGraduation) return false;
  return !measured.years.has('*') && !measured.years.has(nameKey(answers.qualification));
}

/**
 * Whether a point is for the visitor: its own conditions match their choices (a condition they
 * were not asked hides it), and its certificate is open to their qualification.
 */
export function pointVisible(point: RecommendationPoint, answers: Answers, network?: CareerNetwork): boolean {
  if (closedToQualification(point, answers, network)) return false;
  return LIST_NAMES_ORDER.every((list) => {
    const wanted = point.conditions[list];
    if (!wanted.length) return true;
    const given = visitorValues(answers, list);
    return wanted.some((w) => given.includes(nameKey(w)));
  });
}

/** The kinds of points the visitor's goals bring to the top, in the goals' order. */
export function promotedKinds(network: CareerNetwork, answers: Answers): PointKind[] {
  const out: PointKind[] = [];
  for (const goal of answers.goals ?? []) {
    const option = network.lists.goal.find((c) => c.key === nameKey(goal));
    for (const kind of option?.promotes ?? []) if (!out.includes(kind)) out.push(kind);
  }
  return out;
}

/**
 * The points of a section the visitor's choices let through: a requirement («شرط») first, as a
 * condition of what follows it, then the kinds their goals bring to the top, then the rest, each
 * group in the sheet's order. A goal brings up only what can serve the visitor now: a course or
 * certificate that is for later for them («خيار لاحق») keeps its place among the rest, so that a
 * certificate they cannot take yet is not shown above the courses that serve them now.
 */
export function orderedPoints(
  network: CareerNetwork,
  points: RecommendationPoint[],
  answers: Answers
): RecommendationPoint[] {
  const promoted = promotedKinds(network, answers);
  const rank = (p: RecommendationPoint) => {
    if (p.need === 'required') return -1;
    const i = promoted.indexOf(p.kind);
    if (i < 0 || timingOf(network, p, answers) === 'later') return promoted.length;
    return i;
  };
  return points
    .filter((p) => pointVisible(p, answers, network))
    .map((point, i) => ({ point, i }))
    .sort((a, b) => rank(a.point) - rank(b.point) || a.i - b.i)
    .map((x) => x.point);
}

export type SectionRole = 'main' | 'field' | 'addon';

export interface ResultSection {
  rec: Recommendation;
  role: SectionRole;
  /** The points shown, in order. */
  points: RecommendationPoint[];
}

/** The library item a point stands for, to tell two sections' points apart. */
const itemOf = (p: RecommendationPoint) =>
  p.certificate ? `certificate:${p.certificate.key}` : p.skill ? `skill:${p.skill.key}` : undefined;

/**
 * What a result shows, section by section: the advice, the field's advice, then the add-ons.
 * A point naming a skill or certificate an earlier section already gives is left out of the later
 * one; a section left without points is not shown. Off the preview page, points without
 * evidence are left out.
 */
export function resultSections(
  network: CareerNetwork,
  result: MatchResult,
  answers: Answers,
  preview = false
): ResultSection[] {
  const sections: ResultSection[] = [];
  const given = new Set<string>();
  const add = (rec: Recommendation, role: SectionRole) => {
    const points = orderedPoints(network, rec.points, answers).filter((p) => {
      if (!preview && !p.sourced) return false;
      const item = itemOf(p);
      return role === 'main' || !item || !given.has(item);
    });
    for (const p of points) {
      const item = itemOf(p);
      if (item) given.add(item);
    }
    if (role === 'main' || points.length) sections.push({ rec, role, points });
  };
  if (result.rec) add(result.rec, 'main');
  if (result.field) add(result.field, 'field');
  for (const rec of result.addons) add(rec, 'addon');
  return sections;
}

export type TimingVerdict = 'now' | 'later' | 'check';

/**
 * The years of experience the visitor's choices stand for: none for a stage that is not asked
 * about experience (a student); undefined when experience was not asked or its option has no years.
 */
export function experienceYears(network: CareerNetwork, answers: Answers): YearsRange | undefined {
  if (stageChoice(network, answers)?.noExperience) return { min: 0, max: 0 };
  if (!answers.experience) return undefined;
  return network.lists.experience.find((c) => c.key === nameKey(answers.experience!))?.years;
}

/**
 * Whether a point's course or certificate serves the visitor now or later: the merchant's
 * «التوقيت» when written; otherwise the certificate's «سنوات الخبرة المطلوبة» for the visitor's
 * qualification against the years their experience stands for: now when they have them, later
 * when they cannot have them yet (or their qualification is not listed), «check» when their range
 * straddles the requirement. Before graduation («قبل التخرج») a certificate that asks for a
 * qualification is for later. Undefined when it cannot be told: the specialty engine asks neither.
 */
export function timingOf(
  network: CareerNetwork,
  point: RecommendationPoint,
  answers: Answers
): TimingVerdict | undefined {
  if (point.timing) return point.timing;
  const measured = measuredCertificate(point);
  if (!measured) return undefined;
  const { years } = measured;
  if (stageChoice(network, answers)?.beforeGraduation && !years.has('*')) return 'later';
  const band = experienceYears(network, answers);
  if (!band) return undefined;
  const qualification = answers.qualification ? nameKey(answers.qualification) : undefined;
  if (!qualification && !years.has('*')) return undefined;
  const required = (qualification ? years.get(qualification) : undefined) ?? years.get('*');
  if (required === undefined) return 'later';
  if (required <= band.min) return 'now';
  if (required > band.max) return 'later';
  return 'check';
}

/**
 * The «أساسية» recommendation that answers every visitor who picks this field, or this specialty
 * of it, in one engine, whatever else they choose: written for it, with no condition on stage,
 * qualification, experience or goal. Undefined when there is none.
 */
export function coverOf(
  network: CareerNetwork,
  engine: Engine,
  field: string,
  specialty?: string,
  options: MatchOptions = {}
): Recommendation | undefined {
  const f = nameKey(field);
  const s = specialty ? nameKey(specialty) : undefined;
  return network.recommendations.find((rec) => {
    if (rec.kind !== 'main' || !rec.engines.includes(engine) || rec.status === 'stopped') return false;
    if (rec.status === 'draft' && !options.drafts) return false;
    if (!rec.sourced && !options.unsourced) return false;
    if (LIST_NAMES_ORDER.some((d) => rec.conditions[d].length)) return false;
    const fields = rec.conditions.field.map(nameKey);
    const specialties = rec.conditions.specialty.map(nameKey);
    if (s) return specialties.includes(s) && (!fields.length || fields.includes(f));
    return !specialties.length && fields.includes(f);
  });
}

/** The visitor's field and specialty as the page's language names them. */
export function answerNames(network: CareerNetwork, answers: Answers, locale: 'ar' | 'en') {
  const field = findField(network, answers.field);
  const specialty = findSpecialty(network, answers.specialty, answers.field);
  const fieldName = field ? pick(field.name, locale) : (answers.field ?? '');
  const specialtyName = specialty ? pick(specialty.name, locale) : (answers.specialty ?? '');
  return { field: fieldName, specialty: specialtyName, choice: specialtyName || fieldName };
}

/** The placeholders the merchant can write in any text: {التخصص}, {المجال}, {الاختيار}. */
export function fillPlaceholders(
  text: string,
  names: { field: string; specialty: string; choice: string }
): string {
  return text
    .replace(/\{\s*(التخصص|specialty)\s*\}/gi, names.specialty || names.field)
    .replace(/\{\s*(المجال|field)\s*\}/gi, names.field)
    .replace(/\{\s*(الاختيار|choice)\s*\}/gi, names.choice);
}

/** The line that tells the visitor the advice is wider than their choice, when it is. */
export function levelNote(
  network: CareerNetwork,
  result: MatchResult,
  answers: Answers,
  locale: 'ar' | 'en'
): string | undefined {
  const names = answerNames(network, answers, locale);
  const { settings } = network;
  if (result.level === 'field') return fillPlaceholders(pick(settings.noteField, locale), names);
  if (result.level === 'general') return fillPlaceholders(pick(settings.noteGeneral, locale), names);
  if (result.level === 'none') return fillPlaceholders(pick(settings.noResult, locale), names);
  return undefined;
}
