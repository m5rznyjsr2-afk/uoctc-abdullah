import { SallaQuickBuy } from '@salla.sa/twilight-components-react/quick-buy';
import { useCartContext } from '@salla.sa/twilight-theme-engine/contexts';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';

/** The cart's total as a number, or `undefined` when it holds none. */
function cartAmount(total: unknown): number | undefined {
  const value =
    typeof total === 'object' && total !== null ? (total as { amount?: unknown }).amount : total;
  const amount = Number(value);
  return value === '' || value == null || !Number.isFinite(amount) ? undefined : amount;
}

/**
 * Quick buy for the whole cart: Salla's Apple Pay button for an existing cart (`cartId` with
 * `applePayOnly`, /web-components/salla-quick-buy), under the "Complete order" button
 * (`cart:summary.end`, registered in `app/hooks/index.tsx`).
 *
 * On by default, with no theme setting: it follows the store's own quick-buy (fast checkout)
 * setting, `store.settings.buy_now`, which is `null` when the store has it off (/data/store).
 * The product page's quick buy follows the same setting (`salla-add-product-button`). The
 * button then shows only where the store accepts Apple Pay and the browser and currency can pay
 * with it; elsewhere it renders nothing.
 *
 * The cart comes from `CartContextProvider`, which the cart page (`CartPage`) mounts around the
 * summary: hook slots pass a handler no cart (/data/cart).
 */
export function CartQuickBuy() {
  const { store } = useTwilight();
  const cart = useCartContext()?.cart;
  if (!store?.settings?.buy_now || !cart?.id || !cart.items?.length) return null;

  const amount = cartAmount(cart.total);
  return (
    <div className="cart-quick-buy">
      <SallaQuickBuy
        applePayOnly
        cartId={String(cart.id)}
        isRequireShipping={!!cart.is_require_shipping}
        {...(amount === undefined ? {} : { amount })}
      />
    </div>
  );
}
