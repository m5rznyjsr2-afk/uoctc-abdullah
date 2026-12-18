import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';

/** The store: its category tree, each category's programs, and every category it was asked for. */
const store = vi.hoisted(() => ({
  tree: [] as unknown[],
  /** The category tree request fails. */
  treeFails: false,
  programs: new Map<number, unknown[]>(),
  failing: new Set<number>(),
  asked: [] as number[],
}));

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: {
    queries: {
      list: () => ({
        queryKey: ['categories'],
        queryFn: async () => {
          if (store.treeFails) throw new Error('unavailable');
          return store.tree;
        },
      }),
    },
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    list: vi.fn(async ({ sourceValue }: { sourceValue: number[] }) => {
      // One category per request: Salla answers several with the programs found in all of them.
      expect(sourceValue).toHaveLength(1);
      const [id] = sourceValue;
      store.asked.push(id);
      if (store.failing.has(id)) throw new Error('unavailable');
      return { items: store.programs.get(id) ?? [], next: null };
    }),
  },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
// The awarding bodies' logos come from the theme settings.
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: state.locale, t: (_key: string, fallback?: string) => fallback }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: '/ar/certifications', search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const program = (id: string, name: string, description: string, brand?: string) =>
  ({ id, name, description, url: `https://uoctc.com/p${id}`, tags: [], brand: { name: brand ?? null } }) as unknown as Product;
const iso9001 = program(
  '1',
  'ISO 9001 Lead Auditor',
  '<p>ISO 9001 Lead Auditor دورة إعداد وتأهيل مدقق رئيسي على نظام إدارة الجودة&nbsp;ISO 9001</p>'
);
const osha = program(
  '2',
  'OSHA 30_Hour_General Industry',
  'OSHA 30-Hour – General Industry برنامج تدريبي لمدة 30 ساعة في السلامة والصحة المهنية'
);
const pmp = program('3', 'PMP – Project Management Professional', 'دورة إعداد لاختبار PMP', 'PMI');

const state = { locale: 'ar', settings: {} as Record<string, unknown> };

const cat = (name: string, id: number, sub: Category[] = []): Category =>
  ({ id: `h${id}`, id_: id, name, url: `/c${id}`, sub_categories: sub }) as Category;

// «الشهادات الاحترافية» (50) and four training fields, «التشغيل والصيانة» twice as in the store.
beforeEach(() => {
  store.tree = [
    cat('الدورات التدريبية', 1, [
      cat('الهندسة', 10),
      cat('الإدارة والأعمال', 20),
      cat('القانون والأنظمة', 30),
      cat('التشغيل والصيانة', 40),
      cat('التشغيل والصيانة', 41),
    ]),
    cat('الشهادات الاحترافية', 50),
  ];
  store.programs = new Map<number, unknown[]>([
    [50, [iso9001, osha, pmp]],
    [10, [osha]],
    [20, [iso9001, pmp]],
    [30, []],
    [40, [iso9001]],
    [41, []],
  ]);
  store.failing = new Set();
  store.asked = [];
  store.treeFails = false;
  state.locale = 'ar';
  state.settings = {};
});

const { CertificationsPage, isSoldOut } = await import(
  '../../../app/components/uoctc/pages/CertificationsPage'
);
const { productSummary } = await import('../../../app/components/uoctc/productText');

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <CertificationsPage />
    </QueryClientProvider>
  );
}

// The program cards only: the page's other sections have their own headings.
const titles = () =>
  [...document.querySelectorAll('.credential-grid h3')].map((h) => h.textContent);
const ALL = [
  'ISO 9001 Lead Auditor',
  'OSHA 30_Hour_General Industry',
  'PMP – Project Management Professional',
];
const fieldSelect = () => screen.getAllByRole('combobox')[0] as HTMLSelectElement;
const pick = (name: string) => {
  const option = [...fieldSelect().querySelectorAll('option')].find((o) => o.textContent === name);
  if (!option) throw new Error(`no field option «${name}»`);
  fireEvent.change(fieldSelect(), { target: { value: option.value } });
};
const meta = () => document.querySelector('.catalog-meta span')?.textContent;

describe('CertificationsPage: the store programs', () => {
  it('lists the store programs, each card opening the program page', async () => {
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    const card = screen.getByRole('link', { name: /ISO 9001 Lead Auditor/ });
    expect(card.getAttribute('href')).toBe('https://uoctc.com/p1');
    expect(card.textContent).toContain('دورة إعداد وتأهيل مدقق رئيسي');
    expect(card.textContent).toContain('تفاصيل البرنامج');
  });

  it('asks the store for no field before one is picked, then for the picked field only', async () => {
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    // On load: the certificate list alone, not one list per field.
    expect(store.asked).toEqual([50]);
    // Every field the store has, in the site's order.
    expect([...fieldSelect().querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'جميع المجالات',
      'الهندسة',
      'الإدارة والأعمال',
      'القانون والأنظمة',
      'التشغيل والصيانة',
    ]);

    pick('الهندسة');
    expect(screen.getByText('جارٍ تحميل البرامج…')).toBeTruthy();
    await waitFor(() => expect(titles()).toEqual(['OSHA 30_Hour_General Industry']));
    expect(store.asked).toEqual([50, 10]);
    expect(meta()).toBe('الشهادات والمؤهلات المهنية — الهندسة');

    // The store holds this field twice: one request for each of its categories.
    pick('التشغيل والصيانة');
    await waitFor(() => expect(titles()).toEqual(['ISO 9001 Lead Auditor']));
    expect(store.asked).toEqual([50, 10, 40, 41]);

    // A field picked before comes from the cache.
    pick('الهندسة');
    expect(titles()).toEqual(['OSHA 30_Hour_General Industry']);
    pick('جميع المجالات');
    expect(titles()).toEqual(ALL);
    expect(store.asked).toEqual([50, 10, 40, 41]);
  });

  it('shows the empty list for a field with no certificate programs', async () => {
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    pick('القانون والأنظمة');
    await waitFor(() => expect(screen.getByText('لا توجد نتائج مطابقة لهذه الاختيارات.')).toBeTruthy());
    expect(titles()).toEqual([]);
    expect(meta()).toBe('نتائج البحث');
    expect(store.asked).toEqual([50, 30]);
  });

  it("says so when a field's programs cannot be loaded", async () => {
    store.failing.add(20);
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    pick('الإدارة والأعمال');
    await waitFor(() =>
      expect(screen.getByText('تعذّر تحميل البرامج الآن. حدّث الصفحة بعد قليل.')).toBeTruthy()
    );
    expect(titles()).toEqual([]);
  });

  it('names the fields in the language of the page, and filters by them the same way', async () => {
    state.locale = 'en';
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect([...fieldSelect().querySelectorAll('option')].map((o) => o.textContent)).toEqual([
      'All fields',
      'Engineering',
      'Management & Business',
      'Law & Regulations',
      'Operations & Maintenance',
    ]);
    pick('Engineering');
    expect(screen.getByText('Loading programs…')).toBeTruthy();
    await waitFor(() => expect(titles()).toEqual(['OSHA 30_Hour_General Industry']));
    expect(meta()).toBe('Professional certifications and qualifications — Engineering');
    pick('Law & Regulations');
    await waitFor(() => expect(screen.getByText('No results match these choices.')).toBeTruthy());
    expect(store.asked).toEqual([50, 10, 30]);
  });

  it('searches the names and descriptions, whatever the letter forms', async () => {
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    const search = screen.getByRole('searchbox');
    fireEvent.change(search, { target: { value: 'الجوده' } });
    expect(titles()).toEqual(['ISO 9001 Lead Auditor']);
    fireEvent.change(search, { target: { value: 'pmp' } });
    expect(titles()).toEqual(['PMP – Project Management Professional']);
  });

  it('filters by awarding body only when the programs carry a brand', async () => {
    const { unmount } = show();
    await waitFor(() => expect(screen.getByRole('option', { name: 'PMI' })).toBeTruthy());
    expect(screen.getByText('تصفح حسب المجال أو الجهة المانحة.')).toBeTruthy();
    unmount();

    store.programs.set(50, [iso9001, osha, { ...pmp, brand: { name: null } }]);
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(screen.getByText('تصفح حسب المجال.')).toBeTruthy();
    expect(screen.queryByRole('option', { name: 'جميع الجهات' })).toBeNull();
  });
});

describe('CertificationsPage: a sold-out program', () => {
  // ISO 45001 on the review store: the list response sends `is_out_of_stock: true`, `status: 'out'`.
  const soldOut = { ...osha, is_out_of_stock: true, is_available: false, status: 'out' } as Product;
  const marks = () =>
    [...document.querySelectorAll('.credential-grid .uo-cred-sold-out')].map((m) => [
      m.closest('.credential')?.querySelector('h3')?.textContent,
      m.textContent,
    ]);

  it('marks the sold-out card only, inside its link, in Arabic', async () => {
    store.programs.set(50, [iso9001, soldOut, pmp]);
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(marks()).toEqual([['OSHA 30_Hour_General Industry', 'نفدت الكمية']]);
    const card = screen.getByRole('link', { name: /نفدت الكمية/ });
    expect(card.getAttribute('href')).toBe('https://uoctc.com/p2');
    expect(card.closest('.credential')?.classList.contains('uo-store-credential--sold-out')).toBe(
      true
    );
  });

  it('says «Sold out» on the English page', async () => {
    state.locale = 'en';
    store.programs.set(50, [soldOut]);
    show();
    await waitFor(() => expect(marks()).toEqual([['OSHA 30_Hour_General Industry', 'Sold out']]));
  });

  it('reads the stock flag or the out statuses, and nothing else', () => {
    expect(isSoldOut({ is_out_of_stock: true, status: 'sale' })).toBe(true);
    expect(isSoldOut({ is_out_of_stock: false, status: 'out' })).toBe(true);
    expect(isSoldOut({ is_out_of_stock: false, status: 'out-and-notify' })).toBe(true);
    expect(isSoldOut({ is_out_of_stock: false, status: 'sale' })).toBe(false);
    expect(isSoldOut({} as Product)).toBe(false);
  });
});

describe('CertificationsPage: a store without the certificates category', () => {
  it('says calmly that there are no certifications, not that loading failed', async () => {
    store.tree = (store.tree as Category[]).filter((c) => c.name !== 'الشهادات الاحترافية');
    show();
    await waitFor(() =>
      expect(screen.getByText('لا توجد شهادات احترافية متاحة حاليًا.')).toBeTruthy()
    );
    expect(screen.queryByText('تعذّر تحميل البرامج الآن. حدّث الصفحة بعد قليل.')).toBeNull();
    expect(screen.queryByText('لا توجد نتائج مطابقة لهذه الاختيارات.')).toBeNull();
    expect(meta()).toBe('الشهادات والمؤهلات المهنية');
    expect(store.asked).toEqual([]);
  });

  it('in English too', async () => {
    state.locale = 'en';
    store.tree = [];
    show();
    await waitFor(() =>
      expect(screen.getByText('No professional certifications are available right now.')).toBeTruthy()
    );
    expect(screen.queryByText('No results match these choices.')).toBeNull();
  });

  it('keeps the failure text for a category request that failed', async () => {
    store.treeFails = true;
    show();
    await waitFor(() =>
      expect(screen.getByText('تعذّر تحميل البرامج الآن. حدّث الصفحة بعد قليل.')).toBeTruthy()
    );
    expect(screen.queryByText('لا توجد شهادات احترافية متاحة حاليًا.')).toBeNull();
  });
});

describe('CertificationsPage: the awarding bodies behind the heading', () => {
  const logo = (n: number) => ({
    'certifications_issuers.image': `https://cdn.example/issuer-${n}.webp`,
    'certifications_issuers.name': { ar: `جهة ${n}`, en: `Body ${n}` },
  });
  const tiles = () => [...document.querySelectorAll<HTMLImageElement>('.issuer-tile img')];
  const wall = () => document.querySelector<HTMLElement>('.aligned-issuers');

  it('shows no wall, no filter and no caption while the setting is empty', async () => {
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(wall()).toBeNull();
    expect(document.getElementById('cert-ink-only')).toBeNull();
    expect(document.querySelector('.issuer-context')).toBeNull();
    // The heading and its button stay.
    expect(screen.getByRole('heading', { level: 1, name: 'الشهادات الاحترافية' })).toBeTruthy();
    expect(document.querySelector('.pagehero .btn.gold')).not.toBeNull();
  });

  it('shows one tile per logo, its name in the page language as the text', async () => {
    state.settings = { certifications_issuers: [1, 2, 3].map(logo) };
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(tiles().map((img) => [img.getAttribute('src'), img.alt])).toEqual([
      ['https://cdn.example/issuer-1.webp', 'جهة 1'],
      ['https://cdn.example/issuer-2.webp', 'جهة 2'],
      ['https://cdn.example/issuer-3.webp', 'جهة 3'],
    ]);
    // Every tile has its size before the logo loads.
    for (const img of tiles()) {
      expect(img.getAttribute('width')).toBe('240');
      expect(img.getAttribute('height')).toBe('110');
    }
    // Fewer than a row: one row in the middle.
    expect(wall()!.classList.contains('issuer-art--few')).toBe(true);
    expect(wall()!.style.getPropertyValue('--issuer-count')).toBe('3');
    expect(document.getElementById('cert-ink-only')).not.toBeNull();
    expect(document.querySelector('.issuer-context')?.textContent).toBe(
      'جهات مانحة في مجالات مهنية متنوعة'
    );
  });

  it('reads the names in English on the English page, and fills full rows as before', async () => {
    state.locale = 'en';
    state.settings = { certifications_issuers: Array.from({ length: 20 }, (_, i) => logo(i + 1)) };
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(tiles()).toHaveLength(20);
    expect(tiles()[0].alt).toBe('Body 1');
    expect(tiles()[19].alt).toBe('Body 20');
    expect(wall()!.classList.contains('issuer-art--few')).toBe(false);
    expect(wall()!.getAttribute('style')).toBeNull();
  });

  it('leaves out a row without a logo or a name', async () => {
    state.settings = {
      certifications_issuers: [
        logo(1),
        { 'certifications_issuers.image': '', 'certifications_issuers.name': 'بلا شعار' },
        { 'certifications_issuers.image': 'https://cdn.example/x.webp' },
        { image: 'https://cdn.example/issuer-4.webp', name: 'جهة 4' },
      ],
    };
    show();
    await waitFor(() => expect(titles()).toEqual(ALL));
    expect(tiles().map((img) => img.alt)).toEqual(['جهة 1', 'جهة 4']);
  });
});

describe('productSummary', () => {
  it('drops the name the description opens with, however it is spelled', () => {
    expect(productSummary(iso9001)).toBe('دورة إعداد وتأهيل مدقق رئيسي على نظام إدارة الجودة ISO 9001');
    expect(productSummary(osha)).toBe('برنامج تدريبي لمدة 30 ساعة في السلامة والصحة المهنية');
    expect(productSummary(pmp)).toBe('دورة إعداد لاختبار PMP');
    expect(productSummary({ name: 'X', description: null } as unknown as Product)).toBe('');
  });
});
