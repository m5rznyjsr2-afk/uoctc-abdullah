import { useCallback, useEffect, useMemo } from 'react';
import { SallaAddProductButton } from '@salla.sa/twilight-components-react/add-product-button';
import { Image, Link } from '@salla.sa/twilight-theme-engine/common';
import { useNumber } from '@salla.sa/twilight-theme-engine/hooks';
import { useAsset } from '@salla.sa/twilight-theme-engine/hooks/useAsset';
import { useHostAttributes } from '@salla.sa/twilight-theme-engine/hooks/useHostAttributes';
import { useMoney } from '@salla.sa/twilight-theme-engine/hooks/useMoney';
import { useWishlist } from '@salla.sa/twilight-theme-engine/hooks/useWishlist';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import type { ProductCardProps } from '@salla.sa/twilight-theme-engine/product';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { registerNativeBookingHook } from '../../lib/nativeBooking';
import { isZeroPrice } from '../../lib/priceDash';
import { withImageFallback } from '../../lib/productImage';
import { fill } from '../uoctc/i18n';
import { WishlistHeartButton } from './WishlistHeartButton';

/** Widths the CDN is asked for; the browser picks one from `sizes`. */
const SRCSET_WIDTHS = [150, 300, 450, 600] as const;
/** Two cards a row on phones, four from 768px (`.s-products-list-vertical-cards`). */
const GRID_SIZES = '(min-width: 768px) 25vw, 50vw';
/** The wide cards of the featured-products grid (`fullImage`, `minimal`). */
const WIDE_SIZES = '(min-width: 1024px) 50vw, 100vw';

type CardProduct = Pick<
  Product,
  | 'is_on_sale'
  | 'sale_price'
  | 'regular_price'
  | 'price'
  | 'is_out_of_stock'
  | 'status'
  | 'type'
>;

/**
 * The discount as a whole percent of the price before it, for the card's sale flag; `null`
 * when the product is not on sale or the two prices do not give one (the API sends no
 * `discount_percentage`, so it is worked out from the prices).
 */
export function discountPercent(product: CardProduct): number | null {
  if (!product.is_on_sale) return null;
  const before = Number(product.regular_price);
  const now = Number(product.sale_price ?? product.price);
  if (!(before > 0) || !(now > 0) || now >= before) return null;
  const percent = Math.round((1 - now / before) * 100);
  return percent >= 1 ? percent : null;
}

/**
 * The state handed to `<salla-add-product-button>`: a sold-out product offers «notify me
 * when available» unless the merchant turned `notify_when_available_in_card` off; donations
 * keep their own button.
 */
export function addButtonStatus(
  product: CardProduct,
  notifyInCard: boolean
): Product['status'] | 'out-and-notify' {
  return notifyInCard &&
    product.is_out_of_stock &&
    product.type !== 'donating' &&
    product.type !== 'financial_support'
    ? 'out-and-notify'
    : product.status;
}

/** The merchant's own word on the photo: a pre-order label first, then the promotion title. */
export function merchantFlag(product: Pick<Product, 'preorder' | 'promotion_title'>): string {
  const preorder = product.preorder?.label;
  if (typeof preorder === 'string' && preorder.trim()) return preorder.trim();
  return product.promotion_title?.trim() ?? '';
}

/**
 * The store's own product card («كفاءات» look), registered as `product:card` in
 * `app/router.tsx`, so every product list, slider and home block shows it.
 *
 * - A sale shows a gold flag with the discount and the old price struck through.
 * - A sold-out product shows its photo faded under a «sold out» band, its price muted, and
 *   «notify me when available» in place of «add to cart» (unless the merchant turned that
 *   off in the theme settings, when the button reads sold out and cannot be pressed).
 * - Layouts: `vertical` (grid) and `horizontal` (list) follow the theme settings; the
 *   featured-products blocks also ask for `special`, `fullImage` and `minimal`.
 * - The photo box keeps the card's width and height attributes (and the
 *   `product_card_img_ratio` setting's ratio), so the card does not move when it loads.
 * - Keeps the class names Salla apps look for: `s-product-card-entry` with
 *   `data-product-id`, and the wishlist heart's `data-id`.
 * - Links to the product with the engine's `Link`, so opening it does not reload the page.
 * Styles: `app/styles/uoctc/cards.css`.
 */
export function UoProductCard({
  product: given,
  layout = 'vertical',
  className = '',
  withShadow = false,
  withQuantity = false,
  withoutAddButton = false,
  index = 0,
  imagePriority = false,
  sizes,
}: ProductCardProps) {
  const { t } = useTranslation();
  const { format } = useMoney();
  const { format: formatNumber } = useNumber();
  const { store, theme, currency } = useTwilight();
  const { isPlaceholder } = useAsset();
  const wishlist = useWishlist();

  useEffect(() => {
    registerNativeBookingHook();
  }, []);

  const { product, isPlaceholder: noPhoto } = useMemo(() => withImageFallback(given), [given]);
  const productId = Number(product.id);

  const isVertical = layout === 'vertical';
  const isHorizontal = layout === 'horizontal';
  const isFullImage = layout === 'fullImage';
  const isMinimal = layout === 'minimal';
  const isSpecial = layout === 'special';

  const notifyInCard = theme?.settings?.notify_when_available_in_card !== false;
  const status = addButtonStatus(product, notifyInCard);
  const soldOut = Boolean(product.is_out_of_stock);
  const percent = discountPercent(product);
  const onSale = Boolean(product.is_on_sale && product.sale_price);
  const flag = merchantFlag(product);
  const fitType = store?.settings?.product?.fit_type;
  const imageFit =
    noPhoto || isPlaceholder(product.image?.url) ? 'contain' : fitType || 'cover';

  const addButtonRef = useHostAttributes({
    fill: 'solid',
    width: 'wide',
    'loader-position': 'center',
  });

  const inWishlist = wishlist.has(productId);
  const toggleWishlist = useCallback(() => wishlist.toggle(productId), [wishlist, productId]);
  const heart = (
    <WishlistHeartButton
      productId={productId}
      ariaLabel={t('uoctc.card.wishlist', 'أضف إلى المفضلة أو احذف منها')}
      pressed={inWishlist}
      className={`s-product-card-wishlist-btn uo-card__wish ${inWishlist ? 's-product-card-wishlist-added' : 'not-added'}`}
      onClick={toggleWishlist}
    />
  );

  const classes = [
    'uo-card',
    `uo-card--${layout}`,
    's-product-card',
    's-product-card-entry',
    isVertical && 's-product-card-vertical',
    isHorizontal && 's-product-card-horizontal',
    // The store's unified photo height (Salla's `fit_type`), as on the built-in card.
    fitType && (isVertical || isHorizontal) && 's-product-card-fit-height',
    isSpecial && 's-product-card-special',
    isFullImage && 's-product-card-full-image',
    isMinimal && 's-product-card-minimal',
    product.donation && 's-product-card-donation',
    withShadow && 's-product-card-shadow',
    onSale && 'uo-card--sale',
    soldOut && 's-product-card-out-of-stock uo-card--sold-out',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const showFlags = !isFullImage && !isMinimal;
  const remained = withQuantity && Number(product.quantity) > 0 ? Number(product.quantity) : 0;

  return (
    <div
      id={`product-card-${product.id}`}
      className={classes}
      data-product-id={product.id}
      data-image-placeholder={noPhoto ? 'true' : undefined}
      style={{ animationDelay: `${index * 100}ms` }}
    >
      <div className={`${isFullImage ? 's-product-card-image-full' : 's-product-card-image'} uo-card__media`}>
        <Link to={product.url} aria-label={product.name}>
          <Image
            className={`s-product-card-image-${imageFit}`}
            src={product.image?.url}
            alt={product.image?.alt || product.name}
            width={300}
            height={300}
            sizes={sizes ?? (isFullImage || isMinimal ? WIDE_SIZES : GRID_SIZES)}
            srcSetWidths={SRCSET_WIDTHS}
            aspectRatio="1/1"
            priority={imagePriority}
          />
        </Link>
        {isFullImage && (
          <Link to={product.url} aria-label={product.name} className="s-product-card-overlay" />
        )}
        {showFlags && (onSale || flag || remained > 0) && (
          <div className="uo-card__flags">
            {onSale && (
              <span className="uo-card__flag uo-card__flag--sale">
                {percent
                  ? fill(t('uoctc.card.discount', 'خصم {{percent}}٪'), {
                      percent: formatNumber(percent),
                    })
                  : t('uoctc.card.sale', 'تخفيض')}
              </span>
            )}
            {flag && <span className="uo-card__flag">{flag}</span>}
            {remained > 0 && (
              <span className="uo-card__flag uo-card__flag--count">
                {fill(t('uoctc.card.remained', 'المتبقي: {{count}}'), {
                  count: formatNumber(remained),
                })}
              </span>
            )}
          </div>
        )}
        {soldOut && !isFullImage && (
          <span className="uo-card__sold-out">{t('uoctc.card.soldOut', 'نفدت الكمية')}</span>
        )}
        {(withoutAddButton || isMinimal) && heart}
      </div>

      <div className="s-product-card-content uo-card__body">
        {isSpecial && Number(product.quantity) > 0 && (
          <div className="s-product-card-content-pie">
            <span>
              <b>{formatNumber(Number(product.quantity))}</b>
              {t('uoctc.card.left', 'متبقٍ')}
            </span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="-2 -1 36 34"
              className="s-product-card-content-pie-svg"
              aria-hidden="true"
            >
              <circle cx="16" cy="16" r="15.9155" className="s-product-card-content-pie-svg-base" />
              <circle cx="16" cy="16" r="15.9155" className="s-product-card-content-pie-svg-bar" />
            </svg>
          </div>
        )}

        <div
          className={`s-product-card-content-main uo-card__head ${isSpecial ? 's-product-card-content-extra-padding' : ''}`}
        >
          <h3 className="s-product-card-content-title uo-card__title">
            <Link to={product.url}>{product.name}</Link>
          </h3>
          {product.subtitle && !isMinimal && (
            <p className="s-product-card-content-subtitle uo-card__subtitle">{product.subtitle}</p>
          )}
        </div>

        <div
          className={`s-product-card-content-sub uo-card__meta ${isSpecial ? 's-product-card-content-extra-padding' : ''}`}
        >
          {!product.donation?.can_donate && (
            <CardPrice
              product={product}
              currencyCode={currency?.code ?? product.currency}
              showDash={Boolean(store?.settings?.product?.show_price_as_dash)}
              format={format}
            />
          )}
          {product.rating?.stars ? (
            <span
              className="s-product-card-rating uo-card__rating"
              aria-label={fill(t('uoctc.card.rating', 'التقييم {{stars}} من {{max}}'), {
                stars: formatNumber(product.rating.stars),
                max: formatNumber(5),
              })}
            >
              <i className="sicon-star2" aria-hidden="true" />
              <span aria-hidden="true">{formatNumber(product.rating.stars)}</span>
            </span>
          ) : null}
        </div>

        {!withoutAddButton && (
          <div className="s-product-card-content-footer uo-card__actions">
            <SallaAddProductButton
              ref={addButtonRef}
              fill="solid"
              width="wide"
              productId={product.id}
              productStatus={status}
              productType={product.type}
              hasPreOrder={product.has_preorder_campaign}
            />
            {!isMinimal && heart}
          </div>
        )}
      </div>
    </div>
  );
}

/** The price line: the sale price with the old one struck, «from» a starting price, or the price. */
function CardPrice({
  product,
  currencyCode,
  showDash,
  format,
}: {
  product: Product;
  currencyCode: string | undefined;
  showDash: boolean;
  format: ReturnType<typeof useMoney>['format'];
}) {
  const { t } = useTranslation();
  const options = { currency: currencyCode };

  if (product.is_on_sale && product.sale_price) {
    return (
      <div className="s-product-card-sale-price uo-card__price uo-card__price--sale">
        <span className="uo-card__now">{format(product.sale_price, options)}</span>
        {product.regular_price ? (
          <del className="uo-card__was">
            <span className="sr-only">{t('uoctc.card.before', 'السعر قبل الخصم:')} </span>
            {format(product.regular_price, options)}
          </del>
        ) : null}
      </div>
    );
  }

  if (product.starting_price) {
    return (
      <div className="s-product-card-starting-price uo-card__price">
        <span className="uo-card__from">{t('uoctc.card.from', 'يبدأ من')}</span>
        <span className="uo-card__now">{format(product.starting_price, options)}</span>
      </div>
    );
  }

  // The store's «show a dash instead of a zero price» option (Twig card parity).
  const dash = showDash && (isZeroPrice(product.price) || product.price == null);
  return (
    <div className="s-product-card-price uo-card__price">
      <span className="uo-card__now">{dash ? '-' : format(product.price, options)}</span>
    </div>
  );
}
