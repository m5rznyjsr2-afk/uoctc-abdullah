import { describe, expect, it, vi } from 'vitest';

// The model is pure; the store modules its name matching comes from are not called.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
import {
  buildNetwork,
  findSpecialty,
  pick,
  recommendationKey,
  visibleChoices,
  visibleFields,
} from '../../../../app/components/uoctc/careerNetwork/model';
import { addRows, editRecommendation, network, sheetTables, withR007 } from './fixture';

const rec = (n: ReturnType<typeof network>, id: string) => n.recommendations.find((r) => r.id === id)!;
const messages = (n: ReturnType<typeof network>) => n.problems.map((p) => `${p.level}: ${p.message}`);

describe('buildNetwork: the merchant sheet', () => {
  const n = network();

  it('reads every tab without a problem', () => {
    expect(n.problems).toEqual([]);
    expect(n.recommendations).toHaveLength(282);
    expect(n.recommendations.slice(0, 6).map((r) => r.id)).toEqual(['R001', 'R002', 'R003', 'R004', 'R005', 'R006']);
    // «تكميلية»: sections a stage or goal adds under the advice.
    expect(n.recommendations.filter((r) => r.kind === 'addon').map((r) => r.id)).toEqual(
      ['R002', 'A01', 'A10', 'A02', 'A03', 'A04', 'A05', 'A06', 'A07', 'A08', 'A09', 'A11']
    );
    expect(n.fields).toHaveLength(15);
    expect(n.fields.reduce((sum, f) => sum + f.specialties.length, 0)).toBe(257);
    expect(n.settings.consultationProduct).toBe(2133398218);
    expect(n.settings.consultationButton).toEqual({ ar: 'تفاصيل الاستشارة', en: 'Consultation details' });
  });

  it('keeps the lists in order, and marks the stages not asked about experience', () => {
    expect(visibleChoices(n, 'stage').map((c) => [c.name.ar, c.noExperience])).toEqual([
      ['طالب', true],
      ['حديث التخرج', true],
      ['باحث عن عمل', false],
      ['موظف', false],
      ['مدير أو قيادي', false],
      ['أعمل لحسابي الخاص', false],
    ]);
    expect(visibleChoices(n, 'goal')).toHaveLength(7);
  });

  it('reads the conditions, several values in a cell', () => {
    expect(rec(n, 'R005').conditions).toEqual({
      field: ['السلامة وإدارة المخاطر'],
      specialty: ['السلامة والصحة المهنية'],
      stage: ['موظف', 'مدير أو قيادي'],
      qualification: [],
      experience: [],
      goal: ['الحصول على شهادة احترافية', 'التقدم الوظيفي'],
    });
    expect(rec(n, 'R001').engines).toEqual(['career', 'specialty']);
    expect(rec(n, 'R002').engines).toEqual(['career']);
    expect(rec(n, 'R004').engines).toEqual(['career', 'specialty']);
  });

  it('links products point by point: none, every point, one point', () => {
    const products = (id: string) => rec(n, id).points.map((p) => p.productIds);
    expect(products('R004')).toEqual([[], [], [], [], [], [], []]);
    expect(products('R005')).toEqual([[479599495], [161069607]]);
    expect(products('R006')).toEqual([[], [], [2093401904]]);
  });

  it('marks certificates and steps as required or optional', () => {
    expect(rec(n, 'R006').points.map((p) => [p.kind, p.need])).toEqual([
      ['step', 'required'],
      ['skill', undefined],
      ['certificate', 'optional'],
    ]);
  });

  it('takes a point without its own text from the library, in both languages', () => {
    const [first] = rec(n, 'R004').points;
    expect(first.kind).toBe('skill');
    expect(first.text).toEqual({ ar: 'أساسيات الشبكات (TCP/IP وDNS)', en: first.skill!.name.en });
    expect(first.text.en).not.toBe('');
    const security = rec(n, 'R004').points[3];
    expect(security.certificate?.name.ar).toBe('CompTIA Security+');
    expect(security.text.ar).toBe('CompTIA Security+');
  });

  it('finds a specialty by its name, in its field or in any', () => {
    expect(findSpecialty(n, 'الامن السيبراني', 'الحاسب وتقنية المعلومات')?.name.en).toBe('Cybersecurity');
    expect(findSpecialty(n, 'الأمن السيبراني')?.name.ar).toBe('الأمن السيبراني');
    expect(findSpecialty(n, 'الأمن السيبراني', 'الهندسة')).toBeUndefined();
  });
});

describe('buildNetwork: a change by the merchant', () => {
  it('adds a recommendation from scratch as a draft, its points in order', () => {
    const n = network(withR007(sheetTables()));
    const r7 = rec(n, 'R007');
    expect(n.problems).toEqual([]);
    expect(r7.status).toBe('draft');
    expect(r7.engines).toEqual(['career', 'specialty']);
    expect(r7.points.map((p) => p.kind)).toEqual(['skill', 'step', 'certificate']);
    // The number typed in Arabic digits.
    expect(r7.points.map((p) => p.productIds)).toEqual([[], [], [2131746586]]);
    expect(rec(network(withR007(sheetTables(), 'منشور')), 'R007').status).toBe('published');
  });

  it('unlinks a product without touching the text', () => {
    const tables = sheetTables();
    const header = tables.points[0];
    const target = tables.points.find((r) => r[0] === 'R006' && r[1] === '3')!;
    target[header.indexOf('أرقام المنتجات')] = '';
    const point = rec(network(tables), 'R006').points[2];
    expect(point.productIds).toEqual([]);
    expect(point.text.ar).toContain('PMP');
  });

  it('treats an empty status as a draft and an empty engine as both', () => {
    const tables = editRecommendation(sheetTables(), 'R003', { الحالة: '', المحرك: '' });
    const r3 = rec(network(tables), 'R003');
    expect(r3.status).toBe('draft');
    expect(r3.engines).toEqual(['career', 'specialty']);
  });

  it('hides fields and specialties marked hidden from visitors only', () => {
    const tables = sheetTables();
    const header = tables.specialties[0];
    tables.specialties.find((r) => r[1] === 'الشبكات')![header.indexOf('الحالة')] = 'مخفي';
    const n = network(tables);
    const computing = visibleFields(n).find((f) => f.name.ar === 'الحاسب وتقنية المعلومات')!;
    expect(computing.specialties.map((s) => s.name.ar)).not.toContain('الشبكات');
    expect(findSpecialty(n, 'الشبكات')?.hidden).toBe(true);
  });
});

describe('buildNetwork: what is wrong in the sheet', () => {
  it('lists a tab that could not be read and a missing column, as errors first', () => {
    const tables: Partial<ReturnType<typeof sheetTables>> = sheetTables();
    delete tables.certificates;
    tables.paths![0] = tables.paths![0].map((h) => (h === 'English' ? 'الإنجليزي' : h));
    const n = buildNetwork(tables);
    expect(messages(n).slice(0, 2)).toEqual([
      'error: العمود «English» غير موجود في صف العناوين.',
      'error: لم تُقرأ ورقة «الشهادات»، ولن يرى الزائر أي توصية حتى تُقرأ.',
    ]);
  });

  it('flags unknown values, bad numbers, orphans and duplicates', () => {
    const tables = sheetTables();
    addRows(
      tables,
      'recommendations',
      { 'رقم التوصية': 'r ٠٠١', العنوان: 'مكرر' },
      {
        'رقم التوصية': 'R010',
        الحالة: 'جاهز',
        المحرك: 'التخصص',
        المرحلة: 'موظف',
        العنوان: 'تجربة',
        Title: 'Trial',
      }
    );
    addRows(
      tables,
      'points',
      { 'رقم التوصية': 'R010', النوع: 'نصيحة', النص: 'نص', Text: 'Text', 'أرقام المنتجات': '12، abc' },
      { 'رقم التوصية': 'R010', النوع: 'مهارة' },
      { 'رقم التوصية': 'R099', النوع: 'مهارة', النص: 'يتيمة', Text: 'Orphan' }
    );
    const n = network(tables);
    const r10 = rec(n, 'R010');
    expect(messages(n)).toEqual(
      expect.arrayContaining([
        'error: رقم التوصية R001 مكرر؛ يُستخدم أول صف فقط.',
        'warning: الحالة «جاهز» غير معروفة؛ عوملت كـ«مسودة».',
        'warning: محرك التخصص لا يسأل عن المرحلة، فلن تظهر فيه هذه التوصية.',
        'warning: النوع «نصيحة» غير معروف؛ عوملت كـ«خطوة عملية».',
        'error: رقم المنتج «abc» غير صحيح.',
        'error: نقطة بلا «النص» ولا اختيار من المكتبة، فلا تظهر.',
        'warning: رقم التوصية R099 غير موجود في ورقة «التوصيات»، فلا تظهر هذه النقطة.',
      ])
    );
    expect(r10.status).toBe('draft');
    expect(r10.points).toHaveLength(1);
    expect(r10.points[0].kind).toBe('step');
    expect(r10.points[0].productIds).toEqual([12]);
    expect(n.problems.findIndex((p) => p.level === 'warning')).toBeGreaterThan(
      n.problems.map((p) => p.level).lastIndexOf('error')
    );
  });
});

describe('buildNetwork: evidence', () => {
  const n = network();

  it('reads every source and ties each text to the evidence it cites', () => {
    expect(n.evidence).toHaveLength(980);
    expect(n.evidence.every((e) => e.url.startsWith('https://') && e.quote && e.source.ar && e.source.en)).toBe(true);
    expect(n.evidence.find((e) => e.id === 'PMI-PMP-35H')?.quoteLang).toBe('en');
    expect(n.evidence.find((e) => e.id === 'NCA-PD-D-001-AR')?.quoteLang).toBe('ar');
    const r6 = rec(n, 'R006');
    expect(r6.whyEvidence.map((e) => e.id)).toEqual(['PMI-PMP-DEGREE', 'PMI-PMP-10Y']);
    expect(r6.nextEvidence.map((e) => e.id)).toEqual(['PMI-PMP-10Y']);
    expect(r6.path?.evidence.map((e) => e.id)).toEqual(['BLS-PM-DO', 'BLS-PM-PLAN']);
    expect(n.recommendations.every((r) => r.sourced && r.points.every((p) => p.sourced))).toBe(true);
  });

  it("rests a library point on the library's evidence, and a text written in the sheet on its own", () => {
    const r4 = rec(n, 'R004');
    expect(r4.points[0].evidence.map((e) => e.id)).toEqual(['CF-IP', 'CF-DNS']);
    expect(r4.points[2].evidence.map((e) => e.id)).toEqual(['NIST-CYBER-RANGE']);
    // A reason written for a library point needs evidence of its own: the library's does not carry over.
    const tables = sheetTables();
    const header = tables.points[0];
    const target = tables.points.find((r) => r[0] === 'R004' && r[1] === '1')!;
    target[header.indexOf('لماذا')] = 'سبب كُتب هنا';
    target[header.indexOf('Why')] = 'A reason written here';
    const changed = network(tables);
    expect(rec(changed, 'R004').points[0]).toMatchObject({ sourced: false, evidence: [] });
    expect(messages(changed)).toContain(
      'error: النقطة «أساسيات الشبكات (TCP/IP وDNS)» بلا دليل في عمود «الأدلة»، فلا يراها الزائر.'
    );
  });

  it('reports evidence the site cannot use, and every text left without it', () => {
    const tables = sheetTables();
    const source = (id: string, cells: Record<string, string> = {}) => ({
      'رقم الدليل': id,
      المصدر: 'مصدر',
      Source: 'Source',
      الرابط: 'https://example.org/page',
      'النص المقتبس': 'Quoted words.',
      ...cells,
    });
    addRows(
      tables,
      'evidence',
      source('pmi-pmp-35h'),
      source('NO-LINK', { الرابط: 'http://example.org/page' }),
      source('NO-QUOTE', { 'النص المقتبس': '' }),
      source('ONE-NAME', { Source: '' }),
      { المصدر: 'بلا رقم' }
    );
    editRecommendation(tables, 'R006', { 'أدلة الخطوة التالية': 'NO-LINK' });
    editRecommendation(tables, 'R005', { 'أدلة لماذا تناسبه': '' });
    const changed = network(tables);
    expect(messages(changed)).toEqual(
      expect.arrayContaining([
        'error: رقم الدليل PMI-PMP-35H مكرر؛ يُستخدم أول صف فقط.',
        'error: الدليل NO-LINK ينقصه رابط صحيح يبدأ بـ https://، فلا يُحتسب دليلًا.',
        'error: الدليل NO-QUOTE ينقصه «النص المقتبس»، فلا يُحتسب دليلًا.',
        'warning: الدليل ONE-NAME ينقصه اسم المصدر بالإنجليزي؛ يظهر الاسم الآخر مكانه.',
        'warning: صف بلا «رقم الدليل»؛ تجاهله الموقع.',
        'error: رقم الدليل «NO-LINK» غير موجود في ورقة «الأدلة» أو بياناته ناقصة.',
        'error: «الخطوة التالية» بلا دليل في «أدلة الخطوة التالية»، فلا يراها الزائر.',
        'error: «لماذا تناسبه» بلا دليل في «أدلة لماذا تناسبه»، فلا يرى الزائر هذه التوصية.',
      ])
    );
    // The first row of a number stands.
    expect(changed.evidence.find((e) => e.id === 'PMI-PMP-35H')?.url).toBe(
      n.evidence.find((e) => e.id === 'PMI-PMP-35H')?.url
    );
    expect(changed.evidence.map((e) => e.id)).not.toContain('NO-LINK');
    expect(rec(changed, 'R006').nextEvidence).toEqual([]);
    expect(rec(changed, 'R005').sourced).toBe(false);
  });

  it('warns of a library description without evidence, and a path that rests on none', () => {
    const tables = sheetTables();
    tables.skills[1][tables.skills[0].indexOf('الأدلة')] = '';
    tables.paths[1][tables.paths[0].indexOf('الأدلة')] = '';
    const changed = network(tables);
    expect(messages(changed)).toEqual(
      expect.arrayContaining([
        'warning: وصف «أساسيات الشبكات (TCP/IP وDNS)» بلا دليل في عمود «الأدلة»، فلا يراه الزائر حيث يظهر.',
        'error: المسار «محلل دفاع الأمن السيبراني» بلا دليل في ورقة «المسارات»، فلا يظهر سطره للزائر.',
      ])
    );
    expect(rec(changed, 'R004').points[0].sourced).toBe(false);
  });
});

describe('names', () => {
  it('compares recommendation numbers without case, spaces or Arabic digits', () => {
    expect(recommendationKey(' r ٠٠٧ ')).toBe('R007');
  });

  it('falls back to the Arabic when the English is missing', () => {
    expect(pick({ ar: 'نص', en: '' }, 'en')).toBe('نص');
    expect(pick({ ar: 'نص', en: 'Text' }, 'en')).toBe('Text');
  });

  it('keeps the sign that closes a Latin name beside it on an Arabic page', () => {
    const lrm = '\u200E';
    expect(pick({ ar: 'شهادة CompTIA Security+ معترف بها', en: '' }, 'ar')).toBe(`شهادة CompTIA Security+${lrm} معترف بها`);
    expect(pick({ ar: 'CompTIA A+', en: '' }, 'ar')).toBe(`CompTIA A+${lrm}`);
    expect(pick({ ar: '', en: 'C# and C++' }, 'ar')).toBe(`C#${lrm} and C++${lrm}`);
    // Nothing else changes: a number, a link's anchor, and the English page.
    expect(pick({ ar: 'أكثر من 10+ سنوات، والرابط page.htm#tab-4', en: '' }, 'ar')).toBe('أكثر من 10+ سنوات، والرابط page.htm#tab-4');
    expect(pick({ ar: '', en: 'CompTIA Security+' }, 'en')).toBe('CompTIA Security+');
  });
});
