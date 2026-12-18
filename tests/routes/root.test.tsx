/**
 * @vitest-environment node
 */
import { describe, it, expect, vi } from 'vitest';
import type { ComponentType } from 'react';
import { renderToString } from 'react-dom/server';
import type { ThemeStylesheetProps } from '@salla.sa/twilight-theme-engine/tanstack';

const rendered = vi.hoisted(() => ({ stylesheet: null as ThemeStylesheetProps | null }));

// Stand-in for the engine's `rootHead`: the home SEO title as Organization name,
// the way `organizationSchema` writes it.
const engineRootHead = vi.hoisted(() => () => ({
  meta: [{ property: 'og:site_name', content: 'SVS STORE' }],
  scripts: [
    {
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'سلفة تمارا وتابي | كاش وحلول التقسيط المرن - SVS STORE',
      }),
    },
  ],
}));

vi.mock('@tanstack/react-router', () => ({
  Scripts: () => null,
  Outlet: () => null,
}));
vi.mock('@tanstack/react-router-devtools', () => ({ TanStackRouterDevtools: () => null }));
vi.mock('@salla.sa/twilight-theme-engine', () => ({
  TwilightProvider: ({ children }: { children?: unknown }) => children,
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({
  // Like the engine: `head: rootHead` first, then the theme's options on top.
  createTwilightRootRoute: () => (options: Record<string, unknown>) => {
    const merged = { head: engineRootHead, ...options };
    return { ...merged, options: merged };
  },
  getTwilightContext: () => ({
    locale: 'ar',
    dir: 'rtl',
    // A store that saved the starter's dark mode before twilight.json dropped it.
    settings: {
      store: { name: 'SVS STORE' },
      theme: { settings: { dark_mode: 'dark', dark_mode_toggle: true } },
    },
  }),
  ThemeStylesheet: (props: ThemeStylesheetProps) => {
    rendered.stylesheet = props;
    return null;
  },
  ThemeHeadContent: () => null,
}));
vi.mock('virtual:twilight/theme-translations', () => ({ default: {} }));
vi.mock('virtual:twilight/schema', () => ({ default: {} }));
vi.mock('../../app/components/layout/ThemeLayout', () => ({ ThemeLayout: () => null }));
vi.mock('../../app/styles/app.css?url', () => ({ default: '/app.css' }));

describe('root head', () => {
  // The UOCTC header, footer and pages are styled by the full sheet only (critical.scss has
  // none of it), so no route paints from inline critical CSS first: the full sheet blocks.
  it('blocks on the full stylesheet on every page, with no critical CSS', async () => {
    const { Route } = await import('../../app/routes/__root');
    const Shell = (Route as unknown as { shellComponent: ComponentType }).shellComponent;

    renderToString(<Shell />);

    expect(rendered.stylesheet?.href).toBe('/app.css');
    expect(rendered.stylesheet?.critical).toBeUndefined();
  });

  // The UOCTC header, footer and pages have no dark styles: <html> is light whatever the store
  // saved, and no script applies a shopper's saved choice before the first paint.
  it('renders the page light, whatever dark mode value the store saved', async () => {
    const { Route } = await import('../../app/routes/__root');
    const Shell = (Route as unknown as { shellComponent: ComponentType }).shellComponent;

    const html = renderToString(<Shell />);

    expect(html).toMatch(/<html [^>]*data-color-scheme="light"/);
    expect(html).toContain('<meta name="color-scheme" content="light"/>');
    expect(html).not.toContain('theme_color_scheme');
  });

  it('names the Organization JSON-LD after the store, not the home SEO title', async () => {
    const { Route } = await import('../../app/routes/__root');
    const head = (Route as unknown as { options: { head: (ctx: unknown) => unknown } }).options
      .head;

    const result = head({}) as { scripts: { type: string; children: string }[] };
    const organization = JSON.parse(result.scripts[0].children);

    expect(organization['@type']).toBe('Organization');
    expect(organization.name).toBe('SVS STORE');
  });
});
