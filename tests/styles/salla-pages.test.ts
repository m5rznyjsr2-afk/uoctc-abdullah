// @vitest-environment node
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import postcss, { type Root } from 'postcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

/** Salla's pages and home blocks in the centre's look: app/styles/uoctc/salla.css. */
function sallaPages(): Root {
  return postcss.parse(readFileSync(`${themeRoot}app/styles/uoctc/salla.css`, 'utf8'));
}

/** The class names a selector names, unescaped (`.lg\:sticky` is `lg:sticky`). */
function classesIn(selector: string): string[] {
  return [...selector.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, '$1'));
}

/** The value `prop` takes in the rule for exactly `selector`. */
function decl(root: Root, selector: string, prop: string): string | undefined {
  let value: string | undefined;
  root.walkRules((rule) => {
    if (rule.selector !== selector) return;
    rule.walkDecls(prop, (d) => {
      value = d.value;
    });
  });
  return value;
}

describe("Salla's pages in the centre's look", () => {
  // Tailwind's `@apply` copies every rule whose selector holds the class it applies: a selector
  // naming `font-bold` came back once for each component of the theme or of Salla's preset that
  // applies `font-bold`, about 9 KB of stray rules in the built sheet.
  it('names no class that the theme or the Salla preset applies with @apply', () => {
    const names = new Set<string>();
    sallaPages().walkRules((rule) =>
      rule.selectors.forEach((s) => classesIn(s).forEach((c) => names.add(c)))
    );
    expect(names.size).toBeGreaterThan(20);

    const styles = `${themeRoot}app/styles`;
    const preset = `${themeRoot}node_modules/@salla.sa/twilight-tailwind-theme`;
    const sources = [
      ...readdirSync(styles, { recursive: true })
        .map(String)
        .filter((file) => /\.(s?css)$/.test(file))
        .map((file) => `${styles}/${file}`),
      ...readdirSync(preset, { recursive: true })
        .map(String)
        .filter((file) => file.endsWith('.js'))
        .map((file) => `${preset}/${file}`),
    ];
    const applied = new Set<string>();
    for (const file of sources) {
      for (const [, list] of readFileSync(file, 'utf8').matchAll(/@apply\s+([^;{}'"`]+)/g)) {
        list.split(/\s+/).forEach((c) => applied.add(c.replace(/^!/, '')));
      }
    }
    expect(applied.has('font-bold')).toBe(true);
    expect([...names].filter((c) => applied.has(c))).toEqual([]);
  });

  it("gives Salla's widgets 5px corners and leaves the centre's pages theirs", () => {
    const root = sallaPages();
    expect(decl(root, ':root', '--s-radius')).toBe('5px');
    // `.uo` wraps the centre's pages, header and footer: their Salla widgets keep the theme's
    // corner (`borderRadius.DEFAULT`, which global.scss gives `--s-radius`).
    expect(decl(root, '.uo', '--s-radius')).toBe(tailwindConfig.theme.extend.borderRadius.DEFAULT);
  });

  it("paints the account banner in the heroes' green at every width, over the starter's", () => {
    const root = sallaPages();
    // The starter's `.gradient-bg.profile-header` (common.scss) takes the image away below
    // 1024px: the same two classes, later in the sheet, win the band back.
    expect(decl(root, '.profile-header.gradient-bg', 'background-image')).toContain(
      'var(--kf-green)'
    );
    expect(decl(root, "[dir='ltr'] .profile-header.gradient-bg", 'background-image')).toContain(
      '90deg'
    );
    expect(
      decl(root, '.profile-header.gradient-bg .s-breadcrumb-item:last-child > span', 'color')
    ).toBe('#fff');
  });

  it("gives the account menu, the thank-you page's boxes and the category image the centre's look", () => {
    const root = sallaPages();
    expect(decl(root, '.profile-header + * .sidebar', 'border-top')).toBe(
      '2px solid var(--kf-gold)'
    );
    expect(decl(root, '.profile-header + * .main-content > h1', 'color')).toBe('var(--kf-green)');
    for (const box of [
      '.s-order-items-card',
      '.s-order-payment-wrapper',
      '.s-next-order-coupon-wrapper',
    ]) {
      let top: string | undefined;
      root.walkRules((rule) => {
        if (rule.selectors.includes(box)) rule.walkDecls('border-top', (d) => (top = d.value));
      });
      expect(top, box).toBe('2px solid var(--kf-gold)');
    }
    // 96px beside the name, 64px on phones (the last rule for it, in the phones' query).
    const widths: string[] = [];
    root.walkRules('.s-category-head__image', (rule) =>
      rule.walkDecls('width', (d) => widths.push(d.value))
    );
    expect(widths).toEqual(['96px', '64px']);
    expect(decl(root, '.s-category-head__image', 'border-radius')).toBe('8px');
  });

  // The account pages' banner is the band itself (`.profile-header.gradient-bg`, above). The
  // loyalty page's trail, white on the starter's faint tint before, takes the band too.
  it("leaves the account banner's trail to the banner", () => {
    const trails: string[] = [];
    sallaPages().walkRules((rule) =>
      rule.selectors.filter((s) => s.includes('.breadcrumbs')).forEach((s) => trails.push(s))
    );
    expect(trails.length).toBeGreaterThan(0);
    for (const selector of trails) {
      expect(selector).toContain('.breadcrumbs:not(.profile-header .breadcrumbs)');
    }
  });
});
