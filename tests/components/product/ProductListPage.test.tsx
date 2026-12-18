import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import { ProductListPage } from '../../../app/components/product/ProductListPage';

// The filter column as the server sends it: the element alone, carrying only the props it gets.
vi.mock('@salla.sa/twilight-components-react/filters', () => ({
  SallaFilters: ({ id, className }: { id?: string; className?: string }) => (
    <salla-filters id={id} class={className} />
  ),
}));
vi.mock('@salla.sa/twilight-components-react', () => ({
  ItemsList: ({ className }: { className?: string }) => <div className={className} />,
  ReviewItemSkeleton: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({
  useStore: () => ({ settings: { product: { filters: true } } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (key: string, fallback?: string) => fallback ?? key }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useNavigate: () => () => {},
  useLocation: () => ({ pathname: '/c1', searchStr: '' }),
  useTwilight: () => ({ theme: { settings: {} } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/utils', () => ({
  sortOptions: () => [{ id: 'ourSuggest', name: 'Suggested' }],
  onSallaEvent: () => () => {},
  stripUnsafeHtml: (html: string) => html,
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Breadcrumb: () => null,
  NoContent: () => null,
  ProductCardSkeleton: () => null,
  Image: () => null,
  RenderWhenVisible: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/home', () => ({
  Testimonials: () => null,
  useReorderButtons: () => {},
}));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/routes/product-listing', () => ({
  useAppliedFilters: () => ({
    filters: null,
    page: null,
    lastPage: null,
    status: 'idle',
    retry: () => {},
  }),
}));
vi.mock('../../../app/components/common', () => ({
  BlockHookSlot: () => null,
  BottomSheet: () => null,
}));
vi.mock('../../../app/components/product/ProductCard', () => ({ ProductCard: () => null }));
// The category trail's parents come from the store's category tree (a query); not what this checks.
vi.mock('../../../app/hooks/useCategoryBreadcrumbPage', () => ({
  useCategoryBreadcrumbPage: (page: unknown) => page,
}));

const data = (filters: boolean) =>
  ({
    page: { title: 'Accessories' },
    source: { type: 'categories', value: '1' },
    query: { sort: 'ourSuggest', filters },
    products: [],
    pagination: { next: null },
    filters: [],
  }) as unknown as ProductListLoaderData;

describe('ProductListPage filter column', () => {
  it('is hidden on phones by its own wrapper, so the server HTML has no placeholder above the list', () => {
    const { container } = render(<ProductListPage {...data(true)} />);
    const column = container.querySelector('salla-filters#filters-menu')!;

    expect(column).not.toBeNull();
    // `SallaFilters` drops its classes until it hydrates; the hiding must not depend on them.
    expect(column.getAttribute('class')).toBeNull();
    const wrapper = column.parentElement!;
    expect(wrapper.classList.contains('hidden')).toBe(true);
    expect(wrapper.classList.contains('md:block')).toBe(true);
    // The column stays sticky on large screens.
    expect(wrapper.classList.contains('lg:sticky')).toBe(true);
    expect(wrapper.classList.contains('lg:self-start')).toBe(true);
  });

  it('has no column when the list has no filters', () => {
    const { container } = render(<ProductListPage {...data(false)} />);
    expect(container.querySelector('#filters-menu')).toBeNull();
  });
});
