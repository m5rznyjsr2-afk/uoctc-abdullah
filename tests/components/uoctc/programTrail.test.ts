import { describe, expect, it, vi } from 'vitest';
import type { Page } from '@salla.sa/twilight-theme-engine/types';

// The catalog module loads the API modules; the trail does not call them.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));

const { programTrail } = await import('../../../app/components/uoctc/programTrail');

const home = { name: 'الرئيسية', url: '/' };
const pmp = { name: 'PMP', url: 'https://uoctc.com/pmp/p2093401904' };

function page(category?: { name: string; url: string }): Page {
  return {
    slug: 'product.single',
    title: 'PMP',
    breadcrumbs: category ? [home, category, pmp] : [home, pmp],
  } as Page;
}

describe('programTrail', () => {
  it('leads a program back to the training page instead of its store category', () => {
    const trail = programTrail(
      page({ name: 'القانون', url: 'https://uoctc.com/x/c900937550' }),
      'التدريب والتطوير'
    );
    expect(trail.breadcrumbs).toEqual([home, { name: 'التدريب والتطوير', url: '/training' }, pmp]);
  });

  it('names the training page in the page language', () => {
    const trail = programTrail(
      page({ name: 'القانون', url: 'https://uoctc.com/x/c900937550' }),
      'Training & Development'
    );
    expect(trail.breadcrumbs?.[1]).toEqual({ name: 'Training & Development', url: '/training' });
  });

  it('keeps the category of a product outside the training tree', () => {
    const services = page({ name: 'خدمات الأفراد', url: 'https://uoctc.com/x/c619606444' });
    expect(programTrail(services, 'التدريب والتطوير')).toBe(services);
  });

  it('keeps a trail without a category', () => {
    const bare = page();
    expect(programTrail(bare, 'التدريب والتطوير')).toBe(bare);
  });
});
