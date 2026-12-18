import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';

/**
 * The learning platform (Learning page button, and the footer's link) and the videos (the
 * «شاهد المحتوى» button of the Certifications and Resources pages) open the addresses of the
 * merchant's `learning_platform_url` and `certifications_videos_url` settings. A store that
 * never saved them keeps the theme's addresses; saved empty, or with anything but a web
 * address, the button is not shown.
 */

const state = { locale: 'ar', settings: {} as Record<string, unknown> };
const AR = ar as Record<string, string>;
const EN = en as Record<string, string>;

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: state.locale,
    t: (key: string, fallback?: string) => (state.locale === 'en' ? EN : AR)[key] ?? fallback ?? key,
  }),
}));
vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { pathname: `/${state.locale}/learning`, search: {}, hash: '' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { LearningPage } = await import('../../../app/components/uoctc/pages/LearningPage');
const { VideoBlock } = await import('../../../app/components/uoctc/pages/CertificationsPage');
const { LEARN_URL, TIKTOK_URL } = await import('../../../app/components/uoctc/data/site');

beforeEach(() => {
  state.locale = 'ar';
  state.settings = {};
});

/** Values that hide a button: saved empty, in each shape, or not a web address. */
const HIDING = ['', '  ', null, { ar: '', en: '' }, 'javascript:alert(1)', 'data:text/html,x', 'example.com'];

describe('LearningPage: the button to the learning platform', () => {
  const button = () => document.querySelector<HTMLAnchorElement>('.learning-scene a.btn');

  it("opens the theme's platform while the setting was never saved", () => {
    render(<LearningPage />);
    expect(button()!.getAttribute('href')).toBe(LEARN_URL);
    expect(button()!.textContent).toBe(`${AR['uoctc.learning.enter']}↗`);
    expect([button()!.target, button()!.rel]).toEqual(['_blank', 'noopener']);
  });

  it('opens the saved address, in the page language when it has one per language', () => {
    state.settings = { learning_platform_url: 'https://lms.example.com/' };
    render(<LearningPage />);
    expect(button()!.getAttribute('href')).toBe('https://lms.example.com/');
    cleanup();
    state.locale = 'en';
    state.settings = {
      learning_platform_url: { ar: 'https://lms.example.com/ar', en: 'https://lms.example.com/en' },
    };
    render(<LearningPage />);
    expect(button()!.getAttribute('href')).toBe('https://lms.example.com/en');
    expect(button()!.textContent).toBe(`${EN['uoctc.learning.enter']}↗`);
  });

  it('has no button when the setting is saved empty or is not a web address', () => {
    for (const value of HIDING) {
      state.settings = { learning_platform_url: value };
      render(<LearningPage />);
      expect(button(), JSON.stringify(value)).toBeNull();
      // The rest of the page stays.
      expect(screen.getByRole('heading', { level: 2, name: AR['uoctc.learning.heading'] })).toBeTruthy();
      cleanup();
    }
  });
});

describe('VideoBlock: the «شاهد المحتوى» button', () => {
  const button = () => document.querySelector<HTMLAnchorElement>('.video-block a.btn');

  it("opens the theme's videos while the setting was never saved", () => {
    render(<VideoBlock />);
    expect(button()!.getAttribute('href')).toBe(TIKTOK_URL);
    expect(button()!.textContent).toBe(`${AR['uoctc.certifications.videos.watch']}↗`);
    expect([button()!.target, button()!.rel]).toEqual(['_blank', 'noopener']);
  });

  it('opens the saved address', () => {
    state.settings = { certifications_videos_url: 'https://www.youtube.com/@example' };
    render(<VideoBlock />);
    expect(button()!.getAttribute('href')).toBe('https://www.youtube.com/@example');
  });

  it('has no button when the setting is saved empty or is not a web address', () => {
    for (const value of HIDING) {
      state.settings = { certifications_videos_url: value };
      render(<VideoBlock />);
      expect(button(), JSON.stringify(value)).toBeNull();
      expect(screen.getByRole('heading', { name: AR['uoctc.certifications.videos.title'] })).toBeTruthy();
      cleanup();
    }
  });
});
