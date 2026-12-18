/**
 * The product card the theme's own lists and blocks render: the engine's `ProductCard`,
 * which shows the card registered as `product:card` (the store's `UoProductCard`, see
 * `./registerProductCard.ts`). Importing it from the engine, as Salla's guide asks
 * (recipes/replace-the-product-card), keeps one card on the engine's pages and the theme's.
 */
export { ProductCard } from '@salla.sa/twilight-theme-engine/product';
