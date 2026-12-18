// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import postcss, { type AtRule } from 'postcss';

const themeRoot = fileURLToPath(new URL('../../', import.meta.url));

/** The declarations of `selector` inside `@media (max-width: 760px)` of the theme's inner pages. */
function phoneRule(selector: string): Record<string, string> {
  const root = postcss.parse(
    readFileSync(`${themeRoot}app/styles/uoctc/integration.css`, 'utf8')
  );
  const found: Record<string, string> = {};
  root.walkAtRules('media', (media: AtRule) => {
    if (media.params.replace(/\s/g, '') !== '(max-width:760px)') return;
    media.walkRules((rule) => {
      if (rule.selector !== selector) return;
      rule.walkDecls((d) => {
        found[d.prop] = d.value;
      });
    });
  });
  return found;
}

describe('Training programs: the field filter on phones', () => {
  // A select shows its choice on one line: in a half-row box on a 390px phone,
  // «اللغات والعلوم الإنسانية» was cut. The field and specialty boxes take the whole row.
  it('spans the field and specialty boxes across the row', () => {
    expect(phoneRule('.uo .program-tools > .uo-program-tools__wide')).toEqual({
      'grid-column': '1 / -1',
    });
  });

  it('uses no physical left/right in the rule', () => {
    const css = readFileSync(`${themeRoot}app/styles/uoctc/integration.css`, 'utf8');
    const block = css.slice(
      css.indexOf('.uo-program-tools__wide') - 400,
      css.indexOf('.uo-program-tools__wide') + 80
    );
    expect(block).not.toMatch(/\b(left|right)\s*:/);
  });
});
