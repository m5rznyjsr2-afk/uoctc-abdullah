import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';
import type { ProgramSources } from '../../../app/components/uoctc/storeCatalog';

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const program = (id: string, name: string) =>
  ({ id, name, url: `/p${id}`, tags: [] }) as unknown as Product;
const iso45001 = program('1', 'ISO 45001');
const pmp = program('2', 'PMP');
const iso9001 = program('3', 'ISO 9001');
const course = program('4', 'استشارة تدريبية مجانية');

// A field lists its specialties' programs too, as the store does; the root lists them all.
const programsOf: Record<number, Product[]> = {
  1: [course, iso45001, pmp, iso9001],
  50: [iso45001, pmp, iso9001],
  10: [iso45001, pmp, iso9001],
  11: [pmp],
  12: [],
  30: [iso9001],
};

// The store's categories and programs; the mapping itself is the real one.
vi.mock('../../../app/components/uoctc/storeCatalog', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../../app/components/uoctc/storeCatalog')>();
  const cat = (name: string, id: number, sub: Category[] = []): Category =>
    ({ id: `h${id}`, id_: id, name, url: `/c${id}`, sub_categories: sub }) as Category;
  const map = real.mapStoreCatalog([
    cat('الدورات التدريبية', 1, [
      cat('الهندسة', 10, [cat('هندسة الغاز', 11), cat('هندسة المساحة', 12)]),
      cat('العلوم الأساسية والتطبيقية', 30),
    ]),
    cat('الشهادات الاحترافية', 50),
  ]);
  return {
    ...real,
    useStoreCatalogMap: () => ({ map, isPending: false, isError: false }),
    usePrograms: (sources: ProgramSources | null) => ({
      items: real.mergePrograms((sources?.ids ?? []).map((id) => programsOf[id] ?? [])),
      isPending: false,
      isError: false,
    }),
  };
});

const { ProgramCatalog } = await import('../../../app/components/uoctc/pages/ProgramCatalog');
const { taxonomy } = await import('../../../app/components/uoctc/data/site');
const engineering = String(taxonomy.findIndex((f) => f.name === 'الهندسة'));
const sciences = String(taxonomy.findIndex((f) => f.name === 'العلوم'));

const show = (specialty: string, field = engineering) =>
  render(
    <ProgramCatalog filters={{ field, specialty, language: '', type: '' }} onChange={() => {}} />
  );
const titles = () => screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);

describe('ProgramCatalog', () => {
  it('lists a specialty’s own programs, then the rest of its field', () => {
    show('هندسة الغاز');
    expect(titles()).toEqual(['PMP', 'برامج أخرى في مجال الهندسة', 'ISO 45001', 'ISO 9001']);
  });

  it('lists the field’s programs for a specialty with none of its own', () => {
    show('هندسة المساحة');
    expect(titles()).toEqual(['برامج مجال الهندسة', 'ISO 45001', 'PMP', 'ISO 9001']);
    expect(screen.queryByText('لا توجد برامج مطابقة للاختيارات.')).toBeNull();
  });

  it('lists the field’s programs for a specialty of a field without specialty categories', () => {
    show('الإحصاء', sciences);
    expect(titles()).toEqual(['برامج مجال العلوم', 'ISO 9001']);
  });

  it('lists a whole field once, without the extra heading', () => {
    show('');
    expect(titles()).toEqual(['ISO 45001', 'PMP', 'ISO 9001']);
  });
});

describe('ProgramCatalog: courses only', () => {
  const showAll = (field: string, coursesOnly: boolean) =>
    render(
      <ProgramCatalog
        filters={{ field, specialty: '', language: '', type: '' }}
        onChange={() => {}}
        coursesOnly={coursesOnly}
      />
    );

  it('leaves the certificates out of «جميع البرامج»', () => {
    showAll('', true);
    expect(titles()).toEqual(['استشارة تدريبية مجانية']);
  });

  it('lists courses and certificates once a field is chosen', () => {
    showAll(engineering, true);
    expect(titles()).toEqual(['ISO 45001', 'PMP', 'ISO 9001']);
  });

  it('keeps every program without the option (the business page)', () => {
    showAll('', false);
    expect(titles()).toEqual(['استشارة تدريبية مجانية', 'ISO 45001', 'PMP', 'ISO 9001']);
  });
});

describe('ProgramCatalog: the filter boxes on phones', () => {
  it('gives the field and specialty boxes the whole row, and only them', () => {
    show('هندسة الغاز');
    const labels = [...document.querySelectorAll('.program-tools > label')];
    const wide = labels.filter((l) => l.classList.contains('uo-program-tools__wide'));
    expect(wide.map((l) => l.querySelector('select')?.value)).toEqual([engineering, 'هندسة الغاز']);
    expect(wide).toHaveLength(2);
  });
});
