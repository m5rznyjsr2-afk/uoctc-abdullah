import { registry } from '@salla.sa/twilight-theme-engine';
import { UoProductCard } from './UoProductCard';

/**
 * Makes the store's own card (`UoProductCard`) the card of every product list: the engine's
 * listing pages and home blocks, and the theme's blocks, which render the engine's
 * `ProductCard` (`./ProductCard`). `override` alone is ignored: the engine switches only when
 * the key was registered first. Called once, at module scope in `app/router.tsx`, before the
 * first render (the engine reads the override once per card).
 */
export function registerProductCard(): void {
  registry.register('product:card', UoProductCard);
  registry.override('product:card', UoProductCard);
}
