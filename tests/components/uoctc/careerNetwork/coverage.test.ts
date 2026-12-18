import { describe, expect, it, vi } from 'vitest';

// The helpers are pure; the store modules their name matching comes from are not called.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));

const { engineCoverage, inert, optionEffects, resultSummary, untimedItems } = await import(
  '../../../../app/components/uoctc/careerNetwork/coverage'
);
const { PREVIEW_EXAMPLES } = await import('../../../../app/components/uoctc/careerNetwork/examples');
const { findField, findSpecialty, nameKey, visibleChoices } = await import(
  '../../../../app/components/uoctc/careerNetwork/model'
);
const { addRows, editRecommendation, network, sheetTables } = await import('./fixture');

const sheet = network();
const HIDDEN = ['الحوكمة', 'علم النفس التربوي', 'الفنون التطبيقية', 'البروتوكول والمراسم', 'علم النفس', 'الدعوة'];

describe('coverage of the choices', () => {
  it('counts, for each finder, the fields and specialties with advice of their own', () => {
    for (const engine of ['career', 'specialty'] as const) {
      const coverage = engineCoverage(sheet, engine);
      expect([coverage.coveredFields, coverage.fields.length]).toEqual([15, 15]);
      expect([coverage.coveredSpecialties, coverage.totalSpecialties]).toEqual([251, 257]);
      expect(coverage.fields.flatMap((f) => f.uncovered.map((u) => u.ar))).toEqual(HIDDEN);
      expect(coverage.fields.find((f) => f.name.ar === 'القانون والأنظمة')).toMatchObject({
        covered: 13,
        total: 14,
      });
    }
  });

  it('counts a specialty whose advice is stopped as uncovered', () => {
    const coverage = engineCoverage(network(editRecommendation(sheetTables(), 'ES109', { الحالة: 'موقوف' })), 'career');
    expect(coverage.coveredSpecialties).toBe(250);
    expect(coverage.fields.find((f) => f.name.ar === 'القانون والأنظمة')?.uncovered.map((u) => u.ar)).toEqual([
      'المحاماة',
      'الحوكمة',
    ]);
  });
});

describe('what each option changes', () => {
  const effects = optionEffects(sheet);

  it('lists every option a visitor can pick, and none of them changes nothing', () => {
    for (const list of ['stage', 'qualification', 'experience', 'goal'] as const) {
      expect(effects[list].map((x) => x.name.ar)).toEqual(visibleChoices(sheet, list).map((c) => c.name.ar));
      expect(effects[list].filter(inert).map((x) => x.name.ar)).toEqual([]);
    }
  });

  it('names what a stage, qualification, experience and goal bring', () => {
    const of = (list: keyof typeof effects, name: string) => effects[list].find((x) => x.name.ar === name)!;
    const student = of('stage', 'طالب');
    expect(student.addons.map((r) => r.id)).toEqual(['A10', 'A04']);
    expect([student.noExperience, student.beforeGraduation]).toEqual([true, true]);
    expect(of('stage', 'موظف').recommendations.map((r) => r.id)).toEqual(['R005', 'R006', 'SG01']);
    // Engineer grades ask for a bachelor's; the technician's membership for a diploma.
    expect(of('qualification', 'الثانوية العامة').closes).toBeGreaterThan(0);
    expect(of('qualification', 'البكالوريوس').certificates).toBeGreaterThan(of('qualification', 'الدبلوم').certificates);
    expect(of('experience', 'أكثر من 10 سنوات').years).toEqual({ min: 10, max: Infinity });
    expect(of('goal', 'التقدم الوظيفي').promotes).toEqual(['certificate', 'step']);
  });

  it('calls an option with no answer behind it inert', () => {
    const tables = addRows(sheetTables(), 'lists', {
      القائمة: 'المرحلة',
      عربي: 'متقاعد',
      English: 'Retired',
      الترتيب: '7',
      الحالة: 'ظاهر',
    });
    const added = optionEffects(network(tables)).stage.find((x) => x.name.ar === 'متقاعد');
    expect(added && inert(added)).toBe(true);
  });
});

describe('courses and certificates without timing', () => {
  const untimed = untimedItems(sheet);
  const names = untimed.map((x) => x.name.ar);

  it('lists what a result names without saying now or later, and why', () => {
    expect(untimed).toHaveLength(17);
    // Where to write what is missing: the certificate's row of «الشهادات», or the point's row.
    expect(untimed.find((x) => x.name.ar === 'NEBOSH IGC')).toMatchObject({ missing: 'both', eligibility: false, row: 7 });
    expect(untimed.find((x) => x.name.ar.startsWith('أخصائي معتمد في مكافحة غسل الأموال'))).toMatchObject({
      missing: 'years',
      eligibility: true,
    });
    expect(untimed.find((x) => x.name.ar.startsWith('دورة OSHA'))).toMatchObject({ missing: 'timing', row: 53 });
  });

  it('leaves out a certificate whose requirement rests on evidence', () => {
    expect(names).not.toContain('المدقق الرئيسي ISO 9001');
    expect(names).not.toContain('المدقق الرئيسي ISO 45001');
    expect(names).not.toContain('إدارة المشاريع الاحترافية (PMP)');
  });
});

describe('the preview examples', () => {
  const known = (list: 'stage' | 'qualification' | 'experience' | 'goal', value: string | undefined) =>
    !value || visibleChoices(sheet, list).some((c) => c.key === nameKey(value));

  it('choose only what a visitor can choose', () => {
    for (const group of PREVIEW_EXAMPLES)
      for (const { answers } of group.examples) {
        const field = findField(sheet, answers.field);
        expect(field, answers.field).toBeTruthy();
        expect(findSpecialty(sheet, answers.specialty, answers.field), answers.specialty).toBeTruthy();
        expect(known('stage', answers.stage)).toBe(true);
        expect(known('qualification', answers.qualification)).toBe(true);
        expect(known('experience', answers.experience)).toBe(true);
        for (const goal of answers.goals ?? []) expect(known('goal', goal)).toBe(true);
        if (group.engine === 'specialty') expect(answers.stage ?? answers.goals).toBeUndefined();
      }
  });

  it('get advice of their own, and each visitor of a group a different result from the first', () => {
    for (const group of PREVIEW_EXAMPLES) {
      const summaries = group.examples.map((ex) => resultSummary(sheet, group.engine, ex.answers));
      for (const s of summaries) expect(s.result.level).toBe('exact');
      const shape = (s: (typeof summaries)[number]) =>
        JSON.stringify([
          s.sections.map((x) => [x.role, x.rec.id, x.points.map((p) => p.row)]),
          s.certificates,
          s.closed,
        ]);
      const [first, ...rest] = summaries.map(shape);
      for (const other of rest) expect(other).not.toBe(first);
    }
  });

  it('say whether the lead auditor credential serves now or later', () => {
    const quality = PREVIEW_EXAMPLES.find((g) => g.examples[0].answers.specialty === 'إدارة الجودة')!;
    const timing = quality.examples.map(
      (ex) =>
        resultSummary(sheet, 'career', ex.answers).certificates.find((c) => c.name.ar === 'المدقق الرئيسي ISO 9001')
          ?.timing
    );
    expect(timing).toEqual(['later', 'check']);
  });
});
