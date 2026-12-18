import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';

type Handler = (context: unknown) => React.ReactNode;
const handlers = new Map<string, Handler[]>();

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  HookName: {
    BODY_END: 'body:end',
    PRODUCT_DESCRIPTION: 'product:single.description',
    CART_SUBMIT_END: 'cart:submit.end',
    CART_SUMMARY_END: 'cart:summary.end',
    THANK_YOU_START: 'thank-you:start',
    THANK_YOU_ITEMS_START: 'thank-you:items.start',
    THANK_YOU_ITEMS_END: 'thank-you:items.end',
    THANK_YOU_PAYMENT_END: 'thank-you:payment.end',
    THANK_YOU_END: 'thank-you:end',
  },
  hookRegistry: {
    register: (name: string, handler: Handler) => {
      handlers.set(name, [...(handlers.get(name) ?? []), handler]);
    },
  },
}));

vi.mock('@salla.sa/twilight-theme-engine/home', () => ({ PageBlocks: () => null }));
vi.mock('../../app/components/cart', () => ({
  AddProductToast: () => null,
  CartQuickBuy: () => <div data-testid="cart-quick-buy" />,
}));
vi.mock('../../app/components/product', () => ({ DigitalFilesSettings: () => null }));

describe("the cart's quick buy", () => {
  beforeAll(async () => {
    const { registerThemeHooks } = await import('../../app/hooks');
    registerThemeHooks();
  });

  it('sits under the checkout button, at the end of the order summary', () => {
    const [handler] = handlers.get('cart:summary.end') ?? [];
    expect(handler).toBeTypeOf('function');
    const { getByTestId } = render(<>{handler({ twilight: {} })}</>);
    expect(getByTestId('cart-quick-buy')).toBeTruthy();
  });

  // That slot is a flex row with the button: a second item there would take half its width.
  it("is not put in the checkout button's own row", () => {
    expect(handlers.get('cart:submit.end')).toBeUndefined();
  });
});
