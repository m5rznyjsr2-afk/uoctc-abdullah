import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import type { ComponentType } from 'react';

/**
 * The home route: the centre's three sections (the hero, «كيف يمكننا مساعدتك؟», «اتخذ قرارك
 * المهني بمعرفة») are drawn with their defaults while the merchant placed none of them, and
 * the store's blocks go to the engine as they came.
 */

const state = {
  components: [] as { path: string }[],
  settings: {} as Record<string, unknown>,
};

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: Record<string, unknown>) => ({
    ...options,
    useLoaderData: () => ({ locale: 'ar', components: state.components, page: {} }),
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/routes/home', () => ({
  Home: {
    loader: vi.fn(),
    Component: ({ components }: { components: { path: string }[] }) => (
      <div data-testid="engine-home">{components.map((c) => c.path).join(',') || 'latest-products'}</div>
    ),
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/skeleton', () => ({ HomeSkeleton: () => null }));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ withHead: () => () => ({}) }));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookSlot: ({ name }: { name: string }) => <i data-slot={name} />,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('../../app/components/uoctc/home/UoHome', () => ({
  UoHome: () => <div data-testid="uoctc-defaults" />,
}));

const { Route } = await import('../../app/routes/index');
const Page = (Route as unknown as { component: ComponentType }).component;

beforeEach(() => {
  state.components = [];
  state.settings = {};
});

describe('home route', () => {
  it('with no block placed, draws the centre’s sections and only the hook slots', () => {
    const { container, queryByTestId } = render(<Page />);
    expect(queryByTestId('uoctc-defaults')).not.toBeNull();
    expect(queryByTestId('engine-home')).toBeNull();
    expect([...container.querySelectorAll('[data-slot]')].map((s) => s.getAttribute('data-slot'))).toEqual([
      'home:start',
      'home:content',
      'home:end',
    ]);
  });

  it('draws the centre’s sections above the store’s other blocks', () => {
    state.components = [{ path: 'uoctc-partners' }, { path: 'fixed-banner' }];
    const { container, getByTestId } = render(<Page />);
    expect(getByTestId('engine-home').textContent).toBe('uoctc-partners,fixed-banner');
    expect(container.firstElementChild!.getAttribute('data-testid')).toBe('uoctc-defaults');
  });

  it('once the merchant placed one of them, shows only the blocks they placed', () => {
    state.components = [{ path: 'fixed-banner' }, { path: 'uoctc-hero' }];
    const { queryByTestId, getByTestId } = render(<Page />);
    expect(queryByTestId('uoctc-defaults')).toBeNull();
    expect(getByTestId('engine-home').textContent).toBe('fixed-banner,uoctc-hero');
  });

  it('with the switch off, leaves the home to the engine, its fallback included', () => {
    state.settings = { uoctc_home_sections: false };
    const { queryByTestId, getByTestId } = render(<Page />);
    expect(queryByTestId('uoctc-defaults')).toBeNull();
    expect(getByTestId('engine-home').textContent).toBe('latest-products');
  });
});
