import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToString } from 'react-dom/server';
import { CategoryHeader } from '../../../app/components/product/CategoryHeader';

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({ src, alt, className }: { src?: string; alt?: string; className?: string }) => (
    <img src={src} alt={alt} className={className} />
  ),
}));

const heading = <h1 id="page-main-title">الأرائك والكراسي</h1>;

const categorySource = (entity: { image?: string | null; description?: string }) =>
  ({ type: 'categories', entity: { id: 1, name: 'الأرائك والكراسي', ...entity } }) as never;

function render(source: never) {
  const html = renderToString(<CategoryHeader source={source} heading={heading} />);
  return new DOMParser().parseFromString(html, 'text/html').body;
}

describe('CategoryHeader', () => {
  it("shows the category's image and description beside its name", () => {
    const body = render(
      categorySource({ image: 'https://cdn.salla.sa/sofa.jpg', description: '<p>كراسٍ مريحة</p>' })
    );
    const head = body.querySelector('header.s-category-head')!;
    const image = head.querySelector('img')!;
    expect(image.getAttribute('src')).toBe('https://cdn.salla.sa/sofa.jpg');
    // The name beside it says the same.
    expect(image.getAttribute('alt')).toBe('');
    expect(head.querySelector('.s-category-head__body > h1')!.textContent).toBe('الأرائك والكراسي');
    expect(head.querySelector('.s-category-head__text')!.innerHTML).toBe('<p>كراسٍ مريحة</p>');
  });

  it('keeps the heading alone for a category with neither, and for other listings', () => {
    for (const source of [
      categorySource({ image: null, description: '' }),
      categorySource({ image: '  ', description: ' ' }),
      { type: 'search', entity: undefined } as never,
      { type: 'offers', entity: { image: 'x.jpg', description: 'x' } } as never,
    ]) {
      const body = render(source);
      expect(body.querySelector('.s-category-head')).toBeNull();
      expect(body.innerHTML).toBe('<h1 id="page-main-title">الأرائك والكراسي</h1>');
    }
  });

  it('shows the image without a description, and the description without an image', () => {
    const imageOnly = render(categorySource({ image: 'https://cdn.salla.sa/sofa.jpg' }));
    expect(imageOnly.querySelector('.s-category-head img')).not.toBeNull();
    expect(imageOnly.querySelector('.s-category-head__text')).toBeNull();

    const textOnly = render(categorySource({ image: null, description: 'نص' }));
    expect(textOnly.querySelector('.s-category-head img')).toBeNull();
    expect(textOnly.querySelector('.s-category-head__text')!.textContent).toBe('نص');
  });

  it("strips scripts and event handlers from the store's description", () => {
    const body = render(
      categorySource({
        description: '<p>أرائك<img src="x" onerror="alert(1)"></p><script>alert(2)</script>',
      })
    );
    const text = body.querySelector('.s-category-head__text')!.innerHTML;
    expect(text).toContain('<p>أرائك<img src="x"></p>');
    expect(text).not.toContain('onerror');
    expect(text).not.toContain('<script');
  });
});
