import BasePage from './base-page';
import {validateProductOptions} from './partials/validate-product-options';
import initOptionsPanels from './partials/product-options-panel';
const tr = key => window.kafaat.t('pages.cart.' + key);

// Quantity and note both post the whole row so options are never lost. Keep
// changes per item ordered and flush any drafts before checkout.
function initCartRows() {
    const dialog = document.querySelector('#cart-removal');
    if (!dialog) return;
    const loggedIn = !salla.config.isGuest();
    let chosen;
    dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
    dialog.querySelector('[data-remove]').addEventListener('click', () => chosen(false));
    dialog.querySelector('[data-save]').addEventListener('click', () => chosen(true));

    document.querySelectorAll('form[data-cart-form]').forEach(form => {
        const id = form.elements.namedItem('id').value;
        const product = Number(form.dataset.product);
        const note = form.querySelector('.cart-item-note__field');
        const status = form.querySelector('.cart-item-note__status');
        const retry = form.querySelector('.cart-item-note__retry');
        const quantity = form.querySelector('.s-quantity-input-input');
        const plus = form.querySelector('.s-quantity-input-increase-button');
        const minus = form.querySelector('.s-quantity-input-decrease-button');
        const max = Number(quantity?.dataset.max);
        const remove = form.querySelector('.cart-item__delete');
        let lastQuantity = quantity?.value;
        let lastNote = note?.value;
        let timer, deleting = false, pending = Promise.resolve();

        function message(state) {
            if (!status) return;
            status.dataset.state = state;
            status.textContent = state === 'idle' ? '' : tr('note_' + (state === 'invalid' ? 'needs_options' : state));
            retry.hidden = !['invalid', 'error'].includes(state);
        }
        function controls() {
            if (note) note.disabled = deleting;
            if (quantity) {
                plus.disabled = deleting || (!!max && Number(quantity.value) >= max);
                minus.disabled = deleting || (!loggedIn && Number(quantity.value) <= 1);
                quantity.disabled = deleting;
            }
            remove.disabled = deleting;
            remove.setAttribute('aria-busy', String(deleting));
            remove.querySelector('svg').classList.toggle('hidden', deleting);
            remove.querySelector('span').hidden = !deleting;
        }
        function save() {
            clearTimeout(timer);
            pending = pending.then(async () => {
                const qty = quantity?.value || lastQuantity;
                const value = note?.value;
                if (deleting || !form.isConnected || (qty === lastQuantity && value === lastNote)) return;
                const savingNote = value !== lastNote;
                if (!form.checkValidity()) {
                    if (savingNote) message('invalid');
                    if (qty !== lastQuantity) {
                        quantity.value = lastQuantity;
                        controls();
                        form.reportValidity();
                    }
                    return;
                }
                if (savingNote) message('saving');
                const payload = new FormData(form);
                if (quantity) payload.set('quantity', qty);
                try {
                    await salla.cart.updateItem(payload);
                    lastQuantity = qty;
                    lastNote = value;
                    if (savingNote) message(note.value === value ? 'saved' : 'idle');
                } catch {
                    if (quantity && quantity.value === qty) quantity.value = lastQuantity;
                    if (savingNote) message('error');
                }
                controls();
            });
            return pending;
        }
        async function discard(move) {
            if (deleting) return;
            dialog.close();
            deleting = true;
            controls();
            clearTimeout(timer);
            await pending;
            if (move && !salla.storage.get('salla::wishlist', []).map(Number).includes(product)) {
                try { await salla.wishlist.add(product); }
                catch {
                    deleting = false;
                    controls();
                    salla.notify.error(tr('move_to_wishlist_failed'));
                    return;
                }
            }
            try {
                await salla.cart.deleteItem(id);
                salla.event.off('cart::submitting', save);
                form.remove();
                document.querySelector('[data-cart-rows]').textContent = document.querySelectorAll('[data-cart-form]').length;
                if (move) salla.notify.success(tr('moved_to_wishlist'));
            } catch {
                deleting = false;
                controls();
            }
        }
        function requestRemoval() {
            if (!loggedIn) return discard(false);
            chosen = discard;
            dialog.showModal();
        }
        function commit(value) {
            if (deleting) return;
            quantity.value = Math.max(1, max ? Math.min(value,max) : value);
            controls();
            clearTimeout(timer);
            timer = setTimeout(save, 350);
        }
        plus?.addEventListener('click', () => commit(Number(quantity.value) + 1));
        minus?.addEventListener('click', () => {
            if (Number(quantity.value) > 1) commit(Number(quantity.value) - 1);
            else if (loggedIn) requestRemoval();
        });
        quantity?.addEventListener('input', () => {
            const digits = quantity.value.replace(/\D/g,'');
            if (Number(digits) >= 1) commit(Number(digits));
            else { clearTimeout(timer); quantity.value = digits; }
        });
        quantity?.addEventListener('blur', () => {
            if (Number(quantity.value) > 0) return;
            const cancel = !!quantity.value;
            quantity.value = lastQuantity;
            controls();
            if (cancel && loggedIn) requestRemoval();
        });
        note?.addEventListener('input', () => {
            if (status.dataset.state === 'saved') message('idle');
            clearTimeout(timer);
            timer = setTimeout(save, 1000);
        });
        note?.addEventListener('blur', save);
        retry?.addEventListener('click', () => form.reportValidity() && save());
        remove.addEventListener('click', requestRemoval);
        salla.event.on('cart::submitting', save);
        form.addEventListener('submit', event => {event.preventDefault(); save();});
        form.addEventListener('change', event => {
            if (!deleting && event.target !== note && event.target !== quantity) salla.form.onChange('cart.updateItem',event);
        });
        controls();
    });
}

class Cart extends BasePage {
    onReady() {
        // keep update the dom base in the events
        salla.event.cart.onUpdated(data => this.updateCartPageInfo(data));

        app.watchElements({
            freeShipping: '#free-shipping',
            freeShippingBar: '#free-shipping-bar',
            freeShippingMsg: '#free-shipping-msg',
            freeShipApplied: '#free-shipping-applied',
            cartGifting: '#cart-gifting',
            sallaGifting:'#salla-gifting'
        });

        initOptionsPanels();
        initCartRows();
        this.initSubmitCart();
        validateProductOptions();
    }

    initSubmitCart() {
        let submitBtn = document.querySelector('#cart-submit');
        
        if (!submitBtn) {
            return;
        }
        
        app.onClick(submitBtn, event => {
            let cartForms = document.querySelectorAll('form[id^="item-"]');
            let isValid = true;
            cartForms.forEach(form => {
                isValid = isValid && form.reportValidity();
                if (!isValid) {
                    event.preventDefault();
                    salla.notify.error(salla.lang.get('common.messages.required_fields'));
                    return;
                }
            });
    
            if (isValid) {
                /** @type HTMLSallaButtonElement */
                let btn = event.currentTarget;

                // Keep loading state (also disables the button) until the page redirects.
                const keepLoading = new MutationObserver(() => {
                    if (!btn.hasAttribute('loading')) {
                        btn.setAttribute('loading', '');
                    }
                });
                // Release it if we won't redirect (guest gets a login modal, or submit fails),
                // so the spinner never gets stuck.
                const stopLoading = () => {
                    keepLoading.disconnect();
                    btn.stop();
                };
                salla.event.once('login::open', stopLoading);
                salla.event.once('cart::submit.failed', stopLoading);

                btn.load();
                keepLoading.observe(btn, { attributes: true, attributeFilter: ['loading'] });
                salla.cart.submit();
            }
        });
    }

    updateCartOptions(options) {
      if (!Array.isArray(options)) return;

      const ids = new Set(options.map(item => String(item.id)));

      document.querySelectorAll('.cart-options form')?.forEach((form) => {
        if (!ids.has(form.elements.namedItem('id').value)) {
          form.remove();
        }
      })
    }
    
    /**
     * @param {import("@salla.sa/twilight/types/api/cart").CartSummary} cartData
     */
    updateCartPageInfo(cartData) {
        //if item deleted & there is no more items, just reload the page
        if (!cartData.count) {
            // clear cart options from the dom before page reload
            document.querySelector('.cart-options')?.remove();
            return window.location.reload();
        }
        // toggle physical gifting depned on giftable flag
        app.toggleElementClassIf(app.cartGifting, 'active', 'hidden', () => cartData?.gift?.enabled);
        // Use toggleAttribute to handle the `physical-products` attribute
        app.sallaGifting?.toggleAttribute('physical-products', cartData?.gift?.type === 'physical');
        app.sallaGifting?.toggleAttribute('digital-products', cartData?.gift?.type === 'digital');

        const quickBuy = document.querySelector('.cart-quick-buy salla-quick-buy');
        if (quickBuy && cartData.total != null) quickBuy.amount = cartData.total.amount ?? cartData.total;
        // update the dom for cart options
        this.updateCartOptions(cartData?.options);
        // update each item data
        cartData.items?.forEach(item => this.updateItemInfo(item));

        // Summary totals (subtotal, discount, shipping, tax, options) are owned by
        // <salla-cart-summary-card> now; the theme only manages the free-shipping bar.
        app.toggleElementClassIf(app.freeShipping, 'has_free', 'hidden', () => !!cartData.free_shipping_bar);

        if (!cartData.free_shipping_bar) {
            return;
        }

        let isFree = cartData.free_shipping_bar.has_free_shipping;
        app.toggleElementClassIf(app.freeShippingBar, 'active', 'hidden', () => !isFree)
            .toggleElementClassIf(app.freeShipApplied, 'active', 'hidden', () => isFree);

        app.freeShippingMsg.innerHTML = isFree
            ? salla.lang.get('pages.cart.has_free_shipping')
            : salla.lang.get('pages.cart.free_shipping_alert', { amount: salla.money(cartData.free_shipping_bar.remaining) });
        app.freeShippingBar.children[0].style.width = cartData.free_shipping_bar.percent + '%';

    }

    /**
     * @param {import("@salla.sa/twilight/types/api/cart").CartItem} item
     */
    updateItemInfo(item) {
        // lets get the elements for this item
        let cartItem = document.querySelector('#item-' + item.id);
        if (!cartItem || !cartItem.matches('[data-cart-form]')) {
            salla.log(`Can't get the cart item dom for ${item.id}!`);
            return;
        }
        let totalElement = cartItem.querySelector('.item-total'),
            priceElement = cartItem.querySelector('.item-price'),
            regularPriceElement = cartItem.querySelector('.item-regular-price'),
            itemOriginalPrice = cartItem.querySelector('.item-original-price'),
            weightRow = cartItem.querySelector('.item-weight-row'),
            weightElement = cartItem.querySelector('.item-weight'),
            offerElement = cartItem.querySelector('.offer-name'),
            oldOffers = cartItem.querySelector('.old-offers'),
            freeRibbon = cartItem.querySelector('.free-ribbon'),
            offerIconElement = cartItem.querySelector('.offer-icon'),
            hasSpecialPrice = item.offer || item.special_price > 0,
            hasSalePrice = item.is_on_sale,
            newOffersActive = item.detailed_offers?.length > 0 ;
        let item_total = item.detailed_offers?.length > 0 ? item.total_special_price : item.total;
        let total = item.is_available === false ? window.kafaat.t('pages.products.out_of_stock') : salla.money(item_total);
        if (total !== totalElement.innerHTML) {
            totalElement.innerHTML = total;
        }

        app.toggleElementClassIf([offerElement, oldOffers], 'offer-applied', 'hidden', () => hasSpecialPrice && !newOffersActive)
            .toggleElementClassIf([regularPriceElement, offerIconElement], 'offer-applied', 'hidden', () => hasSpecialPrice)
            .toggleElementClassIf([itemOriginalPrice], 'offer-applied', 'hidden', () => hasSalePrice)
            .toggleElementClassIf(priceElement, 'text-red-800', 'text-sm text-gray-500', () => item.has_discount || hasSpecialPrice)
            // Keep this condition in sync with cart.twig — the ribbon marks an item made
            // free by an offer, not any item that happens to cost 0 (e.g. request-a-quote
            // products). Dropping `has_discount` here regressed #789 once already.
            .toggleElementClassIf(freeRibbon, 'active', 'hidden', () => item.price == 0 && item.has_discount);

        priceElement.innerHTML = salla.money(item.price);

        if (weightElement) {
            weightElement.textContent = item.weight_label || '';
        }
        app.toggleElementClassIf(weightRow, 'has-weight', 'hidden', () => !!item.weight_label);

        // Update original price when item is on sale
        if (hasSalePrice) {
            itemOriginalPrice.innerHTML = salla.money(item.original_price);
        }

        if (!hasSpecialPrice){return;}
        if (!newOffersActive) {offerElement.textContent = item.offer?.names || '';}
        regularPriceElement.innerHTML = salla.money(item.product_price);
    }
}

Cart.initiateWhenReady(['cart']);
