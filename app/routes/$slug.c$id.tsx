import { createFileRoute } from '@tanstack/react-router';
import { ProductListing, listingSearch } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import type { ProductListLoaderData } from '@salla.sa/twilight-theme-engine/routes/product-listing';
import { extendCategoryHead, withThemeHead } from '../lib/seoHead';

/**
 * ProductListing route configuration.
 * Loads page data via loader and renders the ProductListing component.
 */
export const Route = createFileRoute('/{-$locale}/$slug/c{$id}')({
  ...listingSearch,
  loader: ({ deps, params }): Promise<ProductListLoaderData> =>
    ProductListing.loader({
      params: { id: params.id, slug: params.slug },
      search: deps,
      locale: params.locale,
    }),
  // The engine's own route; only the tab title changes, to `Category - Store` like the
  // other pages (the engine writes `Category | Store` here).
  head: withThemeHead(ProductListing, extendCategoryHead),
  pendingComponent: () => <ProductListing.Pending />,
  component: ProductListingComponent,
});

/**
 * ProductListing page component.
 * Uses Route.useLoaderData() to access the data loaded by the route loader,
 * following React best practices for data fetching in route components.
 */
function ProductListingComponent() {
  const data: ProductListLoaderData = Route.useLoaderData();
  return <ProductListing.Component {...data} />;
}
