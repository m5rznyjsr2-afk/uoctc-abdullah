import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ProductListSkeleton } from '../../../app/components/product/ProductListSkeleton';

vi.mock('@salla.sa/twilight-components-react', () => ({
  FiltersSkeleton: () => <div data-testid="filters" />,
  Pulse: ({ className }: { className?: string }) => (
    <div className={`s-skeleton-pulse ${className ?? ''}`} />
  ),
  ProductsListSkeleton: () => <div data-testid="list" />,
}));

describe('ProductListSkeleton', () => {
  // app/styles/uoctc/salla.css sizes `#page-main-title`; the loading title takes the same id
  // and classes as ProductListPage's, so nothing moves when the words arrive.
  it("holds the listing's title in the page's own #page-main-title", () => {
    const { container } = render(<ProductListSkeleton />);
    const titles = container.querySelectorAll('h1');
    expect(titles).toHaveLength(1);
    expect(titles[0].id).toBe('page-main-title');
    expect(titles[0].className).toBe('font-bold text-xl mb-4');
    expect(titles[0].querySelector('.s-skeleton-pulse')).not.toBeNull();
  });
});
