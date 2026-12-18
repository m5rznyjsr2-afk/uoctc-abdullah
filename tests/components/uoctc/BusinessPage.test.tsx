import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';

/** The page language and the theme settings the mocked engine reports. */
const state = {
  locale: 'ar',
  settings: {} as Record<string, unknown>,
};

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: state.locale,
    t: (key: string, fallback?: string) =>
      (state.locale === 'en' ? (en as Record<string, string>) : (ar as Record<string, string>))[
        key
      ] ??
      fallback ??
      key,
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: state.settings }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, children, className }: { to: string; children?: unknown; className?: string }) => (
    <a href={to} className={className}>
      {children as never}
    </a>
  ),
}));

const { BusinessPage, stripItems } = await import(
  '../../../app/components/uoctc/pages/BusinessPage'
);

const FIELDS_AR = [
  'الصحة والسلامة المهنية',
  'السلامة الكهربائية',
  'الوقاية من الحريق ومكافحته والإسعافات الأولية',
  'الجودة وتحسين العمليات',
  'الإدارة والقيادة',
  'الموارد البشرية',
  'التقنية والأمن السيبراني',
  'الذكاء الاصطناعي',
];

/** A strip row as the theme editor may save it: keys prefixed with the setting id. */
const prefixed = (id: string, n: number) => ({
  [`${id}.image`]: `https://cdn.example/${id}-${n}.png`,
  [`${id}.name`]: { ar: `جهة ${n}`, en: `Body ${n}` },
});

beforeEach(() => {
  state.locale = 'ar';
  state.settings = {};
});

describe('BusinessPage', () => {
  it('keeps the banner text and gives the training expertise under it', () => {
    render(<BusinessPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'حلول الأعمال' })).toBeTruthy();
    expect(screen.getByText('تطوير الكفاءات بما يتوافق مع أهداف المنشآت.')).toBeTruthy();
    const expertise = document.getElementById('expertise')!;
    expect(within(expertise).getByRole('heading', { level: 2, name: 'خبرات التدريب' })).toBeTruthy();
    expect(expertise.querySelector('p')?.textContent).toBe(
      'نعمل مع نخبة من الخبراء والأكاديميين والمدرّبين المؤهلين، والمعتمدين من الجهات المانحة للشهادات الاحترافية والجهات الإشرافية والرقابية، في مختلف القطاعات والمجالات، لنعزّز من اتحاد الكفاءات.'
    );
  });

  it('shows the eight training fields in order, each with its own picture', () => {
    render(<BusinessPage />);
    const fields = document.getElementById('fields')!;
    expect(within(fields).getByRole('heading', { level: 2, name: 'مجالات التدريب' })).toBeTruthy();
    const cards = within(fields).getAllByRole('listitem');
    expect(cards.map((card) => card.textContent)).toEqual(FIELDS_AR);
    const pictures = cards.map((card) => card.querySelector('img')!);
    expect(pictures.every((img) => img.getAttribute('alt') === '')).toBe(true);
    expect(new Set(pictures.map((img) => img.getAttribute('src'))).size).toBe(8);
    // The cards are not links.
    expect(within(fields).queryAllByRole('link')).toHaveLength(0);
  });

  it('gives the three training solutions, then the quote request and the phone', () => {
    render(<BusinessPage />);
    const solutions = document.getElementById('solutions')!;
    expect(within(solutions).getByRole('heading', { level: 2, name: 'حلول التدريب' })).toBeTruthy();
    expect(
      within(solutions)
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent)
    ).toEqual(['منصة تعليم إلكتروني مخصّصة', 'تدريب الدروس المستفادة', 'تقييم الجاهزية']);
    expect(within(solutions).getByText('منهج العمل:').parentElement?.textContent).toBe(
      'منهج العمل: نوثّق المشكلة، ونحلّل السبب، ونستخلص الدرس، ونبني السيناريو، ونختبر التطبيق.'
    );
    expect(within(solutions).getByText('لطلب عرض سعر أو للتواصل، يُرجى الضغط أدناه.')).toBeTruthy();

    const quote = within(solutions).getByRole('link', { name: 'طلب عرض سعر' });
    expect(quote.getAttribute('href')).toBe(
      `mailto:uoctc@hotmail.com?subject=${encodeURIComponent('طلب عرض سعر')}`
    );
    const phone = within(solutions).getByRole('link', {
      name: 'اتصل على جوال المركز: +966 53 940 2027',
    });
    expect(phone.getAttribute('href')).toBe('tel:+966539402027');
    expect(phone.getAttribute('dir')).toBe('ltr');
    expect(phone.textContent).toBe('+966 53 940 2027');
  });

  it('leaves the strips out while the merchant has not filled them', () => {
    render(<BusinessPage />);
    expect(document.getElementById('partners')).toBeNull();
    expect(screen.queryByText('شركاء التدريب')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(
      Array.from(document.querySelectorAll('section[id]')).map((section) => section.id)
    ).toEqual(['expertise', 'fields', 'solutions']);
  });

  it('moves every filled strip, however few its logos, and one button pauses them all', () => {
    state.settings = {
      business_partners: [1, 2, 3, 4].map((n) => prefixed('business_partners', n)),
      business_accreditations: [
        { image: 'https://cdn.example/a.png', name: 'جهة مانحة' },
        { image: 'https://cdn.example/b.png', name: '' },
        { image: '', name: 'بلا شعار' },
      ],
      business_clients: [],
    };
    render(<BusinessPage />);
    const strips = document.getElementById('partners')!;
    expect(
      Array.from(document.querySelectorAll('section[id]')).map((section) => section.id)
    ).toEqual(['expertise', 'fields', 'partners', 'solutions']);
    expect(
      within(strips)
        .getAllByRole('heading', { level: 2 })
        .map((h) => h.textContent)
    ).toEqual(['شركاء التدريب', 'اعتمادات التدريب']);

    const [partners, accreditations] = Array.from(strips.querySelectorAll('.partner-track'));
    const partnerSets = partners.querySelectorAll('.uo-partner-set');
    expect(partnerSets).toHaveLength(2);
    expect(partnerSets[1].getAttribute('aria-hidden')).toBe('true');
    // Four logos, repeated to fill the loop; screen readers hear each name once.
    const shown = partnerSets[0].querySelectorAll('figure');
    expect(shown).toHaveLength(12);
    expect(
      Array.from(partnerSets[0].querySelectorAll('figure:not([aria-hidden]) figcaption')).map(
        (c) => c.textContent
      )
    ).toEqual(['جهة 1', 'جهة 2', 'جهة 3', 'جهة 4']);
    expect(partnerSets[0].querySelectorAll('figure.uo-loop-copy[aria-hidden="true"]')).toHaveLength(8);
    expect(partnerSets[0].querySelector('img')?.getAttribute('src')).toBe(
      'https://cdn.example/business_partners-1.png'
    );
    expect((partners as HTMLElement).style.animationDuration).toBe('42s');

    // One logo moves too, and rows without a logo or a name are left out.
    const single = accreditations.querySelectorAll('.uo-partner-set');
    expect(single).toHaveLength(2);
    expect(single[0].querySelectorAll('figure')).toHaveLength(10);
    expect(single[0].querySelectorAll('figure:not([aria-hidden])')).toHaveLength(1);
    expect(new Set(Array.from(single[0].querySelectorAll('figcaption'), (c) => c.textContent))).toEqual(
      new Set(['جهة مانحة'])
    );
    expect(accreditations.className).not.toContain('still');
    expect(accreditations.querySelectorAll('a')).toHaveLength(0);

    const button = within(strips).getByRole('button', { name: 'إيقاف الحركة' });
    fireEvent.click(button);
    expect(button.textContent).toBe('تشغيل الحركة');
    expect(partners.className).toContain('uo-paused');
  });

  it('writes the English page in English, names included', () => {
    state.locale = 'en';
    state.settings = {
      business_clients: [
        ...[1, 2, 3].map((n) => prefixed('business_clients', n)),
        { image: 'https://cdn.example/x.png', name: { ar: 'جهة بلا اسم إنجليزي', en: '' } },
      ],
    };
    render(<BusinessPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Business Solutions' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Training clients' })).toBeTruthy();
    const names = Array.from(
      document.querySelectorAll(
        '#partners .uo-partner-set:not([aria-hidden]) figure:not([aria-hidden]) figcaption'
      )
    ).map((c) => c.textContent);
    // An empty English name falls back to the Arabic one rather than hiding the logo.
    expect(names).toEqual(['Body 1', 'Body 2', 'Body 3', 'جهة بلا اسم إنجليزي']);
    expect(screen.getByRole('button', { name: 'Pause animation' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Request a quote' }).getAttribute('href')).toBe(
      'mailto:uoctc@hotmail.com?subject=Request%20a%20quote'
    );
  });
});

describe('stripItems', () => {
  it('reads nothing from a setting that is not a list', () => {
    expect(stripItems(undefined, 'ar')).toEqual([]);
    expect(stripItems('x', 'ar')).toEqual([]);
    expect(stripItems([null, 3, 'x'], 'ar')).toEqual([]);
  });

  it('trims the logo and the name', () => {
    expect(stripItems([{ image: ' https://cdn.example/a.png ', name: ' جهة ' }], 'en')).toEqual([
      { image: 'https://cdn.example/a.png', name: 'جهة' },
    ]);
  });
});
