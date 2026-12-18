import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import type { CatalogFilters } from '../../../app/components/uoctc/pages/ProgramCatalog';
import type { CareerNetwork } from '../../../app/components/uoctc/careerNetwork/model';

/** The page's address, the network as read, and the store's products. */
const state = vi.hoisted(() => ({
  hash: '',
  network: undefined as unknown,
  isError: false,
  enabled: [] as boolean[],
  partial: [] as boolean[],
  products: new Map<number, unknown>(),
}));

vi.mock('@tanstack/react-router', () => ({
  useRouterState: ({ select }: { select: (s: unknown) => unknown }) =>
    select({ location: { hash: state.hash, pathname: '/ar/training' } }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));
vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({ useTheme: () => ({ settings: {} }) }));
vi.mock('../../../app/components/uoctc/careerNetwork/useCareerNetwork', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useCareerNetwork: ({ enabled, partial }: { enabled?: boolean; partial?: boolean } = {}) => {
    state.enabled.push(!!enabled);
    state.partial.push(!!partial);
    return { network: enabled ? state.network : undefined, isError: state.isError };
  },
  useNetworkProducts: () => ({ data: state.products }),
  useChoicePrograms: () => null,
}));

// The catalog is tested through its filters: the finders no longer narrow it.
vi.mock('../../../app/components/uoctc/pages/ProgramCatalog', () => ({
  EMPTY_FILTERS: { field: '', specialty: '', language: '', type: '' },
  ProgramCatalog: ({ filters }: { filters: CatalogFilters }) => (
    <output data-testid="catalog">{`${filters.field}|${filters.specialty}`}</output>
  ),
}));

const { TrainingPage } = await import('../../../app/components/uoctc/pages/TrainingPage');
const { taxonomy } = await import('../../../app/components/uoctc/data/site');
const { network } = await import('./careerNetwork/fixture');

const sheet: CareerNetwork = network();
const catalog = () => screen.getByTestId('catalog').textContent;
const product = (id: number, name: string) =>
  ({ id: String(id), name, url: `https://uoctc.com/ar/p${id}`, is_available: true, status: 'sale' }) as unknown as Product;

beforeEach(() => {
  state.hash = '';
  state.network = sheet;
  state.isError = false;
  state.enabled = [];
  state.partial = [];
  state.products = new Map<number, unknown>([
    [479599495, product(479599495, 'IOSH Managing Safely')],
    [161069607, product(161069607, 'المدقق الرئيسي ISO 45001')],
    [2133398218, product(2133398218, 'الاستشارة المهنية والتطويرية')],
  ]);
  Element.prototype.scrollIntoView = vi.fn();
});

function careerPanel() {
  const panel = screen.getByRole('tabpanel', { name: 'ابحث حسب مسارك المهني' });
  const selects = within(panel).getAllByRole('combobox', { hidden: true });
  return {
    panel,
    stage: selects[0],
    qualification: selects[1],
    field: selects[2],
    specialty: selects[3],
    experience: selects[4],
    next: () => fireEvent.click(within(panel).getByRole('button', { name: /^(التالي|عرض التوصيات) ←$/ })),
  };
}

describe('TrainingPage', () => {
  it('opens and closes a finder from its tab, and reads the network only once opened', () => {
    render(<TrainingPage search={{}} />);
    expect(state.enabled.every((e) => !e)).toBe(true);
    const tab = screen.getByRole('tab', { name: 'ابحث حسب مسارك المهني' });
    const panel = document.getElementById('careerPanel')!;
    expect(panel.hidden).toBe(true);
    fireEvent.click(tab);
    expect(tab.getAttribute('aria-selected')).toBe('true');
    expect(panel.hidden).toBe(false);
    expect(state.enabled.at(-1)).toBe(true);
    // The whole sheet or nothing: a visitor is never advised from part of it.
    expect(state.partial).not.toContain(true);
    fireEvent.click(tab);
    expect(tab.getAttribute('aria-selected')).toBe('false');
    expect(panel.hidden).toBe(true);
  });

  it('walks the career path to its advice: a field is required, then a goal', () => {
    render(<TrainingPage search={{ mode: 'career' }} />);
    const f = careerPanel();
    expect(within(f.panel).getByText('الخطوة 1 من 3 — المرحلة المهنية')).toBeTruthy();
    fireEvent.change(f.stage, { target: { value: 'موظف' } });
    f.next();
    expect(within(f.panel).getByText('الخطوة 2 من 3 — المجال والتخصص')).toBeTruthy();
    // An employee is asked about experience.
    expect(within(f.panel).getByText('الخبرة').closest('label')?.hidden).toBe(false);
    f.next();
    expect(within(f.panel).getByText('الخطوة 2 من 3 — المجال والتخصص')).toBeTruthy();

    fireEvent.change(f.field, { target: { value: 'السلامة وإدارة المخاطر' } });
    fireEvent.change(f.specialty, { target: { value: 'السلامة والصحة المهنية' } });
    f.next();
    expect(within(f.panel).getByText('الخطوة 3 من 3 — الهدف المهني')).toBeTruthy();

    f.next();
    expect(within(f.panel).getByText('حدد هدفًا مهنيًا')).toBeTruthy();

    fireEvent.click(within(f.panel).getByLabelText('الحصول على شهادة احترافية'));
    f.next();
    expect(within(f.panel).queryByText('حدد هدفًا مهنيًا')).toBeNull();
    expect(f.panel.querySelector('.uo-network-title')?.textContent).toBe(
      'ابدأ بإدارة السلامة، ثم التدقيق على ISO 45001'
    );
    expect(within(f.panel).getAllByRole('link', { name: 'تفاصيل البرنامج ←' })).toHaveLength(2);
    expect(within(f.panel).getByRole('link', { name: 'تفاصيل الاستشارة ←' })).toBeTruthy();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    // The programs below stay as they were: the advice does not narrow them to a near product.
    expect(catalog()).toBe('|');
  });

  it('assumes no experience for a student, so advice that needs years does not show', () => {
    render(<TrainingPage search={{ mode: 'career' }} />);
    const f = careerPanel();
    fireEvent.change(f.qualification, { target: { value: 'البكالوريوس' } });
    f.next();
    expect(within(f.panel).getByText('الخبرة').closest('label')?.hidden).toBe(true);
    fireEvent.change(f.field, { target: { value: 'الإدارة والأعمال' } });
    fireEvent.change(f.specialty, { target: { value: 'إدارة المشاريع' } });
    f.next();
    fireEvent.click(within(f.panel).getByLabelText('الحصول على شهادة احترافية'));
    f.next();
    // The specialty's own advice answers, not the one that asks for years of experience.
    expect(f.panel.querySelector('.uo-network-title')?.textContent).toBe(
      'طوّر المعارف والمهارات الأساسية في «إدارة المشاريع»'
    );
    expect(f.panel.textContent).not.toContain('طريقك إلى PMP: وثّق خبرتك أولًا');
    const pmp = [...f.panel.querySelectorAll<HTMLElement>('.uo-network-section--main .uo-network-point')].find(
      (li) => li.querySelector('h4')?.textContent?.startsWith('إدارة المشاريع الاحترافية (PMP)')
    );
    expect(pmp?.textContent).toContain('خيار لاحق');
  });

  it('a change of answer clears the advice until it is asked again', () => {
    render(<TrainingPage search={{ mode: 'career' }} />);
    const f = careerPanel();
    f.next();
    fireEvent.change(f.field, { target: { value: 'الهندسة' } });
    f.next();
    fireEvent.click(within(f.panel).getByLabelText('تطوير مهاراتي المهنية'));
    f.next();
    expect(f.panel.querySelector('.uo-network-title')).toBeTruthy();
    fireEvent.click(within(f.panel).getByRole('button', { name: 'السابق' }));
    expect(within(f.panel).queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('gives the specialty its own advice in «ابحث حسب تخصصك»', () => {
    const field = taxonomy.findIndex((x) => x.name === 'الحاسب وتقنية المعلومات');
    render(<TrainingPage search={{ mode: 'specialty', field, specialty: 'الأمن السيبراني' }} />);
    const panel = screen.getByRole('tabpanel', { name: 'ابحث حسب تخصصك' });
    // The site search fills the choice; the visitor asks for the result.
    expect(within(panel).queryByRole('heading', { level: 3 })).toBeNull();
    fireEvent.click(within(panel).getByRole('button', { name: 'عرض النتيجة ←' }));
    expect(panel.querySelector('.uo-network-title')?.textContent).toBe('ابنِ أساسك في الشبكات والأنظمة');
    expect(within(panel).queryAllByRole('link', { name: 'تفاصيل البرنامج ←' })).toHaveLength(0);
    expect(within(panel).getByRole('link', { name: 'تفاصيل الاستشارة ←' })).toBeTruthy();
    expect(catalog()).toBe('|');

    const [, specialty] = within(panel).getAllByRole('combobox');
    fireEvent.change(specialty, { target: { value: 'الشبكات' } });
    expect(within(panel).queryByRole('heading', { level: 3 })).toBeNull();
  });

  it('asks for a field before showing a result', () => {
    render(<TrainingPage search={{ mode: 'specialty' }} />);
    const panel = screen.getByRole('tabpanel', { name: 'ابحث حسب تخصصك' });
    fireEvent.click(within(panel).getByRole('button', { name: 'عرض النتيجة ←' }));
    expect(within(panel).queryByRole('heading', { level: 3 })).toBeNull();
    expect(document.activeElement).toBe(within(panel).getAllByRole('combobox')[0]);
  });

  it('keeps its questions while the network loads, and says when it cannot be read', () => {
    state.network = undefined;
    render(<TrainingPage search={{ mode: 'specialty' }} />);
    const panel = screen.getByRole('tabpanel', { name: 'ابحث حسب تخصصك' });
    const [field] = within(panel).getAllByRole('combobox');
    expect(within(field).getAllByRole('option')).toHaveLength(taxonomy.length + 1);
    fireEvent.change(field, { target: { value: 'الهندسة' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'عرض النتيجة ←' }));
    expect(within(panel).getByText('جارٍ تجهيز التوصية…')).toBeTruthy();
  });

  it('opens the career path for links to #navigator', () => {
    state.hash = 'navigator';
    render(<TrainingPage search={{}} />);
    expect(
      screen.getByRole('tab', { name: 'ابحث حسب مسارك المهني' }).getAttribute('aria-selected')
    ).toBe('true');
  });
});
