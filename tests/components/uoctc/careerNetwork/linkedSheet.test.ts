import { describe, expect, it, vi } from 'vitest';

// The model is pure; the store modules its name matching comes from are not called.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
import {
  adaptLinkedSheet,
  buildLinkedNetwork,
  inOrder,
} from '../../../../app/components/uoctc/careerNetwork/linkedSheet';
import { untimedItems } from '../../../../app/components/uoctc/careerNetwork/coverage';
import {
  placeOf,
  type CareerNetwork,
  type LibraryItem,
  type Recommendation,
  type RecommendationPoint,
} from '../../../../app/components/uoctc/careerNetwork/model';
import { network } from './fixture';
import { columnOf, linkedTables, rowsWhere, type LinkedTables } from './linkedFixture';
/** A linked tab's title in the live sheet, where it sits beside the flat tabs. */
const v6 = (title: string) => `${title} (v6)`;

/*
 * The linked workbook (v5) holds the same network as the flat sheet the site read until now. Read
 * through the adapter, it must give visitors the same recommendations and points, except where
 * v5 changed something on purpose; each such change is listed below with its reason.
 */

const flat = network();
const linked = buildLinkedNetwork(linkedTables());

/** What a visitor gets from a point. */
const view = (p: RecommendationPoint, withLibrary = true) => ({
  kind: p.kind,
  text: p.text,
  why: p.why,
  need: p.need,
  timing: p.timing,
  conditions: p.conditions,
  products: p.productIds,
  productWhy: p.productWhy,
  evidence: p.evidence.map((e) => e.id),
  sourced: p.sourced,
  ...(withLibrary ? { skill: p.skill?.name.ar, certificate: p.certificate?.name.ar } : {}),
});
const points = (n: CareerNetwork, id: string, withLibrary = true) =>
  rec(n, id).points.map((p) => JSON.stringify(view(p, withLibrary)));
const sorted = (list: string[]) => [...list].sort();
const rec = (n: CareerNetwork, id: string): Recommendation => {
  const found = n.recommendations.find((r) => r.id === id);
  if (!found) throw new Error(`no recommendation ${id}`);
  return found;
};
/** A value without the sheet rows it was read from, which differ between the two sheets. */
const rowless = (value: unknown) => JSON.parse(JSON.stringify(value, (k, v) => (k === 'row' ? undefined : v)));
const library = (item: LibraryItem) =>
  rowless({ ...item, requiredYears: item.requiredYears && [...item.requiredYears] });

/** Written texts that now name their library item: the visitor reads the same. */
const NOW_FROM_LIBRARY = ['R002', 'R006', 'A08', 'ES115', 'F08', 'ES053'];
/** The lead auditor point split into the course and PECB's credential. */
const LEAD_AUDITOR = ['R005', 'SG01', 'ES041', 'ES144', 'ES153'];
/** IOSH Managing Safely and CELTA: classed «دورة» in «الاعتمادات». */
const NOW_COURSES = ['R005', 'ES144', 'ES145', 'ES153', 'ES130'];
/** «عضو النيابة العامة» replaces «النائب العام» among the narrower occupations. */
const NARROWER = ['ES105', 'ES109'];
/** The same points in another order until the link tabs are numbered. */
const REORDERED = ['R003', 'R004', 'F07', 'ES064', 'ES073', 'ES106', 'ES107', 'ES143', 'R006', 'SG01', 'ES053', 'ES105', 'ES109'];
const CHANGED = new Set([...NOW_FROM_LIBRARY, ...LEAD_AUDITOR, ...NOW_COURSES, ...NARROWER, ...REORDERED]);

describe('buildLinkedNetwork: the v5 workbook against the flat sheet', () => {
  it('reads the same options, settings, fields, paths and recommendations', () => {
    expect(linked.settings).toEqual(flat.settings);
    expect(rowless(linked.lists)).toEqual(rowless(flat.lists));
    expect(rowless(linked.fields)).toEqual(rowless(flat.fields));
    expect(linked.paths.map(library)).toEqual(flat.paths.map(library));
    const head = (r: Recommendation) => rowless({ ...r, points: [] });
    expect(linked.recommendations.map(head)).toEqual(flat.recommendations.map(head));
  });

  it('keeps every reference and adds the eight v5 cites', () => {
    const before = new Map(flat.evidence.map((e) => [e.id, rowless(e)]));
    const after = new Map(linked.evidence.map((e) => [e.id, rowless(e)]));
    for (const [id, e] of before) expect(after.get(id), id).toEqual(e);
    expect([...after.keys()].filter((id) => !before.has(id))).toEqual([
      'IFMA-FMP-RECOGNITION',
      'GMEDIA-MEDIA-REGISTRATION-CERTIFICATE',
      'SPA-PUBLIC-PROSECUTOR-HEAD',
      'SPA-PUBLIC-PROSECUTION-MEMBERS',
      'SOCPA-FELLOWSHIP-EXAM-APPLICANTS',
      'ACAMS-CAMS-EXAM-QUESTION',
      'COMPTIA-NETWORKPLUS-PREMIER',
      'IFMA-FMP-DIGITAL-CERTIFICATE',
    ]);
  });

  it('keeps the libraries, with the texts v5 made records of', () => {
    const skills = new Map(linked.skills.map((s) => [s.key, library(s)]));
    for (const s of flat.skills) expect(skills.get(s.key)).toEqual(library(s));
    expect(linked.skills.length).toBe(flat.skills.length + 4);

    // A credential's «المراجع» lists every reference of the record, so its description cites a
    // few more than it did; nothing else changes.
    const certificates = new Map(linked.certificates.map((c) => [c.key, library(c)]));
    const renamed = flat.certificates.filter((c) => !certificates.has(c.key)).map((c) => c.name.ar);
    expect(renamed).toEqual(['المدقق الرئيسي ISO 45001', 'المدقق الرئيسي ISO 9001']);
    let moreReferences = 0;
    for (const c of flat.certificates) {
      const after = certificates.get(c.key);
      if (!after) continue;
      const { evidence, ...rest } = library(c);
      expect({ ...after, evidence: undefined }).toEqual({ ...rest, evidence: undefined });
      expect(after.evidence).toEqual(expect.arrayContaining(evidence));
      if (after.evidence.length > evidence.length) moreReferences++;
    }
    expect(moreReferences).toBe(53);
    expect(linked.certificates.length).toBe(74);
  });

  it('gives every other recommendation the same points, in the same order', () => {
    let recommendations = 0;
    let same = 0;
    for (const r of flat.recommendations) {
      if (CHANGED.has(r.id)) continue;
      expect(points(linked, r.id), r.id).toEqual(points(flat, r.id));
      recommendations++;
      same += r.points.length;
    }
    expect([recommendations, same]).toEqual([259, 950]);
  });

  it('shows 1,051 of the 1,063 points as they were, and five more', () => {
    let kept = 0;
    for (const r of flat.recommendations) {
      const after = points(linked, r.id, false);
      for (const p of points(flat, r.id, false)) {
        const i = after.indexOf(p);
        if (i >= 0) {
          after.splice(i, 1);
          kept++;
        }
      }
    }
    expect(kept).toBe(1051);
    expect(flat.recommendations.reduce((n, r) => n + r.points.length, 0)).toBe(1063);
    expect(linked.recommendations.reduce((n, r) => n + r.points.length, 0)).toBe(1068);
  });

  it('keeps the points of the recommendations it orders by kind', () => {
    for (const id of REORDERED.filter((id) => !LEAD_AUDITOR.includes(id) && !NARROWER.includes(id)))
      expect(sorted(points(linked, id, false)), id).toEqual(sorted(points(flat, id, false)));
  });

  it('shows the texts that now name their library item as before', () => {
    for (const id of NOW_FROM_LIBRARY)
      expect(sorted(points(linked, id, false)), id).toEqual(sorted(points(flat, id, false)));
    expect(rec(linked, 'R002').points.find((p) => p.kind === 'skill')?.skill?.name.ar).toBe(
      'حدّد الكفاءات التي يحتاجها هدفك، ولا تقتصر على المهارات التقنية.'
    );
  });

  it('splits the lead auditor point into the course and PECB’s credential', () => {
    for (const id of LEAD_AUDITOR) {
      const before = rec(flat, id).points.find((p) => p.certificate?.name.ar.startsWith('المدقق الرئيسي'))!;
      const after = rec(linked, id).points;
      const course = after.find((p) => p.certificate?.name.ar.startsWith('دورة المدقق الرئيسي'))!;
      const credential = after.find((p) => p.certificate?.name.ar.endsWith('المعتمد من PECB'))!;
      expect(course.kind, id).toBe('course');
      expect([course.why, course.need, course.productIds], id).toEqual([before.why, before.need, before.productIds]);
      expect(course.evidence.map((e) => e.id), id).toEqual(expect.arrayContaining(before.evidence.map((e) => e.id)));
      expect(credential.kind, id).toBe('certificate');
      expect(credential.sourced, id).toBe(true);
      expect(credential.certificate?.requiredYears?.get('*'), id).toBe(5);
      expect(credential.evidence.map((e) => e.id), id).toEqual([expect.stringMatching(/^PECB-(45001|9001)LA-REQ$/)]);
    }
  });

  it('shows IOSH Managing Safely and CELTA as courses', () => {
    for (const id of NOW_COURSES) {
      const changed = rec(linked, id).points.filter((p) => ['IOSH Managing Safely', 'CELTA'].includes(p.certificate?.name.ar ?? ''));
      expect(changed.length, id).toBe(1);
      expect(changed[0].kind, id).toBe('course');
      const before = rec(flat, id).points.find((p) => p.certificate?.name.ar === changed[0].certificate?.name.ar)!;
      expect({ ...view(changed[0]), kind: 'certificate' }, id).toEqual(view(before));
    }
  });

  it('names «عضو النيابة العامة» among the narrower occupations, on the prosecution’s pages', () => {
    for (const id of NARROWER) {
      const before = rec(flat, id).points.find((p) => p.text.ar.startsWith('تعرّف على مهن أدق'))!;
      const after = rec(linked, id).points.find((p) => p.text.ar.startsWith('تعرّف على مهن أدق'))!;
      expect(after.text.ar).toBe(before.text.ar.replace('النائب العام', 'عضو النيابة العامة'));
      expect([after.text.en, after.why]).toEqual([before.text.en, before.why]);
      expect(after.evidence.map((e) => e.id)).toEqual([
        'ESCO-101-N',
        'SPA-PUBLIC-PROSECUTOR-HEAD',
        'SPA-PUBLIC-PROSECUTION-MEMBERS',
      ]);
    }
  });
});

describe('buildLinkedNetwork: what it tells the editor', () => {
  const at = (n: CareerNetwork, tab: string) => n.problems.filter((p) => p.tab === tab);

  it('shows a credential link that repeats a step once, as the step, and says where', () => {
    const repeated = linked.problems.filter((p) => p.message.includes('مكرر'));
    expect(repeated.map((p) => [p.tab, p.row, p.recommendation])).toEqual([
      [v6('ربط الوظائف بالاعتمادات'), 157, 'F07'],
      [v6('ربط الوظائف بالاعتمادات'), 158, 'F09'],
      [v6('ربط الوظائف بالاعتمادات'), 159, 'F09'],
      [v6('ربط الوظائف بالاعتمادات'), 162, 'ES051'],
      [v6('ربط الوظائف بالاعتمادات'), 161, 'ES053'],
      [v6('ربط الوظائف بالاعتمادات'), 163, 'ES109'],
      [v6('ربط الوظائف بالاعتمادات'), 164, 'ES205'],
      [v6('ربط الوظائف بالاعتمادات'), 160, 'A05'],
    ]);
    expect(rec(linked, 'A05').points.map((p) => p.kind)).toEqual(rec(flat, 'A05').points.map((p) => p.kind));
  });

  it('says the link tabs have no «الترتيب» yet', () => {
    const unnumbered = linked.problems.filter((p) => p.message.startsWith('الورقة بلا عمود «الترتيب»'));
    expect(unnumbered.map((p) => [p.level, p.tab, p.row])).toEqual([
      ['warning', v6('ربط الوظائف بالمهارات'), 1],
      ['warning', v6('ربط الوظائف بالاعتمادات'), 1],
      ['warning', v6('ربط المسارات بالتوصيات'), 1],
    ]);
  });

  it('puts the model’s findings at the rows of «الاعتمادات», in its words', () => {
    const eligibility = at(linked, v6('الاعتمادات')).filter((p) => p.message.startsWith('«شرط التقدم»'));
    expect(eligibility.map((p) => p.row)).toEqual([66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76]);
    const english = at(linked, v6('الاعتمادات')).filter((p) => p.message.includes('ينقصه الاسم بالإنجليزي'));
    expect(english.map((p) => p.row)).toEqual([70, 71]);
    expect(linked.problems).toHaveLength(25);
    expect(flat.problems).toHaveLength(0);
  });

  it('points a problem the model finds in a point at its linked row, with the linked sheet’s names', () => {
    const tables = linkedTables();
    const [step] = rowsWhere(tables, 'steps', 'recommendation_id', 'A05');
    step.cells[columnOf(tables, 'steps', 'reference_ids')] += '، NO-SUCH-REF';
    const problem = buildLinkedNetwork(tables).problems.find((p) => p.message.includes('NO-SUCH-REF'));
    expect(problem).toMatchObject({
      level: 'error',
      tab: v6('الخطوات العملية'),
      row: step.row,
      recommendation: 'A05',
      message: 'رقم الدليل «NO-SUCH-REF» غير موجود في ورقة «المراجع (v6)» أو بياناته ناقصة.',
    });
  });

  it('says which link names a credential the sheet does not have', () => {
    const tables = linkedTables();
    const [link] = rowsWhere(tables, 'credentialLinks', 'recommendation_id', 'R005');
    link.cells[columnOf(tables, 'credentialLinks', 'credential_id')] = 'CRD-999';
    const problem = buildLinkedNetwork(tables).problems.find((p) => p.message.includes('CRD-999'));
    expect(problem).toMatchObject({ level: 'error', tab: v6('ربط الوظائف بالاعتمادات'), row: link.row, recommendation: 'R005' });
  });
});

describe('placeOf: the row to fix, in the sheet being read', () => {
  const POINT_TABS = [v6('ربط الوظائف بالمهارات'), v6('ربط الوظائف بالاعتمادات'), v6('ربط المسارات بالتوصيات'), v6('الخطوات العملية'), v6('النصائح العامة')];
  const pointAt = (n: CareerNetwork, tab: string, row: number) =>
    n.recommendations.flatMap((r) => r.points).find((p) => {
      const place = placeOf(n, 'points', p.row);
      return place.tab === tab && place.row === row;
    });

  it('keeps the flat sheet’s own tab and row', () => {
    expect(placeOf(flat, 'points', 53)).toEqual({ tab: 'نقاط التوصيات', row: 53 });
    expect(placeOf(flat, 'settings')).toEqual({ tab: 'الإعدادات', row: undefined });
  });

  it('gives each point the linked row it was read from', () => {
    const tables = linkedTables();
    const names = new Map(
      tables.credentials.slice(2).map((cells) => [
        cells[columnOf(tables, 'credentials', 'credential_id')],
        cells[columnOf(tables, 'credentials', 'credential_ar')].trim(),
      ])
    );
    let links = 0;
    for (const r of linked.recommendations)
      for (const p of r.points) {
        const place = placeOf(linked, 'points', p.row);
        expect(POINT_TABS).toContain(place.tab);
        expect(place.row).toBeGreaterThan(2);
        if (place.tab !== v6('ربط الوظائف بالاعتمادات')) continue;
        const cells = tables.credentialLinks[place.row! - 1];
        expect(cells[columnOf(tables, 'credentialLinks', 'recommendation_id')]).toBe(r.id);
        expect(names.get(cells[columnOf(tables, 'credentialLinks', 'credential_id')])).toBe(p.certificate?.name.ar);
        links++;
      }
    expect(links).toBeGreaterThan(100);
  });

  it('puts fields, specialties, credentials and settings at their linked rows', () => {
    const field = linked.fields.find((f) => f.name.ar === 'الهندسة')!;
    expect(placeOf(linked, 'fields', field.row)).toEqual({ tab: v6('المجالات'), row: 3 });
    const civil = field.specialties.find((s) => s.name.ar === 'الهندسة المدنية')!;
    expect(placeOf(linked, 'specialties', civil.row)).toEqual({ tab: v6('التخصصات'), row: 3 });
    const nebosh = linked.certificates.find((c) => c.name.ar === 'NEBOSH IGC')!;
    expect(placeOf(linked, 'certificates', nebosh.row)).toEqual({ tab: v6('الاعتمادات'), row: 10 });
    expect(placeOf(linked, 'settings')).toEqual({ tab: v6('القوائم والإعدادات') });
  });

  it('reads «التوقيت» on general advice and on credential links, as every flat point had it', () => {
    const tables = linkedTables();
    const [advice] = rowsWhere(tables, 'advice', 'advice_id', 'ADV-001');
    const [aPlus] = rowsWhere(tables, 'credentials', 'credential_ar', 'CompTIA A+');
    const [link] = rowsWhere(tables, 'credentialLinks', 'credential_id', aPlus.cells[columnOf(tables, 'credentials', 'credential_id')]);
    const timing = (tab: 'advice' | 'credentialLinks', row: number, value: string) =>
      tables[tab].forEach((cells, i) => cells.push(i === 0 ? 'التوقيت' : i === 1 ? 'timing' : i + 1 === row ? value : ''));
    timing('advice', advice.row, 'لاحقًا');
    timing('credentialLinks', link.row, 'الآن');

    expect(pointAt(linked, v6('النصائح العامة'), advice.row)?.timing).toBeUndefined();
    expect(pointAt(linked, v6('ربط الوظائف بالاعتمادات'), link.row)?.timing).toBeUndefined();
    const untimed = untimedItems(linked).filter((x) => x.missing === 'timing');
    expect(untimed.map((x) => placeOf(linked, 'points', x.row))).toEqual([{ tab: v6('النصائح العامة'), row: advice.row }]);

    const n = buildLinkedNetwork(tables);
    expect(pointAt(n, v6('النصائح العامة'), advice.row)?.timing).toBe('later');
    expect(pointAt(n, v6('ربط الوظائف بالاعتمادات'), link.row)?.timing).toBe('now');
    expect(untimedItems(n).filter((x) => x.missing === 'timing')).toEqual([]);
    expect(n.problems).toHaveLength(linked.problems.length);
  });
});

describe('adaptLinkedSheet: reading the tabs', () => {
  const same = (n: CareerNetwork) => {
    for (const r of linked.recommendations) expect(points(n, r.id), r.id).toEqual(points(linked, r.id));
  };

  it('reads a sheet without the names row by its titles', () => {
    const tables = linkedTables();
    for (const rows of Object.values(tables)) rows.splice(1, 1);
    const n = buildLinkedNetwork(tables);
    same(n);
    expect(n.problems.map((p) => p.message)).toEqual(linked.problems.map((p) => p.message));
    expect(n.problems.find((p) => p.message.startsWith('«شرط التقدم»'))?.row).toBe(65);
  });

  it('reads a column by its name when an editor retitles it', () => {
    const tables = linkedTables();
    tables.credentialLinks[0][columnOf(tables, 'credentialLinks', 'why_ar')] = 'السبب';
    tables.skillLinks[0][columnOf(tables, 'skillLinks', 'relation_or_skill_level')] = 'العلاقة';
    same(buildLinkedNetwork(tables));
  });

  it('says which column is missing, in the linked tab', () => {
    const tables = linkedTables();
    const index = columnOf(tables, 'credentialLinks', 'why_ar');
    for (const cells of tables.credentialLinks) cells.splice(index, 1);
    expect(adaptLinkedSheet(tables).problems).toContainEqual({
      level: 'error',
      tab: v6('ربط الوظائف بالاعتمادات'),
      row: 1,
      message: 'العمود «لماذا (كما في الأصل)» غير موجود في صف العناوين.',
    });
  });

  it('says which tab it could not read', () => {
    const tables: Partial<LinkedTables> = linkedTables();
    delete tables.skillLinks;
    expect(buildLinkedNetwork(tables).problems[0]).toEqual({
      level: 'error',
      tab: v6('ربط الوظائف بالمهارات'),
      message: 'لم تُقرأ ورقة «ربط الوظائف بالمهارات (v6)»، ولن يرى الزائر أي توصية حتى تُقرأ.',
    });
  });

  it('follows «الترتيب» once the links are numbered', () => {
    const tables = linkedTables();
    // As v6 is to add: the column on each link tab, the links of ES064 numbered as before.
    const numbered = (tab: 'skillLinks' | 'credentialLinks' | 'pathLinks', order: (cells: string[]) => number) => {
      const rows = tables[tab];
      rows[0].push('الترتيب');
      rows[1].push('order');
      const id = rows[1].indexOf('recommendation_id');
      for (const cells of rows.slice(2)) cells.push(cells[id] === 'ES064' ? String(order(cells)) : '');
    };
    const relation = columnOf(tables, 'skillLinks', 'relation_or_skill_level');
    const credential = columnOf(tables, 'credentialLinks', 'credential');
    numbered('skillLinks', (cells) => ({ 'معرفة أساسية (ESCO)': 2, 'مهارة أساسية (ESCO)': 3 })[cells[relation]] ?? 6);
    numbered('credentialLinks', (cells) => (cells[credential].startsWith('ترخيص') ? 1 : cells[credential].startsWith('زمالة') ? 4 : 5));
    numbered('pathLinks', () => 7);
    const n = buildLinkedNetwork(tables);
    expect(points(n, 'ES064')).toEqual(points(flat, 'ES064'));
    expect(n.problems.some((p) => p.message.startsWith('الورقة بلا عمود «الترتيب»'))).toBe(false);
  });
});

describe('inOrder', () => {
  const point = (seq: number, rank: number, order?: number) => ({ seq, rank, order });

  it('keeps a numbered point at its place and fills the others by kind', () => {
    const list = [point(0, 5, 1), point(1, 2), point(2, 1), point(3, 5, 3), point(4, 7)];
    expect(inOrder(list).map((p) => p.seq)).toEqual([0, 2, 3, 1, 4]);
  });

  it('sorts by number alone when every point is numbered, and by kind when none is', () => {
    expect(inOrder([point(0, 1, 3), point(1, 8, 1), point(2, 0, 2)]).map((p) => p.seq)).toEqual([1, 2, 0]);
    expect(inOrder([point(0, 7), point(1, 1), point(2, 1)]).map((p) => p.seq)).toEqual([1, 2, 0]);
  });

  it('puts a point numbered past the end after the others', () => {
    expect(inOrder([point(0, 5, 9), point(1, 2)]).map((p) => p.seq)).toEqual([1, 0]);
  });
});
