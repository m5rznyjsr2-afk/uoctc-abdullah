import type { ReactNode } from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';

/** The store: its category tree, each category's programs, and what the theme asked it for. */
const store = vi.hoisted(() => ({
  tree: [] as unknown[],
  programs: new Map<number, unknown[]>(),
  failing: new Set<number>(),
  asked: [] as number[],
}));

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({
  category: { queries: { list: () => ({ queryKey: ['categories'], queryFn: async () => store.tree }) } },
}));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: {
    list: vi.fn(async ({ sourceValue }: { sourceValue: number[] }) => {
      const [id] = sourceValue;
      store.asked.push(id);
      if (store.failing.has(id)) throw new Error('unavailable');
      return { items: store.programs.get(id) ?? [], next: null };
    }),
  },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({ useTheme: () => ({ settings: {} }) }));

const { useChoicePrograms, CHOICE_PROGRAMS } = await import(
  '../../../../app/components/uoctc/careerNetwork/useCareerNetwork'
);
type Choice = Parameters<typeof useChoicePrograms>[0];

function cat(name: string, id: number, sub: Category[] = []): Category {
  return { id: `h${id}`, id_: id, name, url: `https://uoctc.com/ar/c${id}`, sub_categories: sub };
}
const program = (id: number, extra: Partial<Product> = {}) =>
  ({
    id: String(id),
    name: `برنامج ${id}`,
    url: `https://uoctc.com/ar/p${id}`,
    is_available: true,
    status: 'sale',
    category: { name: 'الأمن السيبراني' },
    ...extra,
  }) as unknown as Product;

const CYBER: Choice = { field: 'الحاسب وتقنية المعلومات', specialty: 'الأمن السيبراني' };

function read(choice: Choice, shown: number[] = []) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useChoicePrograms(choice, shown), { wrapper });
}
const ids = (list: Product[] | undefined) => list?.map((p) => Number(p.id));

beforeEach(() => {
  store.tree = [
    cat('الدورات التدريبية', 1, [
      cat('الحاسب وتقنية المعلومات', 10, [cat('الأمن السيبراني', 11), cat('الشبكات', 12)]),
      cat('البيع والخدمة', 20),
    ]),
  ];
  store.programs = new Map();
  store.failing = new Set();
  store.asked = [];
});

describe('useChoicePrograms', () => {
  it("lists the specialty's own programs, at most three, none the result shows already", async () => {
    store.programs.set(11, [101, 102, 103, 104, 105].map((id) => program(id)));
    const { result } = read(CYBER, [102]);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current?.level).toBe('specialty');
    expect(result.current?.category?.url).toBe('https://uoctc.com/ar/c11');
    expect(ids(result.current?.programs)).toEqual([101, 103, 104]);
    expect(CHOICE_PROGRAMS).toBe(3);
    // The field is not asked for while the specialty lists programs.
    expect(store.asked).toEqual([11]);
  });

  it("turns to the field's programs when the specialty's category lists none it can show", async () => {
    store.programs.set(11, [program(101, { is_available: false }), program(102, { status: 'hidden' })]);
    store.programs.set(10, [program(201), program(202)]);
    const { result } = read(CYBER);
    await waitFor(() => expect(result.current?.level).toBe('field'));
    expect(result.current?.category?.url).toBe('https://uoctc.com/ar/c10');
    expect(ids(result.current?.programs)).toEqual([201, 202]);
  });

  it("takes the field's programs for a specialty the store has no category for", async () => {
    store.programs.set(20, [program(301)]);
    const { result } = read({ field: 'البيع والخدمة', specialty: 'خدمة العملاء' });
    await waitFor(() => expect(result.current?.level).toBe('field'));
    expect(ids(result.current?.programs)).toEqual([301]);
    expect(store.asked).toEqual([20]);
  });

  it('links the category alone when its programs are all shown already', async () => {
    store.programs.set(11, [program(101)]);
    const { result } = read(CYBER, [101]);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toMatchObject({ level: 'specialty', programs: [] });
    expect(result.current?.category?.url).toBe('https://uoctc.com/ar/c11');
  });

  it('links the category alone when its programs cannot be read', async () => {
    store.failing.add(11);
    const { result } = read(CYBER);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(result.current).toMatchObject({ level: 'specialty', programs: [] });
  });

  it('gives nothing when neither category lists a program, or the field is unknown', async () => {
    const empty = read(CYBER);
    await waitFor(() => expect(store.asked).toEqual([11, 10]));
    expect(empty.result.current).toBeNull();
    store.asked = [];
    const unknown = read({ field: 'مجال غير موجود' });
    const none = read(null);
    // Once the tree is read, nothing is asked for and nothing is listed.
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(store.asked).toEqual([]);
    expect(unknown.result.current).toBeNull();
    expect(none.result.current).toBeNull();
  });

  it('leaves out a program whose main category is medical, as the catalog does', async () => {
    store.tree = [
      cat('الدورات التدريبية', 1, [
        cat('الحاسب وتقنية المعلومات', 10, [cat('الأمن السيبراني', 11)]),
        cat('الصحة والطب', 40, [cat('التمريض', 41)]),
      ]),
    ];
    store.programs.set(11, [program(101, { category: { name: 'التمريض' } as never }), program(102)]);
    const { result } = read(CYBER);
    await waitFor(() => expect(result.current).not.toBeNull());
    expect(ids(result.current?.programs)).toEqual([102]);
  });
});
