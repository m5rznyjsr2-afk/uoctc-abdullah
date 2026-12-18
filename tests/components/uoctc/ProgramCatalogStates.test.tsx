import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

/** What the store answers: the category tree request, and the programs request. */
const store = vi.hoisted(() => ({
  tree: null as unknown[] | null,
  treePending: false,
  treeFailed: false,
  programs: [] as unknown[],
  programsFailed: false,
}));

// The mapping of the store's categories is the real one; the requests are not made.
vi.mock('../../../app/components/uoctc/storeCatalog', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../app/components/uoctc/storeCatalog')>();
  return {
    ...real,
    useStoreCatalogMap: () => ({
      map: store.tree ? real.mapStoreCatalog(store.tree as Category[]) : null,
      isPending: store.treePending,
      isError: store.treeFailed,
    }),
    usePrograms: (sources: { ids: number[] } | null) => ({
      items: sources?.ids.length ? (store.programs as Product[]) : [],
      isPending: false,
      isError: Boolean(sources?.ids.length) && store.programsFailed,
    }),
  };
});

const { ProgramCatalog, catalogState } = await import(
  '../../../app/components/uoctc/pages/ProgramCatalog'
);

const cat = (name: string, id: number, sub: Category[] = []): Category =>
  ({ id: `h${id}`, id_: id, name, url: `/c${id}`, sub_categories: sub }) as Category;
const program = (id: string, name: string) =>
  ({ id, name, url: `/p${id}`, tags: [] }) as unknown as Product;

beforeEach(() => {
  store.tree = [cat('الدورات التدريبية', 1, [cat('الهندسة', 10)])];
  store.treePending = false;
  store.treeFailed = false;
  store.programs = [program('1', 'ISO 45001')];
  store.programsFailed = false;
});

const show = () =>
  render(
    <ProgramCatalog
      filters={{ field: '', specialty: '', language: '', type: '' }}
      onChange={() => {}}
    />
  );

const FAILED = 'تعذّر تحميل البرامج الآن. حدّث الصفحة بعد قليل.';
const UNAVAILABLE = 'لا توجد برامج تدريبية متاحة حاليًا.';

describe('ProgramCatalog: the list states', () => {
  it('lists the programs of a store with the training category', () => {
    show();
    expect(screen.getByRole('heading', { level: 3, name: 'ISO 45001' })).toBeTruthy();
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });

  it('says calmly that there are no programs when the store has no training category', () => {
    store.tree = [cat('خدمات الأفراد', 7)];
    show();
    expect(screen.getByText(UNAVAILABLE)).toBeTruthy();
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('keeps the failure text when the category request failed', () => {
    store.tree = null;
    store.treeFailed = true;
    show();
    expect(screen.getByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });

  it('keeps the failure text when the programs request failed', () => {
    store.programsFailed = true;
    show();
    expect(screen.getByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(UNAVAILABLE)).toBeNull();
  });

  it('says it is loading while the category tree is on its way', () => {
    store.tree = null;
    store.treePending = true;
    show();
    expect(screen.getByText('جارٍ تحميل البرامج…')).toBeTruthy();
  });
});

describe('catalogState', () => {
  it('puts loading first, then a failed request, then a store without the category', () => {
    expect(catalogState({ loading: true, failed: true, listed: false })).toBe('loading');
    expect(catalogState({ loading: false, failed: true, listed: false })).toBe('error');
    expect(catalogState({ loading: false, failed: true, listed: true })).toBe('error');
    expect(catalogState({ loading: false, failed: false, listed: false })).toBe('unavailable');
    expect(catalogState({ loading: false, failed: false, listed: true })).toBe('ready');
  });
});
