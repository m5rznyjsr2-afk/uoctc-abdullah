/**
 * What the preview page shows of the sheet as a whole: which choices each finder offers and the
 * advice behind each, what each stage, qualification, experience and goal option changes in a
 * result, and a result summed up in a line, for examples set side by side.
 */
import {
  closedToQualification,
  coverOf,
  matchRecommendation,
  resultSections,
  timingOf,
  type Answers,
  type MatchResult,
  type ResultSection,
  type SectionRole,
  type TimingVerdict,
} from './match';
import {
  nameKey,
  visibleChoices,
  visibleFields,
  type Bi,
  type CareerNetwork,
  type Engine,
  type ListName,
  type PointKind,
  type Recommendation,
  type YearsRange,
} from './model';

export interface FieldCoverage {
  name: Bi;
  /** The field's own advice: what answers a visitor who picks no specialty. */
  advice?: Recommendation;
  /** Specialties with advice of their own: the finder offers them. */
  covered: number;
  /** Specialties without: the finder leaves them out while «hide_uncovered» is on. */
  uncovered: Bi[];
  total: number;
}

export interface EngineCoverage {
  engine: Engine;
  fields: FieldCoverage[];
  coveredFields: number;
  coveredSpecialties: number;
  totalSpecialties: number;
}

/** Each field a visitor can see, and how much of it has advice of its own in one finder. */
export function engineCoverage(network: CareerNetwork, engine: Engine): EngineCoverage {
  const fields = visibleFields(network).map((f): FieldCoverage => {
    const uncovered = f.specialties.filter((s) => !coverOf(network, engine, f.name.ar, s.name.ar)).map((s) => s.name);
    return {
      name: f.name,
      advice: coverOf(network, engine, f.name.ar),
      covered: f.specialties.length - uncovered.length,
      uncovered,
      total: f.specialties.length,
    };
  });
  return {
    engine,
    fields,
    coveredFields: fields.filter((f) => f.advice).length,
    coveredSpecialties: fields.reduce((n, f) => n + f.covered, 0),
    totalSpecialties: fields.reduce((n, f) => n + f.total, 0),
  };
}

export interface OptionEffect {
  list: ListName;
  name: Bi;
  /** «تكميلية» sections written for it: they join the result under the advice. */
  addons: Recommendation[];
  /** «أساسية» recommendations written for it: they take the place of the specialty's own. */
  recommendations: Recommendation[];
  /** Points that show only to a visitor who picks it. */
  points: number;
  /** For a qualification: certificates whose «سنوات الخبرة المطلوبة», with evidence, name it. */
  certificates: number;
  /** For a qualification: certificates it cannot lead to, left out of a result for it. */
  closes: number;
  /** For a goal: the kinds of points it brings to the top. */
  promotes: PointKind[];
  /** For an option of experience: the years it stands for. */
  years?: YearsRange;
  /** For a stage: experience is not asked; the visitor has not graduated yet. */
  noExperience: boolean;
  beforeGraduation: boolean;
}

/** True when the option changes nothing in any result: a choice offered with no answer behind it. */
export function inert(effect: OptionEffect): boolean {
  return (
    !effect.addons.length &&
    !effect.recommendations.length &&
    !effect.points &&
    !effect.certificates &&
    !effect.closes &&
    !effect.promotes.length &&
    !effect.years &&
    !effect.noExperience &&
    !effect.beforeGraduation
  );
}

/** What each option a visitor can pick changes, list by list, in the sheet's order. */
export function optionEffects(network: CareerNetwork): Record<ListName, OptionEffect[]> {
  const live = network.recommendations.filter((r) => r.status !== 'stopped');
  // Only a requirement with evidence is applied (see `timingOf` and `closedToQualification`).
  const measured = network.certificates.filter((c) => c.requiredYears && c.eligibilityEvidence.length);
  const effects = (list: ListName): OptionEffect[] =>
    visibleChoices(network, list).map((choice) => {
      const names = (values: string[]) => values.some((v) => nameKey(v) === choice.key);
      const written = live.filter((r) => names(r.conditions[list]));
      return {
        list,
        name: choice.name,
        addons: written.filter((r) => r.kind === 'addon'),
        recommendations: written.filter((r) => r.kind === 'main'),
        points: live.reduce((n, r) => n + r.points.filter((p) => names(p.conditions[list])).length, 0),
        certificates: list === 'qualification' ? measured.filter((c) => c.requiredYears!.has(choice.key)).length : 0,
        closes:
          list === 'qualification'
            ? measured.filter((c) => !c.requiredYears!.has('*') && !c.requiredYears!.has(choice.key)).length
            : 0,
        promotes: list === 'goal' ? choice.promotes : [],
        years: list === 'experience' ? choice.years : undefined,
        noExperience: list === 'stage' && choice.noExperience,
        beforeGraduation: list === 'stage' && choice.beforeGraduation,
      };
    });
  return {
    stage: effects('stage'),
    qualification: effects('qualification'),
    experience: effects('experience'),
    goal: effects('goal'),
  };
}

export interface SummaryCertificate {
  name: Bi;
  role: SectionRole;
  need?: 'required' | 'optional';
  timing?: TimingVerdict;
}

export interface ResultSummary {
  result: MatchResult;
  sections: ResultSection[];
  /** The certificates and courses the result names, in reading order, with their timing. */
  certificates: SummaryCertificate[];
  /** Certificates the visitor's qualification cannot lead to, left out of the result. */
  closed: Bi[];
}

/** A result as a visitor would see it, summed up: its sections and what each certificate is for. */
export function resultSummary(network: CareerNetwork, engine: Engine, answers: Answers): ResultSummary {
  const result = matchRecommendation(network, engine, answers);
  const sections = resultSections(network, result, answers);
  const certificates = sections.flatMap((s) =>
    s.points
      .filter((p) => p.certificate)
      .map((p) => ({
        name: p.certificate!.name,
        role: s.role,
        need: p.need,
        timing: timingOf(network, p, answers),
      }))
  );
  const closed: Bi[] = [];
  for (const s of sections)
    for (const p of s.rec.points)
      if (p.certificate && closedToQualification(p, answers, network) && !closed.includes(p.certificate.name))
        closed.push(p.certificate.name);
  return { result, sections, certificates, closed };
}

export interface UntimedItem {
  /** The certificate's name, or the point's own text when it names none of the library. */
  name: Bi;
  /** The recommendations whose points name it, in the sheet's order. */
  recommendations: string[];
  /**
   * What is missing for a result to say «تفيدك الآن» or «خيار لاحق»: the certificate's
   * «سنوات الخبرة المطلوبة», what they rest on («أدلة شرط التقدم»), both, or, for a point that
   * names no certificate of the library, its own «التوقيت».
   */
  missing: 'years' | 'evidence' | 'both' | 'timing';
  /**
   * Where that is written: the certificate's row of «الشهادات», or, for `timing`, the row of
   * «نقاط التوصيات» of the first point that names it. `placeOf` gives the sheet's own place.
   */
  row: number;
  /** Visitors still read the certificate's «شرط التقدم»: it is written and has evidence. */
  eligibility: boolean;
}

/**
 * Courses and certificates a result names without telling the visitor whether they serve them now
 * or later: the point has no «التوقيت», and its certificate no requirement with evidence to measure
 * the visitor against. Stopped recommendations are left out.
 */
export function untimedItems(network: CareerNetwork): UntimedItem[] {
  const items = new Map<string, UntimedItem>();
  for (const rec of network.recommendations) {
    if (rec.status === 'stopped') continue;
    for (const p of rec.points) {
      if ((p.kind !== 'certificate' && p.kind !== 'course') || p.timing) continue;
      const c = p.certificate;
      if (c?.requiredYears && c.eligibilityEvidence.length) continue;
      const key = c ? `certificate:${c.key}` : `text:${nameKey(p.text.ar)}`;
      const item: UntimedItem = items.get(key) ?? {
        name: c ? c.name : p.text,
        recommendations: [],
        missing: !c
          ? 'timing'
          : !c.requiredYears && !c.eligibilityEvidence.length
            ? 'both'
            : !c.requiredYears
              ? 'years'
              : 'evidence',
        row: c ? c.row : p.row,
        eligibility: !!c && !!(c.eligibility.ar || c.eligibility.en) && c.eligibilityEvidence.length > 0,
      };
      if (!item.recommendations.includes(rec.id)) item.recommendations.push(rec.id);
      items.set(key, item);
    }
  }
  return [...items.values()];
}
