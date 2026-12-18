import { describe, expect, it, vi } from 'vitest';

vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({
  useTheme: () => ({ settings: {} }),
}));

const {
  cssUrl,
  savedText,
  savedUrl,
  settingChoice,
  settingImage,
  settingImageUrl,
  settingLink,
  settingLogos,
  settingRows,
  settingText,
  settingUrl,
} = await import('../../../app/components/uoctc/themeSettings');

describe('theme setting readers', () => {
  it('read a text in the page language, then in Arabic, then in any language', () => {
    expect(settingText('  نص  ', 'en')).toBe('نص');
    expect(settingText({ ar: 'عربي', en: 'English' }, 'en')).toBe('English');
    expect(settingText({ ar: 'عربي', en: ' ' }, 'en')).toBe('عربي');
    expect(settingText({ fr: 'Français' }, 'ar')).toBe('Français');
    expect(settingText(null, 'ar')).toBe('');
    expect(settingText(7, 'ar')).toBe('');
  });

  it('read an image as its address, as a string or as { url }', () => {
    expect(settingImage(' https://cdn.example/a.webp ')).toBe('https://cdn.example/a.webp');
    expect(settingImage({ url: 'https://cdn.example/b.webp' })).toBe('https://cdn.example/b.webp');
    expect(settingImage(null)).toBe('');
    expect(settingImage({})).toBe('');
  });

  it('take only web addresses as links', () => {
    expect(settingUrl({ ar: 'https://a.example/ar', en: 'https://a.example/en' }, 'en')).toBe(
      'https://a.example/en'
    );
    expect(settingUrl('http://a.example', 'ar')).toBe('http://a.example/');
    expect(settingUrl('javascript:alert(1)', 'ar')).toBe('');
    expect(settingUrl('mailto:x@example.com', 'ar')).toBe('');
    expect(settingUrl('a.example', 'ar')).toBe('');
    expect(settingUrl('', 'ar')).toBe('');
  });

  it('keep the default of a setting the store never saved, and read a saved one, empty or not', () => {
    // Never saved: no value at all.
    expect(savedText(undefined, 'ar', 'الافتراضي')).toBe('الافتراضي');
    expect(savedUrl(undefined, 'en', 'https://default.example')).toBe('https://default.example');
    // Saved: the value counts, an empty one included.
    expect(savedText({ ar: 'جدة', en: 'Jeddah' }, 'en', 'الافتراضي')).toBe('Jeddah');
    expect(savedText('  ', 'ar', 'الافتراضي')).toBe('');
    expect(savedText(null, 'ar', 'الافتراضي')).toBe('');
    expect(savedText({ ar: '', en: '' }, 'en', 'الافتراضي')).toBe('');
    expect(savedUrl('https://saved.example/x', 'ar', 'https://default.example')).toBe(
      'https://saved.example/x'
    );
    expect(savedUrl('', 'ar', 'https://default.example')).toBe('');
    expect(savedUrl(null, 'ar', 'https://default.example')).toBe('');
    expect(savedUrl('javascript:alert(1)', 'ar', 'https://default.example')).toBe('');
  });

  it("read a collection's rows by their fields' own names", () => {
    expect(settingRows([{ 'list.image': 'a', name: 'b' }, null, 'x'])).toEqual([
      { image: 'a', name: 'b' },
    ]);
    expect(settingRows(undefined)).toEqual([]);
  });

  it('keep the logos that have both an image and a name', () => {
    expect(
      settingLogos(
        [
          { 'x.image': 'https://cdn.example/1.webp', 'x.name': { ar: 'واحد', en: 'One' } },
          { 'x.image': 'https://cdn.example/2.webp' },
          { 'x.name': 'ثلاثة' },
        ],
        'en'
      )
    ).toEqual([{ image: 'https://cdn.example/1.webp', name: 'One' }]);
  });

  it('take a link to a page of the store, or a web address, and nothing else', () => {
    expect(settingLink('/training', 'ar')).toEqual({ to: '/training' });
    expect(settingLink(' /resources#guide ', 'ar')).toEqual({ to: '/resources', hash: 'guide' });
    expect(settingLink('/products?sort=new&page=2#list', 'ar')).toEqual({
      to: '/products',
      search: { sort: 'new', page: '2' },
      hash: 'list',
    });
    expect(settingLink('https://uoctc.example/ar/offers', 'ar')).toEqual({
      to: 'https://uoctc.example/ar/offers',
    });
    expect(settingLink({ url: '/blog' }, 'ar')).toEqual({ to: '/blog' });
    expect(settingLink({ ar: '/ar-page', en: '/en-page' }, 'en')).toEqual({ to: '/en-page' });
    // The link picker names some pages by kind alone.
    expect(settingLink(null, 'ar', 'offers_link')).toEqual({ to: '/offers' });
    expect(settingLink('', 'ar', 'brands_link')).toEqual({ to: '/brands' });
    for (const bad of [
      'javascript:alert(1)',
      ' JavaScript:alert(1)',
      'data:text/html,x',
      '//evil.example/x',
      '/\\evil.example',
      '/a b',
      '/a\u0000b',
      'evil.example',
      '',
      null,
      7,
    ]) {
      expect(settingLink(bad, 'ar')).toBeNull();
    }
    expect(settingLink('', 'ar', 'products')).toBeNull();
  });

  it('take an image only from a web address or a file of the store, written out in full', () => {
    expect(settingImageUrl('https://cdn.example/a b.webp')).toBe('https://cdn.example/a%20b.webp');
    expect(settingImageUrl({ url: 'http://cdn.example/x.png' })).toBe('http://cdn.example/x.png');
    expect(settingImageUrl('/assets/x.webp?v=1')).toBe('/assets/x.webp?v=1');
    // Nothing that could end the quoted CSS `url("…")` it is drawn in.
    expect(settingImageUrl('https://cdn.example/a").x{color:red}')).not.toMatch(/["\\\s]/);
    expect(settingImageUrl('/x".webp#a"b')).toBe('/x%22.webp#a%22b');
    for (const bad of ['javascript:alert(1)', 'data:image/png;base64,AAAA', '//evil.example/x.png', '/\\x', 'x.png', '']) {
      expect(settingImageUrl(bad)).toBe('');
    }
    expect(cssUrl('/assets/x.webp')).toBe('url("/assets/x.webp")');
  });

  it('read a dropdown choice in any shape the editor sends, only among the choices', () => {
    const choices = ['one', 'two'] as const;
    expect(settingChoice('one', choices, 'two')).toBe('one');
    expect(settingChoice({ value: 'one' }, choices, 'two')).toBe('one');
    expect(settingChoice([{ label: 'x', value: 'one', key: 'k' }], choices, 'two')).toBe('one');
    expect(settingChoice([{ key: 'one' }], choices, 'two')).toBe('one');
    expect(settingChoice('three', choices, 'two')).toBe('two');
    expect(settingChoice(undefined, choices, 'two')).toBe('two');
  });
});
