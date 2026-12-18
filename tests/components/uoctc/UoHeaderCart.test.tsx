import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

// The header's cart count is Salla's own `<salla-cart-summary>`: it starts from the SDK's saved
// `cart.summary.count` and follows `cart::updated` by itself. On the review store it reads «٠»
// because that store has no cart; a local `cart::updated` with a count turns it into that count.
// The header must keep that widget and must not draw a count of its own beside it.
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: '/ar/certifications', search: {}, hash: '' } }),
  useNavigate: () => vi.fn(),
}));
vi.mock('@salla.sa/twilight-components-react/user-menu', () => ({ SallaUserMenu: () => null }));
vi.mock('@salla.sa/twilight-components-react/cart-summary', () => ({
  SallaCartSummary: ({ children, className }: { children?: unknown; className?: string }) => (
    <span data-testid="salla-cart-summary" className={className}>
      {children as never}
    </span>
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: {} }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: 'ar', t: (_key: string, fallback?: string) => fallback }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    store: { settings: { is_multilingual: false } },
    settings: { languages: [{ code: 'ar' }] },
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { UoHeader } = await import('../../../app/components/uoctc/UoHeader');

describe('UoHeader: the cart count', () => {
  it("shows Salla's cart widget once, with the theme's bag icon and no count of its own", () => {
    render(<UoHeader />);
    const widgets = screen.getAllByTestId('salla-cart-summary');
    expect(widgets).toHaveLength(1);
    expect(widgets[0].querySelector('svg')).toBeTruthy();
    expect(widgets[0].textContent).toBe('');
    expect(document.querySelector('.uo-header-actions')?.textContent).toBe('');
  });
});
