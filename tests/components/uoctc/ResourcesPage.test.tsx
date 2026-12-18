import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';

const state = { locale: 'ar', settings: {} as Record<string, unknown> };

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
// The fund's logo comes from the theme settings.
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: state.locale, t: (_key: string, fallback?: string) => fallback }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: `/${state.locale}/resources`, search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { ResourcesPage } = await import('../../../app/components/uoctc/pages/ResourcesPage');
const { HRDF_URL, HRDF_URL_EN } = await import('../../../app/components/uoctc/data/site');

beforeEach(() => {
  state.locale = 'ar';
  state.settings = {};
});

describe("ResourcesPage: the fund's card", () => {
  const card = () => document.querySelector<HTMLAnchorElement>('.hrdf-wordmark')!;

  it('keeps the name and the link, without a logo, while the setting is empty', () => {
    render(<ResourcesPage />);
    expect(card().querySelector('img')).toBeNull();
    expect(card().getAttribute('href')).toBe(HRDF_URL);
    expect(card().textContent).toBe('صندوق تنمية الموارد البشرية ↗');
    expect(screen.getByRole('heading', { name: 'دليل دعم الشهادات المهنية الاحترافية' })).toBeTruthy();
  });

  it("shows the merchant's logo above the name, with its text in the page language", () => {
    state.settings = { resources_hrdf_logo: 'https://cdn.example/hrdf.svg' };
    const { unmount } = render(<ResourcesPage />);
    let logo = card().querySelector('img')!;
    expect(logo.getAttribute('src')).toBe('https://cdn.example/hrdf.svg');
    expect(logo.alt).toBe('شعار صندوق تنمية الموارد البشرية – هدف');
    expect(logo.getAttribute('width')).toBe('1000');
    expect(logo.getAttribute('height')).toBe('537');
    unmount();

    state.locale = 'en';
    render(<ResourcesPage />);
    logo = card().querySelector('img')!;
    expect(logo.alt).toBe('Human Resources Development Fund (HRDF) logo');
    expect(card().getAttribute('href')).toBe(HRDF_URL_EN);
  });
});

describe('ResourcesPage: «تعرّف على الجهات المانحة»', () => {
  it('puts the short name inside the title, without a separate tag', () => {
    const { container } = render(<ResourcesPage />);
    expect(screen.getByRole('heading', { name: 'معهد إدارة المشاريع (PMI)' })).toBeTruthy();
    // A title that is the short name already is not repeated.
    expect(screen.getByRole('heading', { name: 'ISC2' })).toBeTruthy();
    expect(container.querySelector('.issuer-name')).toBeNull();
    expect(screen.getByPlaceholderText('مثل PMI أو إدارة المشاريع أو الجودة')).toBeTruthy();
  });

  it('keeps the official link inside the summary it opens', () => {
    render(<ResourcesPage />);
    const pmi = screen.getByRole('button', { name: /معهد إدارة المشاريع \(PMI\)/ });
    const detail = document.getElementById(pmi.getAttribute('aria-controls')!)!;
    expect(detail.hidden).toBe(true);
    fireEvent.click(pmi);
    expect(detail.hidden).toBe(false);
    expect(detail.querySelector('a')?.getAttribute('href')).toBe('https://www.pmi.org/certifications/');
  });

  it('in English, gives the English name with the short name', () => {
    state.locale = 'en';
    render(<ResourcesPage />);
    expect(screen.getByRole('heading', { name: 'Project Management Institute (PMI)' })).toBeTruthy();
    expect(screen.getByPlaceholderText('For example: PMI, project management or quality')).toBeTruthy();
  });

  it('in English, finds an awarding body by its English or its Arabic words', () => {
    state.locale = 'en';
    const { container } = render(<ResourcesPage />);
    const search = screen.getByPlaceholderText('For example: PMI, project management or quality');
    const grid = container.querySelector<HTMLElement>('.issuer-grid')!;
    for (const words of ['internal audit', 'التدقيق الداخلي']) {
      fireEvent.change(search, { target: { value: words } });
      const titles = within(grid).getAllByRole('heading').map((h) => h.textContent);
      expect(titles, words).toEqual(['The Institute of Internal Auditors (The IIA)']);
    }
  });
});
