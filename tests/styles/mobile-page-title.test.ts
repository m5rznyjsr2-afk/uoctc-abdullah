// @vitest-environment node
import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';
import postcss, { type AtRule, type Root, type Rule } from 'postcss';
import tailwindcss from 'tailwindcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));
const tailwindConfig = createRequire(import.meta.url)(`${themeRoot}tailwind.config.cjs`);

async function compile(): Promise<Root> {
  const { css } = sass.compile(`${themeRoot}app/styles/04-components/mobile-page-title.scss`);
  const result = await postcss([
    tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] }),
  ]).process(css, { from: undefined });
  return result.root;
}

function rulesFor(root: Root, selector: string): Rule[] {
  const rules: Rule[] = [];
  root.walkRules((rule) => {
    if (rule.selectors.includes(selector)) rules.push(rule);
  });
  return rules;
}

function decl(rule: Rule, prop: string): string | undefined {
  let value: string | undefined;
  rule.walkDecls(prop, (d) => {
    value = d.value;
  });
  return value;
}

/**
 * Tailwind's `sr-only`: out of sight, still in the page. The heading stays the page's one <h1>
 * for screen readers and search engines (sundouqi.com, 2026-11-26: the bar's text was a second).
 */
function visuallyHidden(rule: Rule): boolean {
  return (
    decl(rule, 'position') === 'absolute' &&
    decl(rule, 'width') === '1px' &&
    decl(rule, 'overflow') === 'hidden' &&
    decl(rule, 'display') !== 'none'
  );
}

describe('page headings on phones', () => {
  // The centre's layout does not mount the starter's title bar, so the pages' own headings are
  // the only page titles on phones: the listing's (category, offers, search, tag, brand) and
  // the account pages' (CustomerLayout's `.main-content > h1`).
  const heading = (sel: string) =>
    sel.includes('#page-main-title') || /\.main-content\s*>\s*h1/.test(sel);

  it("keeps the listing's and the account pages' own headings in sight", async () => {
    const hiding: string[] = [];
    (await compile()).walkRules((rule) => {
      if (
        rule.selectors.some(heading) &&
        (visuallyHidden(rule) || decl(rule, 'display') === 'none')
      ) {
        hiding.push(rule.selector);
      }
    });
    expect(hiding).toEqual([]);
  });

  it('is hidden by no other stylesheet of the theme', async () => {
    const styles = `${themeRoot}app/styles`;
    const hiding: string[] = [];
    for (const file of readdirSync(styles, { recursive: true }).map(String)) {
      if (!/\.s?css$/.test(file)) continue;
      const text = readFileSync(`${styles}/${file}`, 'utf8');
      if (!/#page-main-title|\.main-content\s*>\s*h1/.test(text)) continue;
      const css = file.endsWith('.scss') ? sass.compile(`${styles}/${file}`).css : text;
      const root = (
        await postcss([tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] })]).process(css, {
          from: undefined,
        })
      ).root;
      root.walkRules((rule) => {
        if (
          rule.selectors.some(heading) &&
          (visuallyHidden(rule) || decl(rule, 'display') === 'none')
        ) {
          hiding.push(`${file}: ${rule.selector}`);
        }
      });
    }
    expect(hiding).toEqual([]);
  });
});

describe('breadcrumbs on phones', () => {
  async function compileFile(file: string): Promise<Root> {
    const { css } = sass.compile(`${themeRoot}app/styles/04-components/${file}`);
    const result = await postcss([
      tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] }),
    ]).process(css, { from: undefined });
    return result.root;
  }

  it("hides the breadcrumb bar below md, where the page's own heading names the page", async () => {
    const rules = rulesFor(await compileFile('breadcrumb.scss'), '.breadcrumbs').filter(
      (rule) => decl(rule, 'display') === 'none'
    );
    expect(rules).toHaveLength(1);
    expect((rules[0].parent as AtRule).params).toBe('(max-width: 767px)');
  });

  it('gives the title bar no bottom margin, so the page content sits right under it', async () => {
    const margins: string[] = [];
    (await compile()).walkRules((rule) => {
      if (!rule.selectors.some((sel) => sel.endsWith('.mobile-page-title'))) return;
      const value = decl(rule, 'margin-bottom') ?? decl(rule, 'margin');
      if (value !== undefined) margins.push(value);
    });
    expect(margins).toEqual([]);
  });
});

describe('filter bar on phones', () => {
  it('is slimmer than the desktop bar', async () => {
    const { css } = sass.compile(`${themeRoot}app/styles/04-components/product-list.scss`);
    const root = (
      await postcss([tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] })]).process(css, {
        from: undefined,
      })
    ).root;

    const [desktop] = rulesFor(root, '.s-catalog-toolbar');
    expect(decl(desktop, 'min-height')).toBe('3.25rem');

    const [phone] = rulesFor(root, '.s-catalog-toolbar-sticky .s-catalog-toolbar');
    expect((phone.parent as AtRule).params).toBe('(max-width: 767px)');
    expect(decl(phone, 'min-height')).toBe('2.75rem');
  });
});

describe('header search on phones', () => {
  it("is hidden below md, where the bottom bar has its own search tab", async () => {
    const { css } = sass.compile(`${themeRoot}app/styles/04-components/header.scss`);
    const root = (
      await postcss([tailwindcss({ ...tailwindConfig, content: [{ raw: '' }] })]).process(css, {
        from: undefined,
      })
    ).root;

    const rules = rulesFor(root, '.header-action.site-header__search');
    expect(rules).toHaveLength(1);
    expect(decl(rules[0], 'display')).toBe('none');
    expect((rules[0].parent as AtRule).params).toBe('(max-width: 767px)');
  });
});
