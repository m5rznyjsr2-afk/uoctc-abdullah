import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';

/** What the store answers, and the page language. */
const store = vi.hoisted(() => ({
  products: new Map<number, unknown>(),
  /** The store's programs of the visitor's choice, as `useChoicePrograms` gives them. */
  choice: null as unknown,
  /** What the result asked the store for. */
  asked: undefined as unknown,
  locale: 'ar',
}));

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({ useTheme: () => ({ settings: {} }) }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: store.locale, t: (_: string, fallback?: string) => fallback }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));
// Salla's answers come from `store`; which product shows is decided by the real rule.
vi.mock('../../../../app/components/uoctc/careerNetwork/useCareerNetwork', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useNetworkProducts: () => ({ data: store.products }),
  useChoicePrograms: (choice: unknown, shown: number[]) => {
    store.asked = { choice, shown };
    return store.choice;
  },
}));

const { NetworkAnswer, NetworkResult } = await import(
  '../../../../app/components/uoctc/careerNetwork/NetworkResult'
);
const { matchRecommendation } = await import('../../../../app/components/uoctc/careerNetwork/match');
const { pick, recommendationEvidence } = await import('../../../../app/components/uoctc/careerNetwork/model');

// On an Arabic page a left-to-right mark keeps the «+» of «Security+» beside the name.
const LRM = '\u200E';
const { editRecommendation, network, sheetTables } = await import('./fixture');

const sheet = network();
const CONSULTATION = 2133398218;

const product = (id: number, name: string, extra: Partial<Product> = {}) =>
  ({ id: String(id), name, url: `https://uoctc.com/ar/p${id}`, is_available: true, status: 'sale', ...extra }) as unknown as Product;

function show(
  engine: 'career' | 'specialty',
  answers: Parameters<typeof matchRecommendation>[2],
  locale: 'ar' | 'en' = 'ar',
  net = sheet
) {
  const result = matchRecommendation(net, engine, answers);
  render(<NetworkResult network={net} result={result} answers={answers} locale={locale} />);
  return result;
}

/** The advice itself: the sections after it (its field's, the add-ons) have their own. */
const main = () => document.querySelector<HTMLElement>('.uo-network-section--main')!;
const title = () => document.querySelector('.uo-network-title')?.textContent;
const points = () => [...main().querySelectorAll<HTMLElement>('.uo-network-point')];
const sections = () =>
  [...document.querySelectorAll<HTMLElement>('.uo-network-section')].map((s) => [
    s.className.replace(/^.*uo-network-section--/, ''),
    s.querySelector('h3')?.textContent,
  ]);
const sourceItems = () => [...document.querySelectorAll<HTMLElement>('.uo-network-sources li')];
const cite = (selector: string) => document.querySelector(`${selector} .uo-network-cite`)?.textContent;
const UNSOURCED = 'بلا دليل — لا يراه الزائر';

/** The sheet with parts of R004 left without evidence, and its path name typed wrong. */
function r004WithGaps() {
  const tables = sheetTables();
  const header = tables.points[0];
  tables.points.find((r) => r[0] === 'R004' && r[1] === '3')![header.indexOf('الأدلة')] = '';
  editRecommendation(tables, 'R004', { 'أدلة الخطوة التالية': '', 'المسار المقترح': 'مسار غير موجود' });
  return network(tables);
}
const programLinks = (scope: HTMLElement) =>
  within(scope).queryAllByRole('link', { name: /تفاصيل البرنامج|Program details/ });

const CYBER = { field: 'الحاسب وتقنية المعلومات', specialty: 'الأمن السيبراني' };
const SAFETY = {
  stage: 'موظف',
  qualification: 'البكالوريوس',
  experience: 'أقل من 3 سنوات',
  field: 'السلامة وإدارة المخاطر',
  specialty: 'السلامة والصحة المهنية',
  goals: ['الحصول على شهادة احترافية'],
};
const PMP = {
  stage: 'موظف',
  qualification: 'البكالوريوس',
  experience: 'من 3 إلى 5 سنوات',
  field: 'الإدارة والأعمال',
  specialty: 'إدارة المشاريع',
  goals: ['الحصول على شهادة احترافية'],
};

beforeEach(() => {
  store.locale = 'ar';
  store.choice = null;
  store.asked = undefined;
  store.products = new Map<number, unknown>([
    [479599495, product(479599495, 'IOSH Managing Safely')],
    [161069607, product(161069607, 'المدقق الرئيسي ISO 45001')],
    [2093401904, product(2093401904, 'التحضير لاختبار PMP')],
    [CONSULTATION, product(CONSULTATION, 'الاستشارة المهنية والتطويرية')],
  ]);
});

describe('NetworkResult', () => {
  it('case 1: full advice with no product, then the consultation', () => {
    show('specialty', CYBER);
    expect(title()).toBe('ابنِ أساسك في الشبكات والأنظمة');
    const tags = (li: HTMLElement) =>
      [...li.querySelectorAll('.uo-network-tags span')].map((t) => t.textContent);
    // The specialty finder asks neither stage nor experience: no certificate is timed.
    expect(points().map(tags)).toEqual([
      ['مهارة'],
      ['مهارة'],
      ['خطوة عملية'],
      ['شهادة', 'خيار'],
      ['شهادة', 'خيار'],
      ['شهادة', 'خيار'],
      ['شهادة', 'خيار'],
    ]);
    // The field's advice follows, without the skills the advice already gave.
    expect(sections()).toEqual([
      ['main', 'ابنِ أساسك في الشبكات والأنظمة'],
      ['field', 'ابدأ بأساس الشبكات وأنظمة التشغيل'],
    ]);
    const fieldPoints = [...document.querySelectorAll('.uo-network-section--field .uo-network-point h4')].map(
      (h) => h.textContent
    );
    expect(fieldPoints).not.toContain('أساسيات الشبكات (TCP/IP وDNS)');
    expect(fieldPoints).toContain(`CompTIA A+${LRM}`);
    expect(within(points()[3]).getByRole('heading', { level: 4 }).textContent).toBe(`CompTIA Security+${LRM}`);
    expect(programLinks(document.body)).toHaveLength(0);
    expect(
      screen.getByText(
        'إذا رغبت في مناقشة خياراتك المهنية ووضع خطة تطوير تناسب خبرتك وأهدافك، يمكنك الاطلاع على تفاصيل الاستشارة المهنية والتطويرية.'
      )
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'تفاصيل الاستشارة ←' }).getAttribute('href')).toBe(
      `https://uoctc.com/ar/p${CONSULTATION}`
    );
  });

  it('case 2: each linked point shows its program under it, with the reason', () => {
    show('career', SAFETY);
    const [first, second] = points();
    expect(programLinks(first).map((a) => a.getAttribute('href'))).toEqual(['https://uoctc.com/ar/p479599495']);
    expect(within(first).getByText('IOSH Managing Safely', { selector: 'strong' })).toBeTruthy();
    expect(within(first).getByText(/^برنامجنا مخصص للمديرين/)).toBeTruthy();
    expect(programLinks(second).map((a) => a.getAttribute('href'))).toEqual(['https://uoctc.com/ar/p161069607']);
  });

  it('case 3: the program sits under the one point it serves', () => {
    show('career', PMP);
    // The requirement stays first; the goal (a certificate) brings the certificate before the skill.
    expect(points().map((li) => programLinks(li).length)).toEqual([0, 1, 0]);
    expect(within(points()[0]).getByText('شرط')).toBeTruthy();
    expect(within(points()[1]).getByText('إدارة المشاريع الاحترافية (PMP)', { selector: 'h4' })).toBeTruthy();
  });

  it('drops the button of a hidden, unavailable or unknown product and keeps the advice', () => {
    store.products.set(479599495, product(479599495, 'IOSH Managing Safely', { status: 'hidden' }));
    store.products.set(161069607, product(161069607, 'ISO 45001', { is_available: false }));
    show('career', SAFETY);
    expect(programLinks(document.body)).toHaveLength(0);
    expect(within(points()[0]).getByRole('heading', { level: 4 }).textContent).toBe('IOSH Managing Safely');
    store.products.delete(2093401904);
    render(<NetworkResult network={sheet} result={matchRecommendation(sheet, 'career', PMP)} answers={PMP} locale="ar" />);
    expect(programLinks(document.body)).toHaveLength(0);
  });

  it('shows no consultation while its product is missing or unavailable', () => {
    store.products.delete(CONSULTATION);
    show('specialty', CYBER);
    expect(screen.queryByRole('link', { name: /تفاصيل الاستشارة/ })).toBeNull();
    expect(screen.queryByText(/الاستشارة المهنية والتطويرية\.$/)).toBeNull();
  });

  it('reads in English, left to right', () => {
    const { container } = render(
      <NetworkResult
        network={sheet}
        result={matchRecommendation(sheet, 'career', PMP)}
        answers={PMP}
        locale="en"
      />
    );
    const root = container.querySelector('.uo-network-result')!;
    expect(root.getAttribute('dir')).toBe('ltr');
    expect(root.getAttribute('lang')).toBe('en');
    expect(title()).toBe('Your route to the PMP: document your experience first');
    expect(within(main()).getByText('Required')).toBeTruthy();
    expect(within(main()).getByRole('link', { name: 'Program details →' })).toBeTruthy();
    expect(within(main()).getByText('Useful now')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Consultation details →' })).toBeTruthy();
  });

  it("tells the visitor when the field's advice stands in for their specialty", () => {
    // Every specialty a visitor can pick has advice of its own; here it is stopped.
    const bare = network(editRecommendation(sheetTables(), 'ES087', { الحالة: 'موقوف' }));
    show('specialty', { field: 'الحاسب وتقنية المعلومات', specialty: 'الشبكات' }, 'ar', bare);
    expect(title()).toBe('ابدأ بأساس الشبكات وأنظمة التشغيل');
    expect(
      screen.getByText(
        'لا تتوفر لدينا توصية خاصة بتخصص «الشبكات» حتى الآن، وهذه توصيتنا العامة لمجال «الحاسب وتقنية المعلومات».'
      )
    ).toBeTruthy();
  });

  it('ends each part with the numbers of its sources, then lists each page once with its link and quotes', () => {
    const result = show('specialty', CYBER);
    expect(screen.getByRole('heading', { level: 4, name: 'المصادر' })).toBeTruthy();
    // The evidence by page, in reading order: two quotes from one page are one source. R004's own
    // come first; then its field's advice (R003); the next step, read last, ends the list.
    const pages = [
      ['NICE-DCS-NET', 'NICE-DCS-OS'],
      ['BLS-INFOSEC-PATH', 'BLS-INFOSEC-CERT'],
      ['NCA-PD-D-001-AR'],
      ['NCA-PD-D-001-EN'],
      ['CF-IP'],
      ['CF-DNS'],
      ['UBUNTU-CLI'],
      ['NIST-CYBER-RANGE'],
      ['COMPTIA-SECPLUS'],
      ['ISC2-CC'],
      ['ISC2-CISSP-ASSOCIATE-PATH', 'ISC2-CISSP-EXPERIENCE'],
      ['ISACA-CISA-EXAM-OPEN', 'ISACA-CISA-EXPERIENCE'],
      ['COMPTIA-APLUS'],
      ['ESCO-079-E'],
      ['ESCO-081-E'],
      ['ESCO-082-E'],
      ['UBUNTU-VM'],
    ];
    // Every evidence the advice cites is listed, once.
    for (const e of recommendationEvidence(result.rec!)) expect(pages.flat()).toContain(e.id);
    expect(new Set(pages.flat()).size).toBe(pages.flat().length);
    const byId = new Map(sheet.evidence.map((e) => [e.id, e] as const));
    const items = sourceItems();
    expect(items.map((li) => li.querySelector('.uo-network-source-number')?.textContent)).toEqual(
      pages.map((_, i) => `[${i + 1}]`)
    );
    items.forEach((li, i) => {
      const quotes = pages[i].map((id) => byId.get(id)!);
      const link = within(li).getByRole('link');
      expect(link.textContent).toBe(pick(quotes[0].source, 'ar'));
      expect(link.getAttribute('href')).toBe(quotes[0].url);
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener');
      expect([...li.querySelectorAll('blockquote')].map((q) => q.textContent)).toEqual(quotes.map((q) => q.quote));
      expect(li.querySelector('.uo-network-accessed')?.textContent).toBe(`تاريخ الاطلاع: ${quotes[0].accessed}`);
      // Closed for the visitor, a click away.
      expect(li.querySelector('details')?.hasAttribute('open')).toBe(false);
    });
    expect(cite('.uo-network-why')).toBe('[1، 2]');
    expect(cite('.uo-network-path')).toBe('[3، 4]');
    // A source cited again keeps its first number.
    expect(points().map((li) => li.querySelector('.uo-network-cite')?.textContent)).toEqual([
      '[5، 6]',
      '[7]',
      '[8]',
      '[2، 9]',
      '[10]',
      '[11]',
      '[12]',
    ]);
    // A certificate's eligibility cites the page that states it.
    expect(
      [...main().querySelectorAll('.uo-network-eligibility .uo-network-cite')].map((c) => c.textContent)
    ).toEqual(['[10]', '[11]', '[12]']);
    expect(cite('.uo-network-section--field .uo-network-why')).toBe('[13]');
    expect(cite('.uo-network-next')).toBe('[7، 17]');
    // The quotes keep the source's language, and the summary says which, and how many.
    expect(items[0].querySelector('blockquote')?.getAttribute('lang')).toBe('en');
    expect(items[0].querySelector('blockquote')?.getAttribute('dir')).toBe('ltr');
    expect(items[0].querySelector('summary')?.textContent).toBe('النصوص المقتبسة من المصدر (بالإنجليزية)');
    expect(items[2].querySelector('summary')?.textContent).toBe('النص المقتبس من المصدر');
    expect(items[4].querySelector('summary')?.textContent).toBe('النص المقتبس من المصدر (بالإنجليزية)');
    // No number on the program's reason: its source is the program's own page, linked beside it.
    expect(document.querySelector('.uo-network-program .uo-network-cite')).toBeNull();
  });

  it('lists the sources in English, an Arabic quote marked as such', () => {
    render(
      <NetworkResult network={sheet} result={matchRecommendation(sheet, 'specialty', CYBER)} answers={CYBER} locale="en" />
    );
    expect(screen.getByRole('heading', { level: 4, name: 'Sources' })).toBeTruthy();
    expect(cite('.uo-network-why')).toBe('[1, 2]');
    expect(sourceItems()[0].querySelector('summary')?.textContent).toBe('Quoted passages');
    const nca = sourceItems()[2];
    expect(nca.querySelector('summary')?.textContent).toBe('Quoted text (in Arabic)');
    expect(nca.querySelector('blockquote')?.getAttribute('lang')).toBe('ar');
    expect(nca.querySelector('blockquote')?.getAttribute('dir')).toBe('rtl');
    expect(nca.querySelector('.uo-network-accessed')?.textContent).toBe('Accessed 2026-12-13');
  });

  it('keeps every part without evidence from the visitor, numbering only what they see', () => {
    const gaps = r004WithGaps();
    const result = matchRecommendation(gaps, 'specialty', CYBER);
    expect(result.rec?.id).toBe('R004');
    render(<NetworkResult network={gaps} result={result} answers={CYBER} locale="ar" />);
    expect(points().map((li) => li.querySelector('h4')?.textContent)).toEqual([
      'أساسيات الشبكات (TCP/IP وDNS)',
      'التعامل مع Linux وسطر الأوامر',
      `CompTIA Security+${LRM}`,
      'ISC2 CC',
      'CISSP',
      'CISA',
    ]);
    expect(document.querySelector('.uo-network-path')).toBeNull();
    // Its next step has no evidence: the field's, which has, stands in.
    expect(document.querySelector('.uo-network-next')?.textContent).toContain(
      'جرّب Ubuntu Desktop على جهاز افتراضي باستخدام VirtualBox'
    );
    expect(screen.queryByText(UNSOURCED)).toBeNull();
    expect(cite('.uo-network-why')).toBe('[1، 2]');
    expect(points().map((li) => li.querySelector('.uo-network-cite')?.textContent)).toEqual([
      '[3، 4]',
      '[5]',
      '[2، 6]',
      '[7]',
      '[8]',
      '[9]',
    ]);
    expect(cite('.uo-network-next')).toBe('[14]');
    expect(sourceItems()).toHaveLength(14);
  });

  it('shows the preview page every part, marking those without evidence, quotes open', () => {
    const gaps = r004WithGaps();
    const result = matchRecommendation(gaps, 'specialty', CYBER);
    render(<NetworkResult network={gaps} result={result} answers={CYBER} locale="ar" preview />);
    expect(points()).toHaveLength(7);
    expect(within(points()[2]).getByText(UNSOURCED)).toBeTruthy();
    expect(within(document.querySelector<HTMLElement>('.uo-network-path')!).getByText(UNSOURCED)).toBeTruthy();
    expect(document.querySelector('.uo-network-path')?.textContent).toContain('مسار غير موجود');
    expect(within(document.querySelector<HTMLElement>('.uo-network-next')!).getByText(UNSOURCED)).toBeTruthy();
    expect(screen.getAllByText(UNSOURCED)).toHaveLength(3);
    expect(sourceItems().every((li) => li.querySelector('details')?.hasAttribute('open'))).toBe(true);
  });

  it("asks the store for the choice's programs by name, leaving out those it shows already", () => {
    show('career', SAFETY);
    expect(store.asked).toEqual({
      choice: {
        field: 'السلامة وإدارة المخاطر',
        specialty: 'السلامة والصحة المهنية',
        fieldCategory: undefined,
        specialtyCategory: undefined,
      },
      shown: expect.arrayContaining([479599495, 161069607, CONSULTATION]),
    });
  });

  it("lists the specialty's store programs after the sources, with its category, before the consultation", () => {
    store.choice = {
      level: 'specialty',
      category: { id: 'x', id_: 5, name: 'الأمن السيبراني', url: 'https://uoctc.com/ar/c5' } as Category,
      programs: [product(7, 'أساسيات الأمن السيبراني'), product(8, 'اختبار الاختراق')],
    };
    show('specialty', CYBER);
    const block = document.querySelector<HTMLElement>('.uo-network-store')!;
    expect(block.querySelector('h4')?.textContent).toBe('من برامجنا في الأمن السيبراني');
    expect(programLinks(block).map((a) => a.getAttribute('href'))).toEqual([
      'https://uoctc.com/ar/p7',
      'https://uoctc.com/ar/p8',
    ]);
    expect(screen.getByRole('link', { name: 'تصفح برامج الأمن السيبراني ←' }).getAttribute('href')).toBe(
      'https://uoctc.com/ar/c5'
    );
    const order = [...document.querySelector('.uo-network-result')!.children].map((e) => e.className);
    expect(order.indexOf('uo-network-sources')).toBeLessThan(order.indexOf('uo-network-store'));
    expect(order.indexOf('uo-network-store')).toBeLessThan(order.indexOf('uo-network-consult'));
  });

  it("names the field when the programs are its field's, in either language", () => {
    store.choice = {
      level: 'field',
      category: { id: 'y', id_: 6, name: 'الحاسب وتقنية المعلومات', url: 'https://uoctc.com/ar/c6' } as Category,
      programs: [product(9, 'مقدمة في الشبكات')],
    };
    show('specialty', CYBER);
    expect(document.querySelector('.uo-network-store h4')?.textContent).toBe(
      'من برامجنا في مجال الحاسب وتقنية المعلومات'
    );
    expect(screen.getByRole('link', { name: 'تصفح برامج الحاسب وتقنية المعلومات ←' })).toBeTruthy();
  });

  it('links the category alone when its programs are shown already or cannot be read', () => {
    store.choice = {
      level: 'specialty',
      category: { id: 'x', id_: 5, name: 'الأمن السيبراني', url: 'https://uoctc.com/ar/c5' } as Category,
      programs: [],
    };
    show('specialty', CYBER);
    expect(document.querySelector('.uo-network-store')).toBeNull();
    expect(screen.getByRole('link', { name: 'تصفح برامج الأمن السيبراني ←' })).toBeTruthy();
  });

  it('shows neither programs nor a link when the store lists none for the choice', () => {
    show('specialty', CYBER);
    expect(document.querySelector('.uo-network-store')).toBeNull();
    expect(document.querySelector('.uo-network-browse')).toBeNull();
  });
});

describe('NetworkAnswer', () => {
  it('shows nothing before the visitor asks', () => {
    const { container } = render(<NetworkAnswer engine="specialty" answers={null} network={sheet} isError={false} />);
    expect(container.textContent).toBe('');
  });

  it('waits for the network, then says when it cannot be read', () => {
    const { rerender } = render(<NetworkAnswer engine="specialty" answers={CYBER} network={undefined} isError={false} />);
    expect(screen.getByText('جارٍ تجهيز التوصية…')).toBeTruthy();
    rerender(<NetworkAnswer engine="specialty" answers={CYBER} network={undefined} isError />);
    expect(screen.getByText('تعذّر عرض التوصية الآن. حاول مرة أخرى بعد قليل.')).toBeTruthy();
  });

  it('shows published advice only', () => {
    render(<NetworkAnswer engine="specialty" answers={CYBER} network={sheet} isError={false} />);
    expect(title()).toBe('ابنِ أساسك في الشبكات والأنظمة');
  });

  it('shows no advice whose reason cites no evidence: the next that fits stands in', () => {
    const unsourced = network(editRecommendation(sheetTables(), 'R004', { 'أدلة لماذا تناسبه': '' }));
    render(<NetworkAnswer engine="specialty" answers={CYBER} network={unsourced} isError={false} />);
    expect(title()).toBe('ابدأ بأساس الشبكات وأنظمة التشغيل');
    expect(screen.queryByText('ابنِ أساسك في الشبكات والأنظمة')).toBeNull();
  });
});
