import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import ar from '../../../locales/ar.json';
import en from '../../../locales/en.json';
import twilight from '../../../twilight.json';

/**
 * The centre's home sections as home blocks (twilight.json `home.uoctc-hero`, `-needs`,
 * `-knowledge`): with no field filled they draw today's home (words from the locale files,
 * the centre's photos and links); a field the merchant filled replaces its default; texts are
 * drawn as text, links and photos only from safe addresses.
 */

const state = { locale: 'ar' };
const AR = ar as Record<string, string>;
const EN = en as Record<string, string>;

vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: {} }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({
    locale: state.locale,
    t: (key: string, fallback?: string) => (state.locale === 'en' ? EN : AR)[key] ?? fallback ?? key,
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({ to, search, hash, children, preload: _preload, ...rest }: Record<string, unknown>) => {
    const query = search ? new URLSearchParams(search as Record<string, string>).toString() : '';
    return (
      <a href={`${to}${query ? `?${query}` : ''}${hash ? `#${hash}` : ''}`} {...rest}>
        {children as never}
      </a>
    );
  },
}));

const { HeroBlock } = await import('../../../app/components/uoctc/home/HeroBlock');
const { NeedsBlock, KnowledgeBlock } = await import(
  '../../../app/components/uoctc/home/LinkRowsBlock'
);
const { UoHome } = await import('../../../app/components/uoctc/home/UoHome');
const { blockText, blockRows } = await import('../../../app/components/uoctc/home/blockData');
const { drawsUoctcDefaults, placesUoctcHome } = await import(
  '../../../app/components/uoctc/home/homeLayout'
);

beforeEach(() => {
  state.locale = 'ar';
});

const hrefs = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map((a) => a.getAttribute('href'));
const texts = (root: ParentNode, selector: string) =>
  [...root.querySelectorAll(selector)].map((el) => el.textContent);

describe('the home with no block placed', () => {
  it("draws today's Arabic home: the two scenes, the hint and both link sections", () => {
    const { container } = render(<UoHome />);
    const hero = container.querySelector('.s-block--uoctc-hero .hero')!;
    expect(hero.querySelector('h1')!.innerHTML).toBe('المعرفة تصنع<br>الكفاءات');
    expect(hero.querySelector('.hero-copy p')!.textContent).toBe(
      'التدريب والتطوير المهني للأفراد والمنشآت.'
    );
    expect(hero.querySelector('.btn.gold')!.textContent).toContain('استكشف فرص التطوير');
    expect(hrefs(hero, '.btn.gold, .scrollhint')).toEqual(['/#needs', '/#needs']);
    expect(hero.querySelector('.scrollhint')!.textContent).toContain('مرّر لاكتشاف المزيد');
    expect(hero.querySelector('.scene-num')!.textContent).toBe('01 / 02');
    expect(hero.querySelectorAll('.hero-img')).toHaveLength(2);
    expect(hero.querySelector('.hero-img.first')!.getAttribute('style')).toBeNull();
    expect(container.querySelector('.hero-track')!.className).toBe('hero-track');

    const needs = container.querySelector('.s-block--uoctc-needs section')!;
    expect(needs.className).toBe('section needs-scene subsection');
    expect(needs.id).toBe('needs');
    expect(needs.getAttribute('style')).toBeNull();
    expect(needs.querySelector('.kicker')!.textContent).toBe('ابدأ من احتياجك');
    expect(needs.querySelector('h2')!.textContent).toBe('كيف يمكننا مساعدتك؟');
    expect(needs.querySelector('.lead')).toBeNull();
    expect(texts(needs, '.linkrow h3')).toEqual([
      'تطوير مهاراتي',
      'الحصول على شهادة احترافية',
      'تطوير مسيرتي المهنية',
      'تطوير كفاءات الموظفين',
    ]);
    expect(hrefs(needs, 'a.linkrow')).toEqual([
      '/training',
      '/certifications',
      '/professional',
      '/business',
    ]);

    const knowledge = container.querySelector('.s-block--uoctc-knowledge section')!;
    expect(knowledge.className).toBe('section paper home-knowledge');
    expect(knowledge.querySelector('h2')!.textContent).toBe('اتخذ قرارك المهني بمعرفة');
    expect(knowledge.querySelector('.lead')!.textContent).toBe(
      'أدلة مهنية وشهادات احترافية، وفرص الدعم والتطوير المهني.'
    );
    expect(texts(knowledge, '.linkrow h3')).toEqual(['تعرّف على الجهات المانحة', 'دليل دعم هدف']);
    expect(hrefs(knowledge, 'a.linkrow')).toEqual(['/resources#guide', '/resources#support']);
    // Not live blocks of the store: the theme editor's bar leaves them alone.
    expect(container.querySelector('[data-live-block]')).toBeNull();
  });

  it('reads English on an English page, from the English locale file', () => {
    state.locale = 'en';
    const { container } = render(<UoHome />);
    const h1 = container.querySelector('.hero h1')!;
    expect(h1.innerHTML).toBe(
      `${EN['uoctc.home.hero.scenes.0.title.0']}<br>${EN['uoctc.home.hero.scenes.0.title.1']}`
    );
    expect(container.querySelector('.needs-scene h2')!.textContent).toBe(
      EN['uoctc.home.page.needsTitle']
    );
    expect(texts(container, '.home-knowledge .linkrow h3')).toEqual([
      EN['uoctc.home.page.knowledge.0.title'],
      EN['uoctc.home.page.knowledge.1.title'],
    ]);
  });
});

describe('the hero block', () => {
  it('takes the merchant’s scene: words, button, link and photo, one still scene, a strong shade', () => {
    const { container } = render(
      <HeroBlock
        data={{
          scenes: [{ label: 'مشهد واحد ثابت', value: 'one', key: 'scenes-one' }],
          shade: 'strong',
          scene1_title1: 'سطر أول',
          scene1_title2: '',
          scene1_text: 'نص التاجر',
          scene1_button: 'سجّل الآن',
          scene1_link: '/training?field=safety#top',
          scene1_image: 'https://cdn.example/hero one.webp',
          ar: { scene1_title1: 'سطر أول', scene1_text: 'نص التاجر', scene1_button: 'سجّل الآن' },
        }}
      />
    );
    expect(container.querySelector('.hero-track')!.className).toBe('hero-track uo-hero-one');
    expect(container.querySelector('.hero')!.className).toBe('hero uo-shade-strong');
    expect(container.querySelector('h1')!.innerHTML).toBe('سطر أول');
    expect(container.querySelector('.hero-copy p')!.textContent).toBe('نص التاجر');
    expect(container.querySelector('.btn.gold')!.textContent).toContain('سجّل الآن');
    expect(hrefs(container, '.btn.gold')).toEqual(['/training?field=safety#top']);
    expect(container.querySelector<HTMLElement>('.hero-img.first')!.style.backgroundImage).toBe(
      'url("https://cdn.example/hero%20one.webp")'
    );
    expect(container.querySelector('.hero-img.second')).toBeNull();
    expect(container.querySelector('.scene-num')).toBeNull();
    expect(container.querySelector('.progress')).toBeNull();
  });

  it('keeps each empty field’s default, scene by scene, and the second photo in the style', () => {
    const { container } = render(
      <HeroBlock
        data={{
          scene2_title2: 'سطر ثانٍ فقط',
          scene2_image: { url: '/assets/own-second.webp' },
          scroll_text: 'انزل',
        }}
      />
    );
    // Scene one untouched.
    expect(container.querySelector('h1')!.innerHTML).toBe('المعرفة تصنع<br>الكفاءات');
    expect(container.querySelector<HTMLElement>('.hero')!.style.getPropertyValue('--second-image')).toBe(
      'url("/assets/own-second.webp")'
    );
    expect(container.querySelector('.scrollhint')!.textContent).toContain('انزل');
    expect(container.querySelector('.hero-track')!.className).toBe('hero-track');
  });

  it('draws texts as text, never as HTML', () => {
    const { container } = render(
      <HeroBlock data={{ scene1_title1: '<img src=x onerror="alert(1)">', scene1_text: '<b>x</b>' }} />
    );
    // (The hero's progress bar is a `<b>` of its own, outside the words.)
    expect(container.querySelector('.hero-copy img, .hero-copy b')).toBeNull();
    expect(container.querySelector('h1')!.textContent).toBe('<img src=x onerror="alert(1)">');
    expect(container.querySelector('.hero-copy p')!.textContent).toBe('<b>x</b>');
  });

  it('leads nowhere unsafe: a bad link keeps the default, a bad photo keeps the centre’s', () => {
    for (const link of ['javascript:alert(1)', '//evil.example/x', '/\\evil.example', 'evil']) {
      const { container, unmount } = render(
        <HeroBlock data={{ scene1_link: link, scene1_image: 'javascript:alert(1)' }} />
      );
      expect(hrefs(container, '.btn.gold')).toEqual(['/#needs']);
      expect(container.querySelector('.hero-img.first')!.getAttribute('style')).toBeNull();
      unmount();
    }
    const { container } = render(
      <HeroBlock data={{ scene1_link: null, scene1_link__type: 'offers_link' }} />
    );
    expect(hrefs(container, '.btn.gold')).toEqual(['/offers']);
  });

  it('on an English page, keeps the English default where the merchant wrote only Arabic', () => {
    state.locale = 'en';
    const onlyArabic = render(
      <HeroBlock data={{ scene1_title1: 'سطر أول', ar: { scene1_title1: 'سطر أول' } }} />
    );
    expect(onlyArabic.container.querySelector('h1')!.textContent).toBe(
      `${EN['uoctc.home.hero.scenes.0.title.0']}${EN['uoctc.home.hero.scenes.0.title.1']}`
    );
    onlyArabic.unmount();
    const both = render(
      <HeroBlock
        data={{
          scene1_title1: 'First line',
          ar: { scene1_title1: 'سطر أول' },
          en: { scene1_title1: 'First line' },
        }}
      />
    );
    expect(both.container.querySelector('h1')!.textContent).toBe('First line');
  });
});

describe('the link-row blocks', () => {
  it('replace the rows with the merchant’s; an unnamed row keeps the centre’s row in its place', () => {
    const { container } = render(
      <NeedsBlock
        data={{
          title: 'عنوان التاجر',
          lead: 'سطر تحت العنوان',
          rows: [
            { title: 'رابط أول', text: 'وصفه', link: 'https://uoctc.example/a', ar: { title: 'رابط أول' } },
            { __hidden: true, title: 'مخفي', link: '/hidden' },
            { 'rows.title': '', 'rows.link': '/مسار' },
            { title: 'بلا رابط', text: '' },
            { title: '', text: 'بلا عنوان' },
            { title: 'رابط غير آمن', link: 'javascript:alert(1)' },
            { title: '', text: 'بعد روابط المركز' },
          ],
        }}
      />
    );
    expect(container.querySelector('.kicker')!.textContent).toBe('ابدأ من احتياجك');
    expect(container.querySelector('h2')!.textContent).toBe('عنوان التاجر');
    expect(container.querySelector('.lead')!.textContent).toBe('سطر تحت العنوان');
    const rows = [...container.querySelectorAll('.linkrow')];
    expect(rows.map((row) => row.querySelector('h3')!.textContent)).toEqual([
      'رابط أول',
      'الحصول على شهادة احترافية',
      'بلا رابط',
      'تطوير كفاءات الموظفين',
      'رابط غير آمن',
    ]);
    expect(rows.map((row) => row.getAttribute('href'))).toEqual([
      'https://uoctc.example/a',
      '/مسار',
      null,
      '/business',
      null,
    ]);
    expect(rows.map((row) => row.querySelector('p')?.textContent ?? null)).toEqual([
      'وصفه',
      'فهم الشهادات ومتطلباتها والاستعداد لها.',
      null,
      'بلا عنوان',
      null,
    ]);
    // The merchant's rows with no safe link are drawn without one.
    for (const at of [2, 4]) {
      expect(rows[at].tagName).toBe('DIV');
      expect(rows[at].querySelector('.arrow')).toBeNull();
    }
  });

  it('on an English page, keep the centre’s English row where the merchant wrote only Arabic', () => {
    state.locale = 'en';
    const { container } = render(
      <KnowledgeBlock
        data={{ rows: [{ title: 'رابط', ar: { title: 'رابط' }, link: '/resources', link__type: 'custom' }] }}
      />
    );
    const row = container.querySelector('.linkrow')!;
    expect(row.querySelector('h3')!.textContent).toBe(EN['uoctc.home.page.knowledge.0.title']);
    expect(row.querySelector('p')!.textContent).toBe(EN['uoctc.home.page.knowledge.0.text']);
    expect(row.getAttribute('href')).toBe('/resources');
    expect(container.querySelectorAll('.linkrow')).toHaveLength(1);
  });

  it('take the merchant’s photo under the light shade, or a plain light background', () => {
    const photo = render(<KnowledgeBlock data={{ image: 'https://cdn.example/k.webp' }} />);
    const section = photo.container.querySelector('section')!;
    expect(section.className).toBe('section paper home-knowledge uo-photo');
    expect(section.style.getPropertyValue('--uo-section-photo')).toBe(
      'url("https://cdn.example/k.webp")'
    );
    photo.unmount();

    const plain = render(
      <NeedsBlock data={{ background: [{ value: 'plain' }], image: 'https://cdn.example/n.webp' }} />
    );
    const plainSection = plain.container.querySelector('section')!;
    expect(plainSection.className).toBe('section needs-scene subsection uo-plain');
    expect(plainSection.getAttribute('style')).toBeNull();
    plain.unmount();

    const unsafe = render(<NeedsBlock data={{ image: 'data:image/png;base64,AAAA' }} />);
    expect(unsafe.container.querySelector('section')!.className).toBe(
      'section needs-scene subsection'
    );
  });
});

describe('reading block data', () => {
  it('reads a text from the field first, then its copy in the page language', () => {
    // The theme editor's live preview writes what the merchant types into the field itself.
    expect(blockText({ title: 'مكتوب الآن', ar: { title: 'محفوظ' } }, 'title', 'ar')).toBe('مكتوب الآن');
    expect(blockText({ ar: { title: 'محفوظ' } }, 'title', 'ar')).toBe('محفوظ');
    expect(blockText({ title: { ar: 'عربي', en: 'English' } }, 'title', 'en')).toBe('English');
    expect(blockText({ title: { ar: 'عربي', en: '' } }, 'title', 'en')).toBe('');
    expect(blockText({ title: 'عربي', ar: { title: 'عربي' } }, 'title', 'en')).toBe('');
    // The same words in both languages are the English words too.
    expect(blockText({ title: 'UOCTC', ar: { title: 'UOCTC' }, en: { title: 'UOCTC' } }, 'title', 'en')).toBe(
      'UOCTC'
    );
    expect(blockText({ title: 7 }, 'title', 'ar')).toBe('');
  });

  it('leaves out the rows the merchant hid', () => {
    expect(
      blockRows([
        { title: 'a', __hidden: false },
        { title: 'b', __hidden: true },
        { title: 'c', __hidden: '' },
        { title: 'd', __hidden: 'true' },
      ]).map((row) => row.title)
    ).toEqual(['a', 'c']);
  });
});

describe('the default sections on the home', () => {
  it('are drawn until the merchant places one of the three blocks', () => {
    expect(placesUoctcHome([])).toBe(false);
    expect(placesUoctcHome([{ path: 'uoctc-partners' }, { path: 'fixed-banner' }])).toBe(false);
    expect(placesUoctcHome([{ path: 'uoctc-needs' }])).toBe(true);
    expect(placesUoctcHome([{ path: 'home.uoctc-hero' }])).toBe(true);
    expect(drawsUoctcDefaults([], undefined)).toBe(true);
    expect(drawsUoctcDefaults([{ path: 'fixed-banner' }], true)).toBe(true);
    expect(drawsUoctcDefaults([{ path: 'uoctc-knowledge' }], true)).toBe(false);
  });

  it('are not drawn once the merchant turns the switch off', () => {
    for (const off of [false, 0, '0', 'false']) expect(drawsUoctcDefaults([], off)).toBe(false);
  });
});

describe('twilight.json', () => {
  type Field = Record<string, unknown> & { fields?: Field[] };
  const components = (twilight as unknown as { components: (Field & { path: string })[] }).components;
  const block = (path: string) => components.find((c) => c.path === path)!;
  const all = (fields: Field[] = []): Field[] => fields.flatMap((f) => [f, ...all(f.fields)]);

  it('declares the three blocks with multilanguage texts, no HTML and safe link pickers', () => {
    for (const path of ['home.uoctc-hero', 'home.uoctc-needs', 'home.uoctc-knowledge']) {
      const fields = all(block(path)?.fields);
      expect(fields.length).toBeGreaterThan(3);
      for (const field of fields) {
        if (field.type === 'static') continue;
        expect(['text', 'textarea', 'image', 'variable-list', 'dropdown-list', 'collection']).toContain(
          field.format
        );
        if (field.format === 'text' || field.format === 'textarea') {
          expect(field.multilanguage).toBe(true);
        }
        if (field.format === 'variable-list') {
          const kinds = (field.sources as { key: string }[]).map((s) => s.key);
          expect(kinds).toContain('custom');
        }
      }
    }
  });

  it('shows the centre’s own words as the placeholders of the empty fields', () => {
    const placeholder = (path: string, id: string) =>
      all(block(path).fields).find((f) => f.id === id)?.placeholder;
    expect(placeholder('home.uoctc-hero', 'scene1_title1')).toBe(AR['uoctc.home.hero.scenes.0.title.0']);
    expect(placeholder('home.uoctc-hero', 'scene2_text')).toBe(AR['uoctc.home.hero.scenes.1.text']);
    expect(placeholder('home.uoctc-hero', 'scene2_button')).toBe(AR['uoctc.home.hero.scenes.1.cta']);
    expect(placeholder('home.uoctc-hero', 'scroll_text')).toBe(AR['uoctc.home.hero.scroll']);
    expect(placeholder('home.uoctc-needs', 'title')).toBe(AR['uoctc.home.page.needsTitle']);
    expect(placeholder('home.uoctc-knowledge', 'lead')).toBe(AR['uoctc.home.page.knowledgeLead']);
  });

  it('has the switch that keeps the sections on the home, on by default', () => {
    const settings = (twilight as unknown as { settings: Field[] }).settings;
    const sections = settings.find((s) => s.id === 'uoctc_home_sections');
    expect(sections).toMatchObject({ type: 'boolean', format: 'switch', value: true });
  });
});
