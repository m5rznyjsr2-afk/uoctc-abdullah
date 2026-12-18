import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Product } from '@salla.sa/twilight-theme-engine/types';

/** The network as read, and the store's products. */
const state = vi.hoisted(() => ({
  network: undefined as unknown,
  isError: false,
  isFetching: false,
  /** How the page asked for the network. */
  options: undefined as { partial?: boolean } | undefined,
  products: new Map<number, unknown>(),
  /** The store's category tree. */
  categories: [] as unknown[],
  refetch: () => {},
}));

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: { queries: { list: () => ({ queryKey: ['categories'], queryFn: async () => state.categories }) } },
}));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({ useTheme: () => ({ settings: {} }) }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_: string, fallback?: string) => fallback }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));
vi.mock('../../../../app/components/uoctc/careerNetwork/useCareerNetwork', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCareerNetwork: (options?: { partial?: boolean }) => {
    state.options = options;
    return {
      network: state.network,
      isPending: !state.network && !state.isError,
      isError: state.isError,
      error: undefined,
      isFetching: state.isFetching,
      dataUpdatedAt: 0,
      refetch: state.refetch,
      sheetId: '1qY4S73PyiZK4OaxUoE-CcSfLjZulpxH9wlk4SCK1jEU',
    };
  },
  useNetworkProducts: () => ({ data: state.products }),
  useChoicePrograms: () => null,
}));

// The page renders the whole sheet: every recommendation, its coverage and the examples.
vi.setConfig({ testTimeout: 20_000 });

const { CareerNetworkPreviewPage } = await import(
  '../../../../app/components/uoctc/pages/CareerNetworkPreviewPage'
);
const { editRecommendation, network, sheetTables, withR007 } = await import('./fixture');
const { buildLinkedNetwork, LINKED_TABS } = await import('../../../../app/components/uoctc/careerNetwork/linkedSheet');
const { visibleFields } = await import('../../../../app/components/uoctc/careerNetwork/model');
const { columnOf, linkedTables } = await import('./linkedFixture');
type LinkedTabKey = keyof typeof LINKED_TABS;

const product = (id: number, name: string, extra: Partial<Product> = {}) =>
  ({ id: String(id), name, url: `https://uoctc.com/ar/p${id}`, is_available: true, status: 'sale', ...extra }) as unknown as Product;

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CareerNetworkPreviewPage />
    </QueryClientProvider>
  );
}

const simulator = () => screen.getByRole('region', { name: 'جرّب النتيجة' });
const preview = (id: string) =>
  fireEvent.click(
    within(within(screen.getByRole('region', { name: 'كل التوصيات' })).getByRole('row', { name: new RegExp(id) })).getByRole('button', { name: 'عاين' })
  );
const results = () => [...document.querySelectorAll<HTMLElement>('.uo-np-result .uo-network-result')];
/** Where each listed problem whose text has `message` says to look. */
const whereOf = (message: string) =>
  [...document.querySelectorAll<HTMLElement>('.uo-np-problem')]
    .filter((li) => li.textContent?.includes(message))
    .map((li) => li.querySelector('.uo-np-where')?.textContent ?? '');
/** The «الناقص» cell of a course or certificate a result cannot time. */
const untimedCell = (name: string) =>
  [...document.querySelectorAll<HTMLTableRowElement>('.uo-np-untimed tbody tr')].find((tr) =>
    tr.cells[0].textContent?.startsWith(name)
  )?.cells[2].textContent;
const pointsOf = (result: HTMLElement) => [...result.querySelectorAll<HTMLElement>('.uo-network-point')];
/** The points of the advice itself, before the field's section and the add-ons. */
const mainPoints = (result: HTMLElement) => pointsOf(result.querySelector<HTMLElement>('.uo-network-section--main')!);
const DRAFTS = 'إظهار المسودات وما ينقصه دليل';
const UNSOURCED = 'بلا دليل — لا يراه الزائر';
const tableRow = (id: string) =>
  within(screen.getByRole('region', { name: 'كل التوصيات' })).getByRole('row', { name: new RegExp(id) });

beforeEach(() => {
  state.network = network(withR007(sheetTables()));
  state.categories = [];
  state.isError = false;
  state.isFetching = false;
  state.refetch = vi.fn();
  state.options = undefined;
  state.products = new Map<number, unknown>([
    [479599495, product(479599495, 'IOSH Managing Safely')],
    [161069607, product(161069607, 'المدقق الرئيسي ISO 45001')],
    [2093401904, product(2093401904, 'التحضير لاختبار PMP')],
    [2131746586, product(2131746586, 'ISO 9001 Lead Auditor')],
    [28811098, product(28811098, 'ISO 14001 Lead Auditor')],
    [1564586116, product(1564586116, 'OSHA 30_Hour_Construction')],
    [1585232109, product(1585232109, 'OSHA 30_Hour_General Industry')],
    [1492954151, product(1492954151, 'إنشاء سيرة ذاتية احترافية متوافقة مع ATS')],
    [2133398218, product(2133398218, 'الاستشارة المهنية والتطويرية')],
  ]);
  Element.prototype.scrollIntoView = vi.fn();
});

describe('CareerNetworkPreviewPage', () => {
  it('counts the sheet and finds nothing wrong in it', () => {
    renderPage();
    // The preview reads what it can and lists the rest; the visitor's finders read the whole sheet.
    expect(state.options).toEqual({ partial: true });
    expect(screen.getByText('التوصيات: 282 منشورة، 1 مسودة، 0 موقوفة — النقاط: 1066 — الأدلة: 980')).toBeTruthy();
    expect(screen.getByText('زر الاستشارة يفتح: الاستشارة المهنية والتطويرية')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'ملاحظات على البيانات (0)' })).toBeTruthy();
  });

  it('previews a draft in both languages and both finders, and hides it from visitors', () => {
    renderPage();
    preview('R007');
    expect(results().map((r) => [r.lang, r.querySelector('h3')?.textContent])).toEqual([
      ['ar', 'من فهم المواصفة إلى قيادة التدقيق'],
      ['en', 'From understanding the standard to leading audits'],
    ]);
    for (const r of results()) {
      expect(mainPoints(r).map((li) => li.querySelectorAll('.btn').length)).toEqual([0, 0, 1]);
      // The field's own advice follows it.
      expect(r.querySelector('.uo-network-section--field')).toBeTruthy();
    }
    expect(within(simulator()).getByText(/^R007 \(مسودة\) — مطابقة مباشرة/)).toBeTruthy();

    fireEvent.click(within(simulator()).getByRole('button', { name: 'ابحث حسب مسارك المهني' }));
    expect(results()[0].querySelector('h3')?.textContent).toBe('من فهم المواصفة إلى قيادة التدقيق');

    fireEvent.click(within(simulator()).getByLabelText(DRAFTS));
    // Without drafts the specialty's own advice answers.
    expect(results()[0].querySelector('h3')?.textContent).toBe('طوّر المعارف والمهارات الأساسية في «إدارة الجودة»');
    const candidates = within(simulator()).getByRole('row', { name: /R007/ });
    expect(candidates.textContent).toContain('مسودة لا يراها الزائر');
  });

  it('counts the evidence each recommendation cites, and finds none missing', () => {
    renderPage();
    const cells = (id: string) => [...tableRow(id).querySelectorAll('td')].map((td) => td.textContent);
    expect(cells('R004')[6]).toBe('15');
    expect(cells('R007')[6]).toBe('5');
    expect(screen.getByRole('region', { name: 'كل التوصيات' }).querySelectorAll('.uo-np-missing')).toHaveLength(0);
  });

  it('shows a point without evidence here, marked, and keeps it from visitors', () => {
    const tables = sheetTables();
    const header = tables.points[0];
    const cyberRange = tables.points.find((r) => r[0] === 'R004' && r[1] === '3')!;
    cyberRange[header.indexOf('الأدلة')] = '';
    state.network = network(tables);
    renderPage();
    expect(screen.getByText(/^النقطة «تدرّب عمليًا في نطاق تدريب سيبراني \(Cyber Range\)\.» بلا دليل/)).toBeTruthy();
    expect(tableRow('R004').querySelector('.uo-np-missing')?.textContent).toBe('14 — ينقص 1');

    preview('R004');
    const [arabic] = results();
    expect(mainPoints(arabic)).toHaveLength(7);
    expect(within(mainPoints(arabic)[2]).getByText(UNSOURCED)).toBeTruthy();
    expect(arabic.querySelectorAll('.uo-network-sources details[open]').length).toBeGreaterThan(0);

    fireEvent.click(within(simulator()).getByLabelText(DRAFTS));
    // The visitor's numbers skip nothing: the hidden point cites nothing they see.
    expect(
      mainPoints(results()[0]).map((li) => [li.querySelector('h4')?.textContent, li.querySelector('.uo-network-cite')?.textContent])
    ).toEqual([
      ['أساسيات الشبكات (TCP/IP وDNS)', '[5، 6]'],
      ['التعامل مع Linux وسطر الأوامر', '[7]'],
      ['CompTIA Security+\u200E', '[2، 8]'],
      ['ISC2 CC', '[9]'],
      ['CISSP', '[10]'],
      ['CISA', '[11]'],
    ]);
    expect(within(results()[0]).queryByText(UNSOURCED)).toBeNull();
    expect(results()[0].querySelectorAll('.uo-network-sources details[open]')).toHaveLength(0);
  });

  it('shows a recommendation whose reason has no evidence here only, and says why visitors miss it', () => {
    state.network = network(editRecommendation(sheetTables(), 'R004', { 'أدلة لماذا تناسبه': '' }));
    renderPage();
    expect(screen.getByText(/«لماذا تناسبه» بلا دليل في «أدلة لماذا تناسبه»/)).toBeTruthy();
    preview('R004');
    expect(results()[0].querySelector('h3')?.textContent).toBe('ابنِ أساسك في الشبكات والأنظمة');
    expect(within(results()[0].querySelector<HTMLElement>('.uo-network-why')!).getByText(UNSOURCED)).toBeTruthy();

    fireEvent.click(within(simulator()).getByLabelText(DRAFTS));
    expect(results()[0].querySelector('h3')?.textContent).toBe('ابدأ بأساس الشبكات وأنظمة التشغيل');
    expect(within(simulator()).getByRole('row', { name: /R004/ }).textContent).toContain(
      'سببها بلا دليل، فلا يراها الزائر'
    );
  });

  it("explains why a recommendation did not show", () => {
    renderPage();
    preview('R006');
    expect(results()[0].querySelector('h3')?.textContent).toBe('طريقك إلى PMP: وثّق خبرتك أولًا');
    const [stage] = within(simulator()).getAllByRole('combobox').slice(2);
    fireEvent.change(stage, { target: { value: 'طالب' } });
    expect(within(simulator()).getByText('لا يُسأل عن الخبرة في هذه المرحلة')).toBeTruthy();
    expect(within(simulator()).getByRole('row', { name: /R006/ }).textContent).toContain(
      '«المرحلة» لا يطابق اختيار الزائر'
    );
  });

  it('shows which choices have advice of their own in each finder, and what is left', () => {
    renderPage();
    const coverage = screen.getByRole('region', { name: 'تغطية الاختيارات' });
    for (const engine of ['ابحث حسب مسارك المهني', 'ابحث حسب تخصصك']) {
      const line = within(coverage).getByText(engine).closest('li')!;
      expect(line.textContent).toContain('مجالات لها توصية عامة: 15 من 15');
      expect(line.textContent).toContain('تخصصات لها توصية خاصة: 251 من 257');
    }
    const law = within(coverage).getByRole('row', { name: /^القانون والأنظمة/ });
    expect([...law.querySelectorAll('td')].map((td) => td.textContent)).toEqual([
      'القانون والأنظمة',
      'F06',
      '13 من 14',
      'الحوكمة',
    ]);
    expect(law.className).toBe('uo-np-gap');
    expect(
      within(coverage).getByRole('heading', { name: 'شهادات ودورات لا تقول للزائر هل تفيده الآن أو لاحقًا: 17' })
    ).toBeTruthy();
    expect(within(coverage).getByRole('row', { name: /^NEBOSH IGC/ }).textContent).toContain(
      '«سنوات الخبرة المطلوبة» و«أدلة شرط التقدم»'
    );
  });

  it('says what each option changes, and finds none that changes nothing', () => {
    renderPage();
    const effects = screen.getByRole('region', { name: 'ما يغيّره كل خيار' });
    const student = within(effects).getByRole('row', { name: /^طالب/ });
    expect(student.textContent).toContain('أقسام «يناسب اختياراتك أيضًا»: A10 — ');
    expect(student.textContent).toContain('لا يُسأل عن الخبرة، وتُحسب خبرته صفرًا');
    const advance = within(effects).getByRole('row', { name: /^التقدم الوظيفي/ });
    expect(advance.textContent).toContain('يقدّم في ترتيب النقاط: شهادة ثم خطوة عملية');
    expect(effects.querySelectorAll('.uo-np-missing')).toHaveLength(0);
  });

  it('sets visitors side by side whose advice differs, and opens any of them in the simulator', () => {
    renderPage();
    const examples = screen.getByRole('region', { name: 'أمثلة تتغيّر فيها النصيحة' });
    const projects = examples.querySelector<HTMLElement>('.uo-np-example')!;
    expect(projects.querySelector('h3')?.textContent).toBe('إدارة المشاريع — الإدارة والأعمال');
    const cells = [...projects.querySelectorAll<HTMLElement>('tr[data-row="main"] td')];
    expect(cells.map((td) => td.textContent?.split(' — ')[0])).toEqual(['ES039', 'ES039', 'R006', 'ES039']);
    expect(cells.map((td) => td.classList.contains('uo-np-changed'))).toEqual([false, false, true, false]);
    const certificates = projects.querySelector<HTMLElement>('tr[data-row="certificates"]')!;
    expect(certificates.querySelectorAll('td')[0].textContent).toContain(
      'مشارك معتمد في إدارة المشاريع (CAPM) (خيار) — تفيدك الآن'
    );

    fireEvent.click(within(projects).getAllByRole('button', { name: 'جرّبها في المحاكي' })[2]);
    expect(results()[0].querySelector('h3')?.textContent).toBe('طريقك إلى PMP: وثّق خبرتك أولًا');
    expect((within(simulator()).getByLabelText(DRAFTS) as HTMLInputElement).checked).toBe(false);
  });

  it('lists the add-ons for the choices, and the ones a result has no room for', () => {
    renderPage();
    fireEvent.click(within(screen.getByRole('region', { name: 'أمثلة تتغيّر فيها النصيحة' })).getAllByRole('button', { name: 'جرّبها في المحاكي' })[2]);
    const fits = [...simulator().querySelectorAll<HTMLElement>('.uo-np-fits')].map((tr) => tr.cells[0].textContent);
    expect(fits).toContain('A06');
    expect(fits).toContain('R002');
    // The main table lists what concerns the visitor's specialty and field, and counts the rest.
    expect(within(simulator()).getByText(/^ولا تظهر هنا \d+ توصية أساسية أخرى/)).toBeTruthy();
  });

  it('lists products the store does not show, and a missing consultation', () => {
    state.products.delete(2093401904);
    state.products.set(479599495, product(479599495, 'IOSH Managing Safely', { is_available: false }));
    state.products.delete(2133398218);
    renderPage();
    // One line for each point that links the product, so each row to fix is named.
    expect(screen.getByRole('heading', { name: 'ملاحظات على البيانات (8)' })).toBeTruthy();
    expect(screen.getAllByText(/^المنتج 2093401904 لا يظهر في المتجر/)).toHaveLength(3);
    expect(screen.getAllByText(/^المنتج 479599495 \(«IOSH Managing Safely»\) غير متاح الآن/)).toHaveLength(4);
    expect(screen.getByText(/^منتج الاستشارة 2133398218 لا يظهر في المتجر أو غير متاح/)).toBeTruthy();
    for (const line of whereOf('المنتج 479599495')) expect(line).toMatch(/^«نقاط التوصيات» — صف \d+ — \S+$/);
    expect(whereOf('منتج الاستشارة 2133398218')).toEqual(['«الإعدادات»']);
    expect(untimedCell('NEBOSH IGC')).toContain('«الشهادات» — صف 7');
  });

  it('names the fields and specialties that find no store category of their name', async () => {
    state.network = buildLinkedNetwork(linkedTables());
    const cat = (name: string, id: number, sub: unknown[] = []) => ({
      id: `h${id}`,
      id_: id,
      name,
      url: `https://uoctc.com/ar/c${id}`,
      sub_categories: sub,
    });
    state.categories = [cat('الدورات التدريبية', 1, [cat('الهندسة', 10, [cat('الهندسة المدنية', 11)])])];
    renderPage();
    const engineering = visibleFields(state.network as never).find((f) => f.name.ar === 'الهندسة')!;
    const missing = engineering.specialties.length - 1;
    const line = await screen.findByText(new RegExp(`^${missing} من تخصصات «الهندسة» ليس لها تصنيف فرعي`));
    expect(line.textContent).toContain('فتعرض نتائجها برامج المجال: الهندسة المعمارية');
    expect(line.textContent).not.toContain('الهندسة المدنية،');
    expect(whereOf(`${missing} من تخصصات «الهندسة»`)).toEqual([`«${LINKED_TABS.fields.title}» — صف 3`]);
    expect(
      screen.getByText(
        'مجال «الإدارة والأعمال» ليس له تصنيف بالاسم نفسه تحت «الدورات التدريبية» في سلة، فلا تعرض نتائجه برامج من المتجر.'
      )
    ).toBeTruthy();
  });

  it('names the linked tabs and rows when the sheet has them', () => {
    const tables = linkedTables();
    state.network = buildLinkedNetwork(tables);
    state.products.set(479599495, product(479599495, 'IOSH Managing Safely', { is_available: false }));
    state.products.delete(2133398218);
    renderPage();
    // Each line names a row that holds the product, for the recommendation it names.
    const iosh = whereOf('المنتج 479599495');
    expect(iosh).toHaveLength(4);
    for (const line of iosh) {
      const [, title, row, id] = /^«(.+)» — صف (\d+) — (\S+)$/.exec(line)!;
      const tab = (Object.keys(LINKED_TABS) as LinkedTabKey[]).find((k) => LINKED_TABS[k].title === title)!;
      const cells = tables[tab][Number(row) - 1];
      expect(cells[columnOf(tables, tab, 'salla_product_ids')]).toContain('479599495');
      expect(cells[columnOf(tables, tab, 'recommendation_id')]).toBe(id);
    }
    expect(whereOf('منتج الاستشارة 2133398218')).toEqual(['«القوائم والإعدادات (v6)»']);
    // The notes name the linked tabs, and each course or certificate a result cannot time its row.
    const coverage = screen.getByRole('region', { name: 'تغطية الاختيارات' });
    expect(within(coverage).getByText(/«hide_uncovered» في «القوائم والإعدادات \(v6\)»/)).toBeTruthy();
    expect(within(coverage).getByText(/في «الاعتمادات \(v6\)»، أو حين يُكتب «التوقيت» في صف النقطة نفسها، ولو بإضافة عمود «التوقيت» لورقتها/)).toBeTruthy();
    expect(untimedCell('NEBOSH IGC')).toContain('«الاعتمادات (v6)» — صف 10');
    expect(untimedCell('إذا تكررت شهادة')).toContain('«النصائح العامة (v6)» — صف 3');
  });

  it('says how to fix a file the site cannot read, and reads it again on request', () => {
    state.network = undefined;
    state.isError = true;
    renderPage();
    expect(screen.getByText(/تأكد أن مشاركته «أي شخص لديه الرابط: عارض»/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'تحديث البيانات' }));
    expect(state.refetch).toHaveBeenCalled();
  });

  it('renders the first read as the server does, and says when it reads the file again', () => {
    // The server never fetches; a different label in the browser's first render breaks hydration.
    state.network = undefined;
    state.isFetching = true;
    const { unmount } = renderPage();
    const first = screen.getByRole('button', { name: 'تحديث البيانات' }) as HTMLButtonElement;
    expect(first.disabled).toBe(true);
    expect(screen.getByText('جارٍ قراءة الملف…')).toBeTruthy();
    unmount();

    state.network = network(sheetTables());
    renderPage();
    expect((screen.getByRole('button', { name: 'جارٍ التحديث…' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
