// Raed registers this element for all lists and sliders. It uses the structure
// of UoProductCard, including its separate price, inventory and merchant flags.
const html = (value = '') => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
const safeUrl = value => {
  if (!value) return '';
  try {
    const url = new URL(value, document.baseURI);
    return ['http:', 'https:'].includes(url.protocol) ? html(value) : '';
  } catch { return ''; }
};
const amount = price => price?.amount ?? price;
const money = price => salla.money(amount(price));
const number = value => salla.helpers.number(Number(value));
const t = (name, values = {}) => {
  const key = 'uoctc.card.' + name;
  const text = window.kafaat?.t(key) || salla.lang.get(key);
  return html(text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, k) => values[k] ?? match));
};

function priceLine(product) {
  if (product.donation?.can_donate) return '';
  if (product.is_on_sale && amount(product.sale_price)) {
    return `<div class="s-product-card-sale-price uo-card__price uo-card__price--sale">
      <span class="uo-card__now">${money(product.sale_price)}</span>
      ${amount(product.regular_price) ? `<del class="uo-card__was"><span class="sr-only">${t('before')} </span>${money(product.regular_price)}</del>` : ''}
    </div>`;
  }
  if (amount(product.starting_price)) {
    return `<div class="s-product-card-starting-price uo-card__price">
      <span class="uo-card__from">${t('from')}</span>
      <span class="uo-card__now">${money(product.starting_price)}</span>
    </div>`;
  }
  const dash = salla.config.get('store.settings.product.show_price_as_dash') &&
    (product.price == null || Number(amount(product.price)) === 0);
  return `<div class="s-product-card-price uo-card__price">
    <span class="uo-card__now">${dash ? '-' : money(product.price)}</span>
  </div>`;
}

function flags(product, sale, withQuantity) {
  const title = product.preorder?.label?.trim() || product.promotion_title?.trim();
  const count = withQuantity ? Number(product.quantity) : 0;
  if (!title && !sale && !(count > 0)) return '';
  const before = Number(amount(product.regular_price));
  const now = Number(amount(product.sale_price ?? product.price));
  const percent = before > now && now > 0 ? Math.round((1 - now / before) * 100) : 0;
  return `<div class="uo-card__flags">
    ${sale ? `<span class="uo-card__flag uo-card__flag--sale">${percent ? t('discount', {percent: number(percent)}) : t('sale')}</span>` : ''}
    ${title ? `<span class="uo-card__flag">${html(title)}</span>` : ''}
    ${count > 0 ? `<span class="uo-card__flag uo-card__flag--count">${t('remained', {count: number(count)})}</span>` : ''}
  </div>`;
}

const markFavorite = (id, pressed) => {
  document.querySelectorAll('.uo-card__wish[data-id="' + Number(id) + '"], .btn--wishlist[data-id="' + Number(id) + '"]').forEach(button => {
    button.setAttribute('aria-pressed', String(pressed));
    if (button.classList.contains('uo-card__wish')) {
      button.classList.toggle('s-product-card-wishlist-added', pressed);
      button.classList.toggle('not-added', !pressed);
    }
  });
};

// Only hand off booking on a native Salla webview with its bridge active.
// The web widget continues to own guest sign-in and regular web redirects.
function registerCardEvents() {
  salla.hooks?.registerHook?.('salla-add-product-button', 'componentDidLoad', button => {
    if (button.productType !== 'booking' || !button.host?.closest('.uo-card') || !button.addBookingProduct) return;
    const book = button.addBookingProduct.bind(button);
    button.addBookingProduct = async () => {
      if (!salla.mobile?.isSpaWebview?.() || salla.config.isGuest()) return book();
      try {
        const response = await salla.booking.add(button.productId, false);
        const redirect = response?.data?.redirect;
        if (redirect?.to === 'booking' && redirect.url) {
          salla.event.dispatch('mobile::booking.open', {url: redirect.url});
        }
        button.success?.emit(response);
      } catch (error) { button.failed?.emit(error); }
    };
  });
  salla.wishlist.event.onAdded((_, id) => markFavorite(id, true));
  salla.wishlist.event.onRemoved((_, id) => markFavorite(id, false));
}

if (window.app?.status === 'ready') registerCardEvents();
else document.addEventListener('theme::ready', registerCardEvents, {once: true});

class ProductCard extends HTMLElement {
  static get observedAttributes() { return ['horizontal', 'product']; }

  connectedCallback() {
    if (window.app?.status === 'ready') this.render();
    else document.addEventListener('theme::ready', () => this.isConnected && this.render(), {once: true});
  }

  attributeChangedCallback(key, oldValue, value) {
    if (value === oldValue) return;
    if (key === 'product' && value) this.product = JSON.parse(value);
    if (this.isConnected && window.app?.status === 'ready') this.render();
  }

  render() {
    const p = this.product;
    if (!p) return;
    const id = Number(p.id);
    const full = this.hasAttribute('fullImage');
    const minimal = this.hasAttribute('minimal');
    const special = this.hasAttribute('isSpecial');
    const horizontal = this.hasAttribute('horizontal') || this.closest('[data-view="list"]');
    const layout = full ? 'fullImage' : minimal ? 'minimal' : special ? 'special' : horizontal ? 'horizontal' : 'vertical';
    const hideAdd = this.hasAttribute('hideAddBtn');
    const fit = salla.config.get('store.settings.product.fit_type');
    const noPhoto = !p.image?.url && !p.thumbnail;
    const image = safeUrl(p.image?.url || p.thumbnail || salla.url.asset(salla.config.get('theme.settings.placeholder')));
    const imageFit = noPhoto || salla.url.is_placeholder(p.image?.url) || fit === 'contain' ? 'contain' : 'cover';
    const sale = Boolean(p.is_on_sale && amount(p.sale_price));
    const url = safeUrl(p.url);
    const name = html(p.name);
    const liked = !salla.config.isGuest() && salla.storage.get('salla::wishlist', []).map(Number).includes(id);
    const notify = ![false, 0, '', '0', 'false'].includes(window.notify_when_available_in_card);
    const status = p.is_out_of_stock && notify && !['donating','financial_support'].includes(p.type) ? 'out-and-notify' : p.status;
    const heart = `<div class="s-button-wrap">
      <button type="button" class="s-button-element s-button-icon s-button-outline s-button-light-outline s-button-loader-center s-product-card-wishlist-btn uo-card__wish ${liked ? 's-product-card-wishlist-added' : 'not-added'}"
        data-id="${id}" aria-label="${t('wishlist')}" aria-pressed="${liked}">
        <span class="s-button-text"><i class="sicon-heart" aria-hidden="true"></i></span>
      </button>
    </div>`;
    const classes = ['s-product-card', 's-product-card-entry', 'uo-card', 'uo-card--' + layout,
      's-product-card-' + (full ? 'full-image' : layout),
      fit && !minimal && !special && !full && 's-product-card-fit-height',
      this.hasAttribute('shadowOnHover') && 's-product-card-shadow',
      p.donation && 's-product-card-donation',
      sale && 'uo-card--sale',
      p.is_out_of_stock && 's-product-card-out-of-stock',
      p.is_out_of_stock && 'uo-card--sold-out'].filter(Boolean);
    if (this.cardClasses) this.classList.remove(...this.cardClasses);
    this.cardClasses = classes;
    this.classList.add(...classes);
    this.id = 'product-card-' + id;
    this.dataset.productId = id;
    if (noPhoto) this.dataset.imagePlaceholder = 'true';
    else delete this.dataset.imagePlaceholder;

    const rating = p.rating?.stars ? number(p.rating.stars) : null;
    this.innerHTML = `
      <div class="${full ? 's-product-card-image-full' : 's-product-card-image'} uo-card__media">
        <a ${url ? 'href="' + url + '"' : ''} aria-label="${name}">
          <img class="s-product-card-image-${imageFit}" ${image ? 'src="' + image + '"' : ''} alt="${html(p.image?.alt || p.name)}" width="300" height="300" loading="lazy">
        </a>
        ${full && url ? `<a href="${url}" aria-label="${name}" class="s-product-card-overlay"></a>` : ''}
        ${full || minimal ? '' : flags(p, sale, this.hasAttribute('showQuantity'))}
        ${p.is_out_of_stock && !full ? `<span class="uo-card__sold-out">${t('soldOut')}</span>` : ''}
        ${hideAdd || minimal ? heart : ''}
      </div>
      <div class="s-product-card-content uo-card__body">
        ${special && Number(p.quantity) > 0 ? `<div class="s-product-card-content-pie">
          <span><b>${number(p.quantity)}</b>${t('left')}</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -1 36 34" class="s-product-card-content-pie-svg" aria-hidden="true">
            <circle cx="16" cy="16" r="15.9155" class="s-product-card-content-pie-svg-base" />
            <circle cx="16" cy="16" r="15.9155" class="s-product-card-content-pie-svg-bar" style="stroke-dashoffset:${p.quantity > 100 ? 50 : 100-Number(p.quantity)}" />
          </svg>
        </div>` : ''}
        <div class="s-product-card-content-main uo-card__head ${special ? 's-product-card-content-extra-padding' : ''}">
          <h3 class="s-product-card-content-title uo-card__title"><a ${url ? 'href="' + url + '"' : ''}>${name}</a></h3>
          ${p.subtitle && !minimal ? `<p class="s-product-card-content-subtitle uo-card__subtitle">${html(p.subtitle)}</p>` : ''}
        </div>
        <div class="s-product-card-content-sub uo-card__meta ${special ? 's-product-card-content-extra-padding' : ''}">
          ${priceLine(p)}
          ${rating ? `<span class="s-product-card-rating uo-card__rating" aria-label="${t('rating',{stars:rating,max:number(5)})}">
            <i class="sicon-star2" aria-hidden="true"></i><span aria-hidden="true">${html(rating)}</span>
          </span>` : ''}
        </div>
        ${hideAdd ? '' : `<div class="s-product-card-content-footer uo-card__actions">
          <salla-add-product-button fill="solid" width="wide" loader-position="center"
            product-id="${id}" product-status="${html(status)}" product-type="${html(p.type)}" ${p.has_preorder_campaign ? 'has-pre-order' : ''}></salla-add-product-button>
          ${minimal ? '' : heart}
        </div>`}
      </div>`;
    this.querySelector('.uo-card__wish')?.addEventListener('click', () => salla.wishlist.toggle(id));
  }
}

customElements.define('custom-salla-product-card', ProductCard);
