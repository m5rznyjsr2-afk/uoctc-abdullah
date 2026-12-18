import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';

/** The page language and the theme settings the mocked engine reports. */
const state = { locale: 'ar', settings: {} as Record<string, unknown> };

vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ locale: state.locale, t: (_key: string, fallback?: string) => fallback }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: `/${state.locale}/about`, search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { AboutPage } = await import('../../../app/components/uoctc/pages/AboutPage');

beforeEach(() => {
  state.locale = 'ar';
  state.settings = {};
});

const line = () => document.querySelector<HTMLElement>('.supervision')!;

describe("AboutPage: the supervising body's mark", () => {
  it('shows the supervision line alone, word for word, while the setting is empty', () => {
    render(<AboutPage />);
    expect(line().querySelector('img')).toBeNull();
    expect(line().querySelector('.supervision-mark')).toBeNull();
    expect(line().textContent).toBe('تحت إشراف المؤسسة العامة للتدريب التقني والمهني');
    // The line keeps its own look: the same classes as with a mark.
    expect(line().className).toBe('supervision supervision-with-logo');
  });

  it("shows the merchant's mark beside the line, in a box of its own size", () => {
    state.settings = { about_supervisor_mark: { url: 'https://cdn.example/mark.webp' } };
    render(<AboutPage />);
    const mark = screen.getByAltText('شعار المؤسسة العامة للتدريب التقني والمهني');
    expect(mark.getAttribute('src')).toBe('https://cdn.example/mark.webp');
    expect(mark.getAttribute('width')).toBe('83');
    expect(mark.getAttribute('height')).toBe('111');
    expect(mark.closest('.supervision-mark')).not.toBeNull();
    expect(line().textContent).toBe('تحت إشراف المؤسسة العامة للتدريب التقني والمهني');
  });

  it('never says licensed', () => {
    render(<AboutPage />);
    expect(document.body.textContent).not.toContain('مرخص');
  });
});
