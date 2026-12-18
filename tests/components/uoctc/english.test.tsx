import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';
import type { CatalogFilters } from '../../../app/components/uoctc/pages/ProgramCatalog';

/** What the mocked engine and router report: the page language, the store and the address. */
const state = {
  locale: 'ar',
  multilingual: true as boolean | undefined,
  languages: [{ code: 'ar' }, { code: 'en' }] as { code: string }[] | undefined,
  location: { pathname: '/ar/business', search: {} as Record<string, string>, hash: '' },
  settings: {} as Record<string, unknown>,
};

const ARABIC = /[؀-ۿ]/;
const AR = ar as Record<string, string>;
const EN = en as Record<string, string>;

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: state.location }),
  useNavigate: () => vi.fn(),
}));

// The header's Salla widgets and hook slots are not under test here.
vi.mock('@salla.sa/twilight-components-react/user-menu', () => ({ SallaUserMenu: () => null }));
vi.mock('@salla.sa/twilight-components-react/cart-summary', () => ({
  SallaCartSummary: () => null,
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({ HookSlot: () => null }));
// Pages read logos and the business strips from the theme settings: none filled unless a test
// fills them.
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));

// As the engine does: the key in the page's language, else the Arabic text the code gives.
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: state.locale,
    t: (key: string, fallback?: string) => (state.locale === 'en' ? EN : AR)[key] ?? fallback ?? key,
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    store: { settings: { is_multilingual: state.multilingual } },
    settings: { languages: state.languages },
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({
    to,
    search,
    hash,
    children,
    reloadDocument,
    preload: _preload,
    ...rest
  }: Record<string, unknown>) => {
    const query = search ? new URLSearchParams(search as Record<string, string>).toString() : '';
    return (
      <a
        href={`${to}${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`}
        data-reload={reloadDocument ? 'yes' : undefined}
        {...rest}
      >
        {children as never}
      </a>
    );
  },
}));

// The training finders read the career guidance network: the merchant's sheet, as in its tests.
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('../../../app/components/uoctc/careerNetwork/useCareerNetwork', async (importOriginal) => {
  const { network } = await import('./careerNetwork/fixture');
  const sheet = network();
  const program = (id: number, name: string) => ({
    id: String(id),
    name,
    url: `https://uoctc.com/en/p${id}`,
    is_available: true,
  });
  const products = new Map([
    [479599495, program(479599495, 'IOSH Managing Safely')],
    [161069607, program(161069607, 'ISO 45001 Lead Auditor')],
    [2133398218, program(2133398218, 'Career and development consultation')],
  ]);
  return {
    ...(await importOriginal<object>()),
    useCareerNetwork: ({ enabled }: { enabled?: boolean } = {}) => ({
      network: enabled ? sheet : undefined,
      isError: false,
    }),
    useNetworkProducts: () => ({ data: products }),
    useChoicePrograms: () => null,
  };
});

vi.mock('../../../app/components/uoctc/pages/ProgramCatalog', () => ({
  EMPTY_FILTERS: { field: '', specialty: '', language: '', type: '' },
  ProgramCatalog: ({ filters }: { filters: CatalogFilters }) => (
    <output data-testid="catalog">{`${filters.field}|${filters.specialty}`}</output>
  ),
}));

const { LangSwitch, offersArabicAndEnglish, pathIn } = await import(
  '../../../app/components/uoctc/LangSwitch'
);
const { forwardArrow, toUoLocale, uoTitle } = await import('../../../app/components/uoctc/i18n');
const { AboutPage } = await import('../../../app/components/uoctc/pages/AboutPage');
const { BusinessPage } = await import('../../../app/components/uoctc/pages/BusinessPage');
const { TrainingPage } = await import('../../../app/components/uoctc/pages/TrainingPage');
const { UoHeader } = await import('../../../app/components/uoctc/UoHeader');

beforeEach(() => {
  state.locale = 'ar';
  state.multilingual = true;
  state.languages = [{ code: 'ar' }, { code: 'en' }];
  state.settings = {};
  state.location = { pathname: '/ar/business', search: {}, hash: '' };
  Element.prototype.scrollIntoView = vi.fn();
});

describe('English text', () => {
  it('gives every uoctc key in both locale files, the English one in English', () => {
    const keys = (o: Record<string, string>) =>
      Object.keys(o)
        .filter((k) => k.startsWith('uoctc.'))
        .sort();
    expect(keys(EN)).toEqual(keys(AR));
    // The merchant's preview pages quote the sheet's Arabic names in «», as the sheet writes
    // them, and name Arabic in Arabic over its column; nothing else in English is Arabic.
    const ownName = new Set(['uoctc.network.preview.arabic']);
    for (const key of keys(EN)) {
      expect(AR[key].trim(), key).not.toBe('');
      expect(EN[key].trim(), key).not.toBe('');
      if (!ownName.has(key)) expect(EN[key].replace(/«[^»]*»/g, ''), key).not.toMatch(ARABIC);
    }
  });

  it('reads the language, the arrow and the tab title from the address', () => {
    expect(toUoLocale('en')).toBe('en');
    expect(toUoLocale('ar')).toBe('ar');
    expect(toUoLocale(undefined)).toBe('ar');
    expect(toUoLocale('fr')).toBe('ar');
    expect(forwardArrow('ar')).toBe('←');
    expect(forwardArrow('en')).toBe('→');
    expect(uoTitle('en', 'uoctc.business.title')).toBe(
      'Business Solutions - Union of Competencies Training Center'
    );
    expect(uoTitle(undefined, 'uoctc.business.title')).toBe(
      'حلول الأعمال - مركز اتحاد الكفاءات للتدريب'
    );
  });
});

describe('Language switch', () => {
  it('gives the same page in the other language', () => {
    expect(pathIn('en', '/ar/business')).toBe('/en/business');
    expect(pathIn('ar', '/en/training')).toBe('/ar/training');
    expect(pathIn('en', '/ar')).toBe('/en');
    expect(pathIn('ar', '/en/')).toBe('/ar');
    expect(pathIn('en', '/business')).toBe('/en/business');
  });

  it('shows only on a store that offers Arabic and English', () => {
    expect(offersArabicAndEnglish(true, [{ code: 'ar' }, { code: 'en' }])).toBe(true);
    expect(offersArabicAndEnglish(false, [{ code: 'ar' }, { code: 'en' }])).toBe(false);
    expect(offersArabicAndEnglish(true, [{ code: 'ar' }])).toBe(false);
    expect(offersArabicAndEnglish(undefined, undefined)).toBe(false);

    state.languages = [{ code: 'ar' }];
    const { container } = render(<LangSwitch />);
    expect(container.innerHTML).toBe('');
  });

  it('marks Arabic and links to the English page with its query and anchor', () => {
    state.location = { pathname: '/ar/training', search: { mode: 'career' }, hash: 'navigator' };
    render(<LangSwitch />);
    const group = screen.getByRole('group', { name: 'لغة الموقع' });
    expect(within(group).getByText('عربي').getAttribute('aria-current')).toBe('true');
    const link = within(group).getByRole('link', { name: 'EN' });
    expect(link.getAttribute('href')).toBe('/en/training?mode=career#navigator');
    expect(link.getAttribute('hreflang')).toBe('en');
    expect(link.getAttribute('lang')).toBe('en');
    // A new page load, so the header, cart and page direction all start in English.
    expect(link.dataset.reload).toBe('yes');
  });

  it('in the phone menu, gives the full names and links back to Arabic', () => {
    state.locale = 'en';
    state.location = { pathname: '/en/business', search: {}, hash: '' };
    render(<LangSwitch full />);
    const group = screen.getByRole('group', { name: 'Site language' });
    expect(within(group).getByText('English').getAttribute('aria-current')).toBe('true');
    expect(within(group).getByRole('link', { name: 'العربية' }).getAttribute('href')).toBe(
      '/ar/business'
    );
  });
});

describe('Header logo', () => {
  it('shows the Arabic logo (G on the right) on Arabic pages', () => {
    render(<UoHeader />);
    const logo = screen.getByAltText('مركز اتحاد الكفاءات للتدريب') as HTMLImageElement;
    expect(logo.getAttribute('src')).toMatch(/header-logo-ar\.webp$/);
    expect([logo.width, logo.height]).toEqual([1310, 190]);
    expect(screen.queryByText('UOCTC')).toBeNull();
  });

  it('shows the English logo (G on the left) on English pages', () => {
    state.locale = 'en';
    state.location = { pathname: '/en/business', search: {}, hash: '' };
    render(<UoHeader />);
    const logo = screen.getByAltText('Union of Competencies Training Center') as HTMLImageElement;
    expect(logo.getAttribute('src')).toMatch(/header-logo-en\.webp$/);
    expect([logo.width, logo.height]).toEqual([1200, 400]);
    // The short name follows the full name, on the same line.
    expect(logo.nextElementSibling?.textContent).toBe('UOCTC');
  });
});

describe('Header in English', () => {
  beforeEach(() => {
    state.locale = 'en';
    state.location = { pathname: '/en/business', search: {}, hash: '' };
  });

  it('names the six sections of the menu in English', () => {
    render(<UoHeader />);
    const menu = [
      ['About Us', '/about'],
      ['Training & Development', '/training'],
      ['Professional Certifications', '/certifications'],
      ['Career Services', '/professional'],
      ['Business Solutions', '/business'],
      ['Knowledge & Resources', '/resources'],
    ];
    for (const [name, href] of menu) {
      expect(screen.getByRole('link', { name }).getAttribute('href'), name).toBe(href);
    }
  });

  it('finds a specialty by its English or its Arabic name, and opens it by its store name', () => {
    const { container } = render(<UoHeader />);
    const input = container.querySelector<HTMLInputElement>('#searchInput')!;
    const results = container.querySelector<HTMLElement>('#searchResults')!;
    for (const query of ['civil eng', 'الهندسة المدنية']) {
      fireEvent.change(input, { target: { value: query } });
      const link = within(results).getByRole('link', { name: 'Civil Engineering →', hidden: true });
      const target = new URL(link.getAttribute('href')!, 'https://uoctc.com');
      expect(target.pathname).toBe('/training');
      expect(target.searchParams.get('specialty')).toBe('الهندسة المدنية');
      expect(target.hash).toBe('#navigator');
    }
  });
});

describe('English pages', () => {
  beforeEach(() => {
    state.locale = 'en';
  });

  it('About: English copy, the supervision line with the short name, English image text', () => {
    state.location = { pathname: '/en/about', search: {}, hash: '' };
    state.settings = { about_supervisor_mark: 'https://cdn.example/mark.webp' };
    render(<AboutPage />);
    expect(screen.getByText('Under the supervision of TVTC')).toBeTruthy();
    expect(screen.getByAltText('TVTC logo').getAttribute('src')).toBe(
      'https://cdn.example/mark.webp'
    );
    expect(screen.getByRole('heading', { name: 'Our vision' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('href')).toBe('/');
    expect(document.body.textContent).not.toMatch(/licen[cs]ed/i);
  });

  it('Business: the four screens in English, with the quote request and the phone', () => {
    state.location = { pathname: '/en/business', search: {}, hash: '' };
    render(<BusinessPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Business Solutions' })).toBeTruthy();
    expect(
      screen.getByText("Building competencies in line with your organization's goals.")
    ).toBeTruthy();
    for (const name of ['Training expertise', 'Training fields', 'Training solutions']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeTruthy();
    }
    expect(screen.getByRole('heading', { level: 3, name: 'Artificial intelligence' })).toBeTruthy();
    expect(screen.getByText('Our approach:')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Request a quote' }).getAttribute('href')).toBe(
      'mailto:uoctc@hotmail.com?subject=Request%20a%20quote'
    );
    expect(
      screen.getByRole('link', { name: "Call the center's mobile: +966 53 940 2027" })
    ).toBeTruthy();
    expect(document.body.textContent).not.toMatch(ARABIC);
  });

  it('Training: English steps, choices and advice, matched by the Arabic names', () => {
    render(<TrainingPage search={{ mode: 'career' }} />);
    const panel = screen.getByRole('tabpanel', { name: 'Search by career path' });
    expect(within(panel).getByText('Step 1 of 3 — Career stage')).toBeTruthy();
    const stage = within(panel).getByRole('option', { name: 'Employee' }) as HTMLOptionElement;
    expect(stage.value).toBe('موظف');
    const [stageSelect, , fieldSelect, specialtySelect] = within(panel).getAllByRole('combobox', {
      hidden: true,
    });
    fireEvent.change(stageSelect, { target: { value: stage.value } });

    const next = within(panel).getByRole('button', { name: 'Next →' });
    fireEvent.click(next);
    const field = within(panel).getByRole('option', { name: 'Safety & Risk Management' });
    fireEvent.change(fieldSelect, { target: { value: (field as HTMLOptionElement).value } });
    const specialty = within(panel).getByRole('option', { name: 'Occupational Safety & Health' });
    fireEvent.change(specialtySelect, { target: { value: (specialty as HTMLOptionElement).value } });
    fireEvent.click(next);
    expect(within(panel).getByText('Step 3 of 3 — Career goal')).toBeTruthy();
    fireEvent.click(within(panel).getByLabelText('Earn a professional certification'));
    fireEvent.click(within(panel).getByRole('button', { name: 'Show recommendations →' }));

    const result = panel.querySelector<HTMLElement>('.uo-network-result')!;
    expect(result.getAttribute('dir')).toBe('ltr');
    expect(result.querySelector('.uo-network-title')?.textContent).toBe(
      'Start with managing safety, then ISO 45001 auditing'
    );
    expect(within(result).getAllByRole('link', { name: 'Program details →' })).toHaveLength(2);
    expect(within(result).getByRole('link', { name: 'Consultation details →' })).toBeTruthy();
    // Arabic shows only in a source's own words, marked as Arabic, where the source has no English.
    const english = result.cloneNode(true) as HTMLElement;
    for (const quote of english.querySelectorAll('blockquote[lang="ar"]')) quote.remove();
    expect(english.textContent).not.toMatch(ARABIC);
    for (const quote of result.querySelectorAll('blockquote[lang="ar"]'))
      expect(quote.closest('.uo-network-sources')).toBeTruthy();
    expect(screen.getByTestId('catalog').textContent).toBe('|');
  });
});
