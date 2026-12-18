import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import type { ProgramSources } from '../../../app/components/uoctc/storeCatalog';

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_key: string, fallback?: string) => fallback }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: '/ar/professional', search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const service = (id: string, name: string, description: string) =>
  ({ id, name, description, url: `https://uoctc.com/p${id}`, tags: [] }) as unknown as Product;
const cv = service(
  '1',
  'إنشاء سيرة ذاتية احترافية متوافقة مع ATS',
  'إنشاء سيرة ذاتية احترافية متوافقة مع ATS خلّ سيرتك الذاتية تتحدث عنك بشكل احترافي.'
);
const consultation = service(
  '2',
  'استشارة مهنية وتطويرية | 30 دقيقة',
  'استشارة مهنية وتطويرية | 30 دقيقة جلسة استشارية فردية لمدة 30 دقيقة.'
);

vi.mock('../../../app/components/uoctc/storeCatalog', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../app/components/uoctc/storeCatalog')>();
  return {
    ...real,
    useStoreCategoryId: (name: string) => ({
      id: name === real.SERVICES_CATEGORY ? 70 : undefined,
      isPending: false,
      isError: false,
    }),
    usePrograms: (sources: ProgramSources | null) => ({
      items: sources?.ids.includes(70) ? [cv, consultation] : [],
      isPending: false,
      isError: false,
    }),
  };
});

const { ProfessionalPage } = await import('../../../app/components/uoctc/pages/ProfessionalPage');

describe('ProfessionalPage', () => {
  it('keeps the banner text', () => {
    render(<ProfessionalPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'الخدمات المهنية' })).toBeTruthy();
    expect(
      screen.getByText('نساعدك على تطوير حضورك المهني والاستعداد للفرص الوظيفية.')
    ).toBeTruthy();
  });

  it('lists the store services under it, each card opening the service page', () => {
    render(<ProfessionalPage />);
    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(names).toEqual([cv.name, consultation.name]);
    const card = screen.getByRole('link', { name: /إنشاء سيرة ذاتية/ });
    expect(card.getAttribute('href')).toBe('https://uoctc.com/p1');
    expect(card.textContent).toContain('خلّ سيرتك الذاتية تتحدث عنك بشكل احترافي.');
    expect(card.textContent).toContain('تفاصيل الخدمة');
    expect(card.textContent).toContain('CV');
    const session = screen.getByRole('link', { name: /استشارة مهنية/ });
    expect(session.textContent).toContain('جلسة استشارية فردية لمدة 30 دقيقة.');
  });
});
