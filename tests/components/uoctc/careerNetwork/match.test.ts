import { describe, expect, it, vi } from 'vitest';

// The matching is pure; the store modules its name matching comes from are not called.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));

const { answerNames, closedToQualification, fillPlaceholders, levelNote, matchRecommendation, resultSections, timingOf } =
  await import('../../../../app/components/uoctc/careerNetwork/match');
const { finderOptions } = await import('../../../../app/components/uoctc/careerNetwork/options');
const { visibleFields } = await import('../../../../app/components/uoctc/careerNetwork/model');
const { addRows, editRecommendation, network, sheetTables, withR007 } = await import('./fixture');

const sheet = network();
const COMPUTING = 'الحاسب وتقنية المعلومات';
const SAFETY = 'السلامة وإدارة المخاطر';
const BUSINESS = 'الإدارة والأعمال';
const CERTIFICATE = 'الحصول على شهادة احترافية';
/** A reason and the evidence it cites, without which a visitor sees no recommendation. */
const SOURCED = {
  'لماذا تناسبه': 'سبب مكتوب',
  'Why it fits': 'A written reason',
  'أدلة لماذا تناسبه': 'COS-CERT',
};
/** The sheet with these recommendations stopped: every specialty a visitor can pick has its own. */
const stopping = (...ids: string[]) =>
  ids.reduce((tables, id) => editRecommendation(tables, id, { الحالة: 'موقوف' }), sheetTables());

describe('matchRecommendation', () => {
  it('case 1: the specialty finder gives the specialty its own advice', () => {
    const result = matchRecommendation(sheet, 'specialty', {
      field: COMPUTING,
      specialty: 'الأمن السيبراني',
    });
    expect(result.rec?.id).toBe('R004');
    expect(result.level).toBe('exact');
    expect(result.matched).toEqual(['specialty', 'field']);
  });

  it('case 2: the career finder matches stage, field, specialty and goal', () => {
    const result = matchRecommendation(sheet, 'career', {
      stage: 'موظف',
      qualification: 'البكالوريوس',
      experience: 'أقل من 3 سنوات',
      field: SAFETY,
      specialty: 'السلامة والصحة المهنية',
      goals: [CERTIFICATE],
    });
    expect(result.rec?.id).toBe('R005');
    expect(result.level).toBe('exact');
    expect(result.score).toBe(64 + 32 + 8 + 2);
  });

  it('case 3: the PMP advice needs the degree and the years it names', () => {
    const answers = {
      stage: 'موظف',
      qualification: 'البكالوريوس',
      experience: 'من 3 إلى 5 سنوات',
      field: BUSINESS,
      specialty: 'إدارة المشاريع',
      goals: [CERTIFICATE],
    };
    expect(matchRecommendation(sheet, 'career', answers).rec?.id).toBe('R006');
    const fewYears = matchRecommendation(sheet, 'career', { ...answers, experience: 'أقل من 3 سنوات' });
    // The specialty's own advice stands in: it names PMP with the years it asks for.
    expect(fewYears.rec?.id).toBe('ES039');
    expect(fewYears.level).toBe('exact');
    expect(fewYears.candidates.find((c) => c.rec.id === 'R006')?.blocked).toEqual({
      reason: 'mismatch',
      dimension: 'experience',
    });
  });

  it('never assumes experience the visitor was not asked about', () => {
    const result = matchRecommendation(sheet, 'career', {
      stage: 'حديث التخرج',
      qualification: 'البكالوريوس',
      field: BUSINESS,
      specialty: 'إدارة المشاريع',
      goals: [CERTIFICATE],
    });
    expect(result.rec?.id).toBe('ES039');
    expect(result.candidates.find((c) => c.rec.id === 'R006')?.blocked).toEqual({
      reason: 'mismatch',
      dimension: 'stage',
    });
    // Same stage on the recommendation, no experience given: it cannot match.
    const tables = editRecommendation(sheetTables(), 'R006', { المرحلة: '' });
    const unstated = matchRecommendation(network(tables), 'career', {
      stage: 'حديث التخرج',
      qualification: 'البكالوريوس',
      field: BUSINESS,
      specialty: 'إدارة المشاريع',
      goals: [CERTIFICATE],
    });
    expect(unstated.candidates.find((c) => c.rec.id === 'R006')?.blocked).toEqual({
      reason: 'unstated',
      dimension: 'experience',
    });
  });

  it("the field's general advice stands in for a specialty without its own", () => {
    const answers = { field: COMPUTING, specialty: 'الشبكات' };
    expect(matchRecommendation(sheet, 'specialty', answers)).toMatchObject({ level: 'exact', rec: { id: 'ES087' } });
    const result = matchRecommendation(network(stopping('ES087')), 'specialty', answers);
    expect(result.rec?.id).toBe('R003');
    expect(result.level).toBe('field');
  });

  it("the field's advice is exact when the visitor gave no specialty", () => {
    const result = matchRecommendation(sheet, 'specialty', { field: COMPUTING });
    expect(result.rec?.id).toBe('R003');
    expect(result.level).toBe('exact');
  });

  it('the general advice stands in, in either finder, when neither the specialty nor the field has advice', () => {
    const civil = { field: 'الهندسة', specialty: 'الهندسة المدنية' };
    const bare = network(stopping('ES001', 'F01'));
    expect(matchRecommendation(bare, 'specialty', civil)).toMatchObject({ level: 'general', rec: { id: 'R001' } });
    expect(
      matchRecommendation(bare, 'career', { ...civil, stage: 'طالب', goals: ['تطوير مهاراتي المهنية'] })
    ).toMatchObject({ level: 'general', rec: { id: 'R001' } });
  });

  it('shows nothing when no recommendation fits', () => {
    const result = matchRecommendation(network(stopping('R001', 'F01')), 'specialty', { field: 'الهندسة' });
    expect(result.level).toBe('none');
    expect(result.rec).toBeUndefined();
  });

  it('keeps a recommendation to the finders it is written for', () => {
    const result = matchRecommendation(sheet, 'specialty', {
      field: SAFETY,
      specialty: 'السلامة والصحة المهنية',
    });
    expect(result.rec?.id).toBe('ES144');
    expect(result.candidates.find((c) => c.rec.id === 'R005')?.blocked).toEqual({ reason: 'engine' });
  });

  it('shows a draft on the preview page only, and a stopped one nowhere', () => {
    const answers = { field: BUSINESS, specialty: 'إدارة الجودة' };
    const draft = network(withR007(sheetTables()));
    expect(matchRecommendation(draft, 'specialty', answers).rec?.id).toBe('ES041');
    expect(matchRecommendation(draft, 'specialty', answers, { drafts: true }).rec?.id).toBe('R007');
    expect(matchRecommendation(draft, 'career', { ...answers, stage: 'طالب' }, { drafts: true }).rec?.id).toBe(
      'R007'
    );
    const published = network(withR007(sheetTables(), 'منشور'));
    expect(matchRecommendation(published, 'specialty', answers).rec?.id).toBe('R007');
    const stopped = network(withR007(sheetTables(), 'موقوف'));
    expect(matchRecommendation(stopped, 'specialty', answers, { drafts: true }).rec?.id).toBe('ES041');
  });

  it('a matched specialty outweighs every other condition together', () => {
    const tables = addRows(
      stopping('ES047'),
      'recommendations',
      {
        'رقم التوصية': 'R008',
        الحالة: 'منشور',
        المحرك: 'المسار المهني',
        المجال: BUSINESS,
        المرحلة: 'موظف',
        المؤهل: 'البكالوريوس',
        الخبرة: 'من 3 إلى 5 سنوات',
        الهدف: CERTIFICATE,
        العنوان: 'كل الشروط عدا التخصص',
        Title: 'Everything but the specialty',
        ...SOURCED,
      },
      {
        'رقم التوصية': 'R009',
        الحالة: 'منشور',
        المحرك: 'المسار المهني',
        التخصص: 'إدارة العقود',
        العنوان: 'التخصص وحده',
        Title: 'The specialty alone',
        ...SOURCED,
      }
    );
    const result = matchRecommendation(network(tables), 'career', {
      stage: 'موظف',
      qualification: 'البكالوريوس',
      experience: 'من 3 إلى 5 سنوات',
      field: BUSINESS,
      specialty: 'إدارة العقود',
      goals: [CERTIFICATE],
    });
    expect(result.rec?.id).toBe('R009');
    expect(result.candidates[1].rec.id).toBe('R008');
    expect(result.candidates[1].score).toBe(32 + 8 + 2 + 2 + 1);
  });

  it('breaks a tie by the priority, then by the earlier row', () => {
    const twin = (id: string, priority: string) => ({
      'رقم التوصية': id,
      الحالة: 'منشور',
      المحرك: 'التخصص',
      المجال: 'العلوم',
      الأولوية: priority,
      العنوان: id,
      Title: id,
      ...SOURCED,
    });
    const answers = { field: 'العلوم' };
    const tie = network(addRows(stopping('F13'), 'recommendations', twin('R010', '0'), twin('R011', '0')));
    expect(matchRecommendation(tie, 'specialty', answers).rec?.id).toBe('R010');
    // The field's own advice (F13) is the earlier row: at the same priority it comes first.
    expect(
      matchRecommendation(network(addRows(sheetTables(), 'recommendations', twin('R010', '0'))), 'specialty', answers)
        .rec?.id
    ).toBe('F13');
    const ranked = network(addRows(stopping('F13'), 'recommendations', twin('R010', '0'), twin('R011', '٥')));
    expect(matchRecommendation(ranked, 'specialty', answers).rec?.id).toBe('R011');
  });

  it('keeps advice whose reason cites no evidence from visitors, and shows it on the preview page', () => {
    const answers = { field: COMPUTING, specialty: 'الأمن السيبراني' };
    const unsourced = network(editRecommendation(sheetTables(), 'R004', { 'أدلة لماذا تناسبه': '' }));
    const visitor = matchRecommendation(unsourced, 'specialty', answers);
    // The field's advice stands in, as if the specialty had none.
    expect(visitor.rec?.id).toBe('R003');
    expect(visitor.level).toBe('field');
    expect(visitor.candidates.find((c) => c.rec.id === 'R004')?.blocked).toEqual({ reason: 'unsourced' });
    expect(matchRecommendation(unsourced, 'specialty', answers, { unsourced: true }).rec?.id).toBe('R004');
    // An evidence number the sheet does not hold counts as none.
    const unknown = network(editRecommendation(sheetTables(), 'R004', { 'أدلة لماذا تناسبه': 'X-404' }));
    expect(matchRecommendation(unknown, 'specialty', answers).rec?.id).toBe('R003');
  });

  it('names a condition that does not match before a missing source', () => {
    const tables = editRecommendation(sheetTables(), 'R006', { 'أدلة لماذا تناسبه': '' });
    const result = matchRecommendation(network(tables), 'career', {
      stage: 'موظف',
      qualification: 'البكالوريوس',
      experience: 'أقل من 3 سنوات',
      field: BUSINESS,
      specialty: 'إدارة المشاريع',
      goals: [CERTIFICATE],
    });
    expect(result.candidates.find((c) => c.rec.id === 'R006')?.blocked).toEqual({
      reason: 'mismatch',
      dimension: 'experience',
    });
  });
});

describe('what the choices change', () => {
  const quality = { field: BUSINESS, specialty: 'إدارة الجودة' };
  const projects = { field: BUSINESS, specialty: 'إدارة المشاريع' };
  const civil = { field: 'الهندسة', specialty: 'الهندسة المدنية' };
  const sectionIds = (answers: Parameters<typeof matchRecommendation>[2]) =>
    resultSections(sheet, matchRecommendation(sheet, 'career', answers), answers).map((s) => `${s.role}:${s.rec.id}`);

  it('a stage and a goal bring advice of their own, and the specialty keeps its own for everyone else', () => {
    const staff = { ...quality, stage: 'موظف', qualification: 'البكالوريوس', goals: [CERTIFICATE] };
    const result = matchRecommendation(sheet, 'career', staff);
    expect(result.rec?.id).toBe('SG01');
    expect(result.rec?.path?.name.ar).toBe('مدقق أنظمة إدارة الجودة');
    expect(matchRecommendation(sheet, 'career', { ...quality, stage: 'طالب', goals: [CERTIFICATE] }).rec?.id).toBe(
      'ES041'
    );
    expect(matchRecommendation(sheet, 'career', { ...staff, goals: ['تطوير مهاراتي المهنية'] }).rec?.id).toBe('ES041');
    // The specialty finder asks neither stage nor goal: the specialty's own advice.
    expect(matchRecommendation(sheet, 'specialty', quality).rec?.id).toBe('ES041');
  });

  it("follows the advice with the field's, then the sections the stage and goals add", () => {
    expect(
      sectionIds({ ...projects, stage: 'موظف', qualification: 'البكالوريوس', experience: 'من 3 إلى 5 سنوات', goals: [CERTIFICATE] })
    ).toEqual(['main:R006', 'field:F03', 'addon:A06', 'addon:R002']);
    // A recent graduate is not asked about experience: the specialty's advice, then the start of a career.
    expect(sectionIds({ ...projects, stage: 'حديث التخرج', qualification: 'البكالوريوس' })).toEqual([
      'main:ES039',
      'field:F03',
      'addon:A02',
      'addon:A01',
    ]);
  });

  it('a goal brings up only the courses and certificates that serve the visitor now', () => {
    const main = (answers: Parameters<typeof matchRecommendation>[2]) => {
      const section = resultSections(sheet, matchRecommendation(sheet, 'career', answers), answers)[0];
      return { id: section.rec.id, points: section.points.map((p) => p.certificate?.name.en ?? p.kind) };
    };
    // The sheet's order, with no goal to bring anything up.
    expect(main({ ...projects, stage: 'طالب' })).toEqual({
      id: 'ES039',
      points: [
        'skill',
        'skill',
        'Project Management Professional (PMP)',
        'Certified Associate in Project Management (CAPM)',
        'PMI Risk Management Professional (PMI-RMP)',
        'skill',
      ],
    });
    // The goal brings certificates up, but a student cannot take PMP or PMI-RMP yet: CAPM comes
    // first, and the two keep their place in the sheet's order.
    expect(main({ ...projects, stage: 'طالب', goals: [CERTIFICATE] })).toEqual({
      id: 'ES039',
      points: [
        'Certified Associate in Project Management (CAPM)',
        'skill',
        'skill',
        'Project Management Professional (PMP)',
        'PMI Risk Management Professional (PMI-RMP)',
        'skill',
      ],
    });
  });

  it('times a certificate by the years it asks of the visitor’s qualification', () => {
    const timings = (answers: Parameters<typeof matchRecommendation>[2]) =>
      matchRecommendation(sheet, 'career', answers)
        .rec!.points.filter((p) => p.certificate)
        .map((p) => [p.certificate!.name.en, timingOf(sheet, p, answers)]);
    // Before graduation a certificate that asks for a qualification is for later; CAPM asks for none.
    expect(timings({ ...projects, stage: 'طالب' })).toEqual([
      ['Project Management Professional (PMP)', 'later'],
      ['Certified Associate in Project Management (CAPM)', 'now'],
      ['PMI Risk Management Professional (PMI-RMP)', 'later'],
    ]);
    expect(timings({ ...projects, stage: 'موظف', qualification: 'البكالوريوس', experience: 'من 3 إلى 5 سنوات' })).toEqual([
      ['Project Management Professional (PMP)', 'now'],
      ['Certified Associate in Project Management (CAPM)', 'now'],
      ['PMI Risk Management Professional (PMI-RMP)', 'now'],
    ]);
    expect(timings({ ...projects, stage: 'موظف', qualification: 'الثانوية العامة', experience: 'أقل من 3 سنوات' })).toEqual([
      ['Project Management Professional (PMP)', 'later'],
      ['Certified Associate in Project Management (CAPM)', 'now'],
      ['PMI Risk Management Professional (PMI-RMP)', 'later'],
    ]);
    // The specialty finder asks neither: no timing is claimed.
    const point = matchRecommendation(sheet, 'specialty', projects).rec!.points.find((p) => p.certificate)!;
    expect(timingOf(sheet, point, projects)).toBeUndefined();
  });

  it('leaves out a certificate the visitor’s qualification cannot lead to, and times the rest', () => {
    const grades = (qualification: string, experience: string) => {
      const answers = { ...civil, stage: 'موظف', qualification, experience };
      const result = matchRecommendation(sheet, 'career', answers);
      const field = resultSections(sheet, result, answers).find((s) => s.role === 'field')!;
      expect(field.rec.id).toBe('F01');
      const closed = field.rec.points.filter((p) => closedToQualification(p, answers)).map((p) => p.certificate!.name.ar);
      const shown = field.points.filter((p) => p.certificate).map((p) => [p.certificate!.name.ar, timingOf(sheet, p, answers)]);
      return { closed, shown };
    };
    expect(grades('الدبلوم', 'من 3 إلى 5 سنوات')).toEqual({
      closed: ['درجة مهندس مشارك', 'درجة مهندس محترف', 'درجة مهندس مستشار'],
      shown: [['عضوية فني في الهيئة السعودية للمهندسين', 'now']],
    });
    expect(grades('البكالوريوس', 'من 6 إلى 10 سنوات')).toEqual({
      closed: ['عضوية فني في الهيئة السعودية للمهندسين'],
      shown: [
        ['درجة مهندس مشارك', 'now'],
        ['درجة مهندس محترف', 'now'],
        ['درجة مهندس مستشار', 'check'],
      ],
    });
    // A student holds one qualification and studies for another: nothing is closed, all is for later.
    const student = { ...civil, stage: 'طالب', qualification: 'الثانوية العامة' };
    const result = matchRecommendation(sheet, 'career', student);
    const field = resultSections(sheet, result, student).find((s) => s.role === 'field')!;
    expect(field.points.filter((p) => p.certificate).map((p) => [p.certificate!.name.ar, timingOf(sheet, p, student)])).toEqual([
      ['درجة مهندس مشارك', 'later'],
      ['درجة مهندس محترف', 'later'],
      ['درجة مهندس مستشار', 'later'],
      ['عضوية فني في الهيئة السعودية للمهندسين', 'later'],
    ]);
  });

  it('offers only the fields and specialties that have advice of their own', () => {
    const law = (n: typeof sheet) =>
      finderOptions(n, 'specialty').fields.find((f) => f.value === 'القانون والأنظمة')!.specialties.map((s) => s.value);
    const all = visibleFields(sheet).find((f) => f.name.ar === 'القانون والأنظمة')!.specialties.map((s) => s.name.ar);
    expect(all).toContain('الحوكمة');
    expect(law(sheet)).not.toContain('الحوكمة');
    expect(law(sheet)).toContain('المحاماة');
    // Stopping a specialty's advice takes it off the finder.
    const lawyers = sheet.recommendations.find((r) => r.conditions.specialty.includes('المحاماة') && r.kind === 'main')!;
    expect(law(network(stopping(lawyers.id)))).not.toContain('المحاماة');
  });
});

describe('what the visitor reads around the advice', () => {
  it('names their choice in the page language', () => {
    const answers = { field: COMPUTING, specialty: 'الشبكات' };
    expect(answerNames(sheet, answers, 'en')).toEqual({
      field: 'Computing & IT',
      specialty: 'Networking',
      choice: 'Networking',
    });
    const bare = network(stopping('ES087'));
    const result = matchRecommendation(bare, 'specialty', answers);
    expect(levelNote(bare, result, answers, 'ar')).toBe(
      'لا تتوفر لدينا توصية خاصة بتخصص «الشبكات» حتى الآن، وهذه توصيتنا العامة لمجال «الحاسب وتقنية المعلومات».'
    );
    expect(levelNote(bare, result, answers, 'en')).toBe(
      "We don't have advice for Networking yet, so here is our general advice for Computing & IT."
    );
  });

  it('adds no note to advice written for their choice', () => {
    const answers = { field: COMPUTING, specialty: 'الأمن السيبراني' };
    expect(levelNote(sheet, matchRecommendation(sheet, 'specialty', answers), answers, 'ar')).toBeUndefined();
  });

  it('fills the placeholders, the specialty falling back to the field', () => {
    const names = { field: 'الهندسة', specialty: '', choice: 'الهندسة' };
    expect(fillPlaceholders('{التخصص} / {المجال} / { الاختيار } / {specialty}', names)).toBe(
      'الهندسة / الهندسة / الهندسة / الهندسة'
    );
  });
});
