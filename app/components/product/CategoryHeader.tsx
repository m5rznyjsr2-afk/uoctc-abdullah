import type { ReactNode } from 'react';
import { Image } from '@salla.sa/twilight-theme-engine/common';
import { stripUnsafeHtml } from '@salla.sa/twilight-theme-engine/utils';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import type { Category } from '@salla.sa/twilight-theme-engine/types';

/**
 * A category page's heading with the category's image and description beside it, when the
 * store has them (Salla's design requirements for product lists: "the category's full name,
 * description and image"). Any other listing, or a category with neither, keeps the heading
 * alone, as before.
 */
export function CategoryHeader({
  source,
  heading,
}: {
  source: ProductListLoaderData['source'];
  /** The page's own `<h1>`, the category's full name. */
  heading: ReactNode;
}) {
  const category =
    source.type === 'categories' ? (source.entity as Category | undefined) : undefined;
  const image = category?.image?.trim() ?? '';
  const description = category?.description?.trim() ?? '';
  if (!image && !description) return <>{heading}</>;

  return (
    <header className="s-category-head">
      {/* Beside the name that says the same: no alt text of its own. */}
      {image && (
        <Image
          src={image}
          alt=""
          width={192}
          height={192}
          className="s-category-head__image"
          priority
        />
      )}
      <div className="s-category-head__body">
        {heading}
        {/* Rich text from the store, as the brand's (BrandHeader): `stripUnsafeHtml` keeps only
            safe markup, the same on the server and in the browser. A <div>: it may hold <p>. */}
        {description && (
          <div
            className="s-category-head__text"
            dangerouslySetInnerHTML={{ __html: stripUnsafeHtml(description) }}
          />
        )}
      </div>
    </header>
  );
}
