// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';
import * as sass from 'sass';

const stylesDir = fileURLToPath(new URL('../../app/styles/04-components/', import.meta.url));

const collapsed = (css: string) => css.replace(/\s+/g, ' ');

describe('empty home blocks', () => {
  it('drops the footer gap past empty blocks, unless the reorder block has products', () => {
    const { css } = sass.compile(`${stylesDir}footer.scss`);
    const selector = collapsed(css);
    expect(selector).toContain("section[class*=full-bg]:nth-last-of-type(2) ~ section:empty:last-of-type");
    expect(selector).toContain(':not(:has(> #reorder-section > section:not(:empty))) + .store-footer');
  });

  it('hides a reorder block with nothing to reorder, but not one still waiting to load', () => {
    const source = collapsed(readFileSync(`${stylesDir}home-blocks.scss`, 'utf8'));
    expect(source).toContain("#reorder-section > &:empty:not([style*='min-height']) { display: none; }");
  });

  it("spaces the store's first block under the centre's placed sections as when it comes first", () => {
    const source = ['01-settings/global', '01-settings/breakpoints', '02-generic/mixins', '04-components/home-blocks']
      .map((file) => `@import '${file}';`)
      .join('\n');
    const { css } = sass.compileString(source, {
      loadPaths: [fileURLToPath(new URL('../../app/styles/', import.meta.url))],
      silenceDeprecations: ['import'],
    });
    const text = collapsed(css);
    const under = ':is(.s-block--uoctc-hero, .s-block--uoctc-needs, .s-block--uoctc-knowledge) + ';
    // The small gap of `.s-block:first-of-type`, as under the sections the home draws by default.
    expect(text).toContain(`.s-block:first-of-type, ${under}.s-block { @apply mt-5; }`);
    // And none for the full-width blocks, which sit flush when they come first.
    for (const block of ['full-bg', 'enhanced-slider', 'brands', 'parallax-background', 'slider-products-with-header']) {
      expect(text).toContain(`.s-block--${block}:first-of-type`);
      expect(text).toContain(`${under}.s-block--${block}`);
    }
  });
});
