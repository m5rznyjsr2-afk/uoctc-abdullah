import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { CartContextProvider } from '@salla.sa/twilight-theme-engine/contexts';
import type { Cart } from '@salla.sa/twilight-theme-engine/types';
import { CartQuickBuy } from '../../../app/components/cart/CartQuickBuy';

const store = vi.hoisted(() => ({ settings: {} as Record<string, unknown> }));

vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({ store }),
}));

// The wrapper only mounts `<salla-quick-buy>`, Salla's own: here it shows the props it was given.
vi.mock('@salla.sa/twilight-components-react/quick-buy', () => ({
  SallaQuickBuy: (props: Record<string, unknown>) => (
    <div data-testid="quick-buy" data-props={JSON.stringify(props)} />
  ),
}));

/** `store.settings.buy_now` as the API sends it when the store has quick buy on. */
const BUY_NOW = { label: 'Salla', currency: 'SAR', supportedNetworks: ['mada', 'visa'] };

const makeCart = (fields: Record<string, unknown> = {}) =>
  ({
    id: 'c-5',
    items: [{ id: '1' }],
    total: 115,
    is_require_shipping: true,
    ...fields,
  }) as unknown as Cart;

function renderWithCart(cart: Cart | null) {
  return render(
    cart ? (
      <CartContextProvider value={{ cart }}>
        <CartQuickBuy />
      </CartContextProvider>
    ) : (
      <CartQuickBuy />
    )
  );
}

function quickBuyProps(container: HTMLElement) {
  const element = container.querySelector('[data-testid="quick-buy"]');
  return element && JSON.parse(element.getAttribute('data-props')!);
}

describe('CartQuickBuy', () => {
  beforeEach(() => {
    store.settings = { buy_now: BUY_NOW };
  });

  it("gives Salla's Apple Pay button the cart when the store has quick buy on", () => {
    const { container } = renderWithCart(makeCart());
    expect(container.querySelector('.cart-quick-buy [data-testid="quick-buy"]')).toBeTruthy();
    expect(quickBuyProps(container)).toEqual({
      applePayOnly: true,
      cartId: 'c-5',
      isRequireShipping: true,
      amount: 115,
    });
  });

  it('shows nothing when the store has quick buy off (`buy_now` is null)', () => {
    store.settings = { buy_now: null };
    const { container } = renderWithCart(makeCart());
    expect(container.innerHTML).toBe('');
  });

  it('shows nothing without the setting at all', () => {
    store.settings = {};
    expect(renderWithCart(makeCart()).container.innerHTML).toBe('');
  });

  it('shows nothing outside the cart page, which provides the cart, or for an empty cart', () => {
    expect(renderWithCart(null).container.innerHTML).toBe('');
    expect(renderWithCart(makeCart({ items: [] })).container.innerHTML).toBe('');
  });

  it('passes a cart that needs no shipping as such', () => {
    const { container } = renderWithCart(makeCart({ is_require_shipping: undefined }));
    expect(quickBuyProps(container).isRequireShipping).toBe(false);
  });

  it('reads the total from a number string or a money object, and leaves it out when there is none', () => {
    expect(quickBuyProps(renderWithCart(makeCart({ total: '99.5' })).container).amount).toBe(99.5);
    expect(
      quickBuyProps(renderWithCart(makeCart({ total: { amount: 42, currency: 'SAR' } })).container)
        .amount
    ).toBe(42);
    const props = quickBuyProps(renderWithCart(makeCart({ total: undefined })).container);
    expect(props).not.toHaveProperty('amount');
    expect(props.cartId).toBe('c-5');
  });
});
