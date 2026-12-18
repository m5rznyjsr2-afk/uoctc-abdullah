import { describe, expect, it, vi } from 'vitest';

// The card itself is not rendered here.
vi.mock('../../../app/components/product/UoProductCard', () => ({
  UoProductCard: function UoProductCard() {
    return null;
  },
}));
vi.mock('@salla.sa/twilight-theme-engine/product', () => ({
  ProductCard: function EngineProductCard() {
    return null;
  },
}));

const { registry } = await import('@salla.sa/twilight-theme-engine');
const { registerProductCard } = await import(
  '../../../app/components/product/registerProductCard'
);
const { UoProductCard } = await import('../../../app/components/product/UoProductCard');
const { ProductCard } = await import('../../../app/components/product/ProductCard');
const engine = await import('@salla.sa/twilight-theme-engine/product');

describe('the product card registration', () => {
  it('makes the store card the one every list resolves', () => {
    registerProductCard();
    // The engine card renders the override only when an original is registered as well.
    expect(registry.getOriginal('product:card')).toBe(UoProductCard);
    expect(registry.resolve('product:card')).toBe(UoProductCard);
  });

  it("gives the theme's blocks the engine card, which resolves the store card", () => {
    expect(ProductCard).toBe(engine.ProductCard);
  });
});
