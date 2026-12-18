import { forwardRef } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import {
  UoProductCard,
  addButtonStatus,
  discountPercent,
  merchantFlag,
} from '../../../app/components/product/UoProductCard';
import { PRODUCT_IMAGE_PLACEHOLDER } from '../../../app/lib/productImage';

const wishlistState = { ids: [] as number[] };
const settings = {
  showPriceAsDash: false,
  fitType: undefined as string | undefined,
  notifyInCard: undefined as boolean | undefined,
};

vi.mock('@salla.sa/twilight-components-react/add-product-button', () => ({
  SallaAddProductButton: forwardRef<
    HTMLDivElement,
    { productId: unknown; productStatus: string; productType?: string; hasPreOrder?: boolean }
  >(function AddButton({ productId, productStatus, productType, hasPreOrder }, ref) {
    return (
      <div
        ref={ref}
        data-testid="add-button"
        data-product-id={String(productId)}
        data-status={productStatus}
        data-type={productType}
        data-preorder={String(Boolean(hasPreOrder))}
      />
    );
  }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Image: ({
    src,
    alt,
    className,
    width,
    height,
    sizes,
  }: {
    src?: string;
    alt?: string;
    className?: string;
    width?: number;
    height?: number;
    sizes?: string;
  }) => (
    <img src={src} alt={alt} className={className} width={width} height={height} sizes={sizes} />
  ),
  Link: ({
    to,
    children,
    className,
    'aria-label': label,
  }: {
    to: string;
    children?: unknown;
    className?: string;
    'aria-label'?: string;
  }) => (
    <a href={to} className={className} aria-label={label}>
      {children as never}
    </a>
  ),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks', () => ({
  useNumber: () => ({ format: (n: number) => `n${n}` }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useAsset', () => ({
  useAsset: () => ({ isPlaceholder: (url?: string) => !url || url.includes('placeholder') }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useHostAttributes', () => ({
  useHostAttributes: () => () => {},
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useMoney', () => ({
  useMoney: () => ({
    format: (amount: unknown, options?: { currency?: string }) => (
      <span className="money">{`${String(amount)} ${options?.currency ?? ''}`.trim()}</span>
    ),
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useWishlist', () => ({
  useWishlist: () => ({
    has: (id: number) => wishlistState.ids.includes(id),
    toggle: vi.fn((id: number) => {
      wishlistState.ids = wishlistState.ids.includes(id)
        ? wishlistState.ids.filter((x) => x !== id)
        : [...wishlistState.ids, id];
    }),
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/providers', () => ({
  useTwilight: () => ({
    store: {
      settings: {
        product: { show_price_as_dash: settings.showPriceAsDash, fit_type: settings.fitType },
      },
    },
    theme: { settings: { notify_when_available_in_card: settings.notifyInCard } },
    currency: { code: 'SAR' },
  }),
}));
vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fallback?: string) => fallback ?? _k }),
}));
vi.mock('../../../app/lib/nativeBooking', () => ({ registerNativeBookingHook: vi.fn() }));

const base = {
  id: '42',
  name: 'ISO 9001 Lead Auditor',
  url: 'https://store.example/p42',
  image: { url: 'https://cdn.example/p42.webp', alt: '' },
  price: 1500,
  regular_price: 1500,
  sale_price: null,
  is_on_sale: false,
  is_out_of_stock: false,
  status: 'sale',
  type: 'service',
  currency: 'SAR',
  rating: null,
};
const product = (patch: Record<string, unknown> = {}) => ({ ...base, ...patch }) as never;

const card = () => document.querySelector<HTMLElement>('.uo-card')!;
const has = (cls: string) => card().classList.contains(cls);

beforeEach(() => {
  settings.showPriceAsDash = false;
  settings.fitType = undefined;
  settings.notifyInCard = undefined;
  wishlistState.ids = [];
  cleanup();
});

describe('UoProductCard', () => {
  it('shows the photo, the name and the price, each linking to the product', () => {
    render(<UoProductCard product={product()} />);
    expect(has('s-product-card-entry')).toBe(true);
    expect(has('s-product-card-vertical')).toBe(true);
    expect(card().getAttribute('data-product-id')).toBe('42');
    const title = card().querySelector('.uo-card__title a')!;
    expect(title.textContent).toBe('ISO 9001 Lead Auditor');
    expect(title.getAttribute('href')).toBe('https://store.example/p42');
    const photo = card().querySelector<HTMLImageElement>('.uo-card__media img')!;
    expect(photo.getAttribute('src')).toBe('https://cdn.example/p42.webp');
    expect(photo.getAttribute('width')).toBe('300');
    expect(photo.getAttribute('height')).toBe('300');
    expect(photo.closest('a')!.getAttribute('aria-label')).toBe('ISO 9001 Lead Auditor');
    expect(card().querySelector('.uo-card__price')!.textContent).toBe('1500 SAR');
    expect(card().querySelector('.uo-card__flags')).toBeNull();
    expect(card().querySelector('.uo-card__sold-out')).toBeNull();
  });

  it('shows a sale with its percent, the new price and the old one struck through', () => {
    render(<UoProductCard product={product({ is_on_sale: true, sale_price: 1200 })} />);
    expect(has('uo-card--sale')).toBe(true);
    expect(card().querySelector('.uo-card__flag--sale')!.textContent).toBe('خصم n20٪');
    expect(card().querySelector('.uo-card__now')!.textContent).toBe('1200 SAR');
    const was = card().querySelector('del.uo-card__was')!;
    expect(was.textContent).toBe('السعر قبل الخصم: 1500 SAR');
    expect(was.querySelector('.sr-only')).not.toBeNull();
  });

  it('names a sale without a percent when the prices do not give one', () => {
    render(
      <UoProductCard
        product={product({ is_on_sale: true, sale_price: 1200, regular_price: null })}
      />
    );
    expect(card().querySelector('.uo-card__flag--sale')!.textContent).toBe('تخفيض');
    expect(card().querySelector('del')).toBeNull();
  });

  it('shows a sold-out product faded under a band, with «notify me» in its button', () => {
    render(<UoProductCard product={product({ is_out_of_stock: true, status: 'out' })} />);
    expect(has('uo-card--sold-out')).toBe(true);
    expect(has('s-product-card-out-of-stock')).toBe(true);
    expect(card().querySelector('.uo-card__sold-out')!.textContent).toBe('نفدت الكمية');
    expect(card().querySelector('[data-testid="add-button"]')!.getAttribute('data-status')).toBe(
      'out-and-notify'
    );
  });

  it('keeps the sold-out button when the merchant turned «notify me» off in the card', () => {
    settings.notifyInCard = false;
    render(<UoProductCard product={product({ is_out_of_stock: true, status: 'out' })} />);
    expect(card().querySelector('[data-testid="add-button"]')!.getAttribute('data-status')).toBe(
      'out'
    );
  });

  it('shows a starting price with «from»', () => {
    render(<UoProductCard product={product({ starting_price: 900 })} />);
    const price = card().querySelector('.s-product-card-starting-price')!;
    expect(price.querySelector('.uo-card__from')!.textContent).toBe('يبدأ من');
    expect(price.querySelector('.uo-card__now')!.textContent).toBe('900 SAR');
  });

  it('shows a dash for a zero price when the store asks for it, and the price otherwise', () => {
    settings.showPriceAsDash = true;
    render(<UoProductCard product={product({ price: 0 })} />);
    expect(card().querySelector('.uo-card__now')!.textContent).toBe('-');
    cleanup();
    settings.showPriceAsDash = false;
    render(<UoProductCard product={product({ price: 0 })} />);
    expect(card().querySelector('.uo-card__now')!.textContent).toBe('0 SAR');
  });

  it('shows the placeholder, whole, for a product with no photo', () => {
    render(<UoProductCard product={product({ image: undefined })} />);
    expect(card().getAttribute('data-image-placeholder')).toBe('true');
    const photo = card().querySelector<HTMLImageElement>('.uo-card__media img')!;
    expect(photo.getAttribute('src')).toBe(PRODUCT_IMAGE_PLACEHOLDER);
    expect(photo.className).toBe('s-product-card-image-contain');
  });

  it('fills the photo box, or follows the store photo fit', () => {
    render(<UoProductCard product={product()} />);
    expect(card().querySelector('img')!.className).toBe('s-product-card-image-cover');
    expect(has('s-product-card-fit-height')).toBe(false);
    cleanup();
    settings.fitType = 'contain';
    render(<UoProductCard product={product()} />);
    expect(card().querySelector('img')!.className).toBe('s-product-card-image-contain');
    expect(has('s-product-card-fit-height')).toBe(true);
  });

  it('lays out a list card for the horizontal layout', () => {
    render(<UoProductCard product={product()} layout="horizontal" />);
    expect(has('s-product-card-horizontal')).toBe(true);
    expect(has('s-product-card-vertical')).toBe(false);
    expect(has('uo-card--horizontal')).toBe(true);
  });

  it('toggles the wishlist from the heart next to the button, as pressed or not', () => {
    render(<UoProductCard product={product()} />);
    const heart = card().querySelector<HTMLButtonElement>('.uo-card__actions .uo-card__wish')!;
    // Wishlist apps find the heart by the product id, as on Twig cards.
    expect(heart.getAttribute('data-id')).toBe('42');
    expect(heart.getAttribute('aria-pressed')).toBe('false');
    expect(heart.getAttribute('aria-label')).toBe('أضف إلى المفضلة أو احذف منها');
    fireEvent.click(heart);
    expect(wishlistState.ids).toEqual([42]);
  });

  it('shows a saved product as pressed when the list sends its id as a string', () => {
    wishlistState.ids = [42];
    render(<UoProductCard product={product()} />);
    const heart = card().querySelector('.uo-card__wish')!;
    expect(heart.getAttribute('aria-pressed')).toBe('true');
    expect(heart.classList.contains('s-product-card-wishlist-added')).toBe(true);
  });

  it('moves the heart onto the photo when the card has no button', () => {
    render(<UoProductCard product={product()} withoutAddButton />);
    expect(card().querySelector('[data-testid="add-button"]')).toBeNull();
    expect(card().querySelector('.uo-card__media .uo-card__wish')).not.toBeNull();
  });

  it('shows the merchant label and the count left when asked', () => {
    render(
      <UoProductCard
        product={product({ promotion_title: ' عرض خاص ', quantity: 3 })}
        withQuantity
      />
    );
    const flags = [...card().querySelectorAll('.uo-card__flag')].map((f) => f.textContent);
    expect(flags).toEqual(['عرض خاص', 'المتبقي: n3']);
  });
});

describe('card helpers', () => {
  const sale = (regular: unknown, now: unknown) =>
    ({ is_on_sale: true, regular_price: regular, sale_price: now, price: now }) as never;

  it('work out the discount from the two prices', () => {
    expect(discountPercent(sale(1500, 1200))).toBe(20);
    expect(discountPercent(sale('200.00', '150.00'))).toBe(25);
    expect(discountPercent(sale(100, 100))).toBeNull();
    expect(discountPercent(sale(null, 100))).toBeNull();
    expect(discountPercent({ ...sale(1500, 1200), is_on_sale: false })).toBeNull();
  });

  it('offer «notify me» for a sold-out product, but not for a donation', () => {
    const out = { is_out_of_stock: true, status: 'out', type: 'service' } as never;
    expect(addButtonStatus(out, true)).toBe('out-and-notify');
    expect(addButtonStatus(out, false)).toBe('out');
    expect(addButtonStatus({ ...(out as object), type: 'donating' } as never, true)).toBe('out');
  });

  it('take the pre-order label before the promotion title', () => {
    expect(merchantFlag({ preorder: { label: 'طلب مسبق' }, promotion_title: 'عرض' } as never)).toBe(
      'طلب مسبق'
    );
    expect(merchantFlag({ promotion_title: 'عرض' } as never)).toBe('عرض');
    expect(merchantFlag({ promotion_title: null } as never)).toBe('');
  });
});
