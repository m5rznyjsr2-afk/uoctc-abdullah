import 'lite-youtube-embed';
import BasePage from './base-page';
import Fslightbox from 'fslightbox';
window.fslightbox = Fslightbox;
import { zoom } from './partials/image-zoom';

import initOptionsPanels from './partials/product-options-panel';

// Replace a training category only when a real training page is configured.
function programTrail() {
    const trail = document.querySelector('.container--product-details salla-breadcrumb');
    const {routes, t, isTrainingCategoryName} = window.kafaat;
    if (!trail || !routes.training) return;
    const update = () => {
        const items = trail.querySelectorAll('.s-breadcrumb-item');
        const link = items[1]?.querySelector('a');
        if (items.length !== 3 || !link || !isTrainingCategoryName(link.textContent.trim())) return false;
        link.textContent = t('uoctc.nav.training');
        link.href = routes.training;
        return true;
    };
    if (update() || trail.classList.contains('hydrated')) return;
    const observer = new MutationObserver(() => {
        if (update() || trail.classList.contains('hydrated')) observer.disconnect();
    });
    observer.observe(trail, {childList:true, subtree:true});
}

function initProductDetails() {
    const gallery = document.querySelector('.product-gallery');
    if (!gallery) return;
    gallery.querySelector('[data-back]').addEventListener('click', () => {
        if (history.length > 1) history.back();
        else if (window.kafaat.routes.home) location.assign(window.kafaat.routes.home);
    });
    const specs = document.querySelector('salla-metadata[data-testid="store-product-metadata"]');
    if (specs) {
        const desktop = matchMedia('(min-width: 768px)');
        const place = () => {
            document.querySelector(desktop.matches ? '[data-desktop-specs]' : '[data-mobile-specs]').append(specs);
        };
        place();
        desktop.addEventListener('change', place);
    }
    document.querySelector('#btn-show-more')?.addEventListener('click', event => {
        const button = event.currentTarget;
        button.classList.add('is-expanded');
        button.setAttribute('aria-expanded','true');
        button.inert = true;
        const article = document.getElementById('more-content');
        article.style.maxHeight = 'none';
        article.focus({preventScroll:true});
    });

    // Transform only the merchant's embedded YouTube players, before mounting them.
    const description = document.querySelector('.product__description template');
    if (!description) return;
    description.content.querySelectorAll('iframe').forEach((frame, index) => {
        if (!frame.hasAttribute('loading')) frame.loading = 'lazy';
        const video = frame.src.match(/^https?:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})(?:[?#]|$)/i);
        if (!video) return;
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'video-facade';
        button.dataset.videoIndex = index;
        button.setAttribute('aria-label', window.kafaat.t('pages.products.play_video'));
        const image = new Image(480,360);
        image.alt = '';
        image.loading = 'lazy';
        image.decoding = 'async';
        image.src = 'https://i.ytimg.com/vi/' + video[1] + '/hqdefault.jpg';
        button.append(image);
        frame.replaceWith(button);
        button.addEventListener('click', () => {
            const url = new URL(frame.src);
            url.searchParams.set('autoplay','1');
            frame.src = url.href;
            if (!frame.hasAttribute('allow')) frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
            button.replaceWith(frame);
        });
    });
    description.replaceWith(description.content);
}

initProductDetails();

class Product extends BasePage {
    onReady() {
        app.watchElements({
            totalPrice: '.total-price',
            productWeight: '.product-weight',
            beforePrice: '.before-price',
            startingPriceTitle: '.starting-price-title',
            productSku: '.product-sku',
            productBarcode: '.product-barcode',
        });

        initOptionsPanels();
        programTrail();
        this.initProductOptionValidations();
        this.initNativeGallery();

        if(![false, 0, 'false', '0', ''].includes(window.imageZoom)){
            // call the function when the page is ready
            this.initImagesZooming();
            // listen to screen resizing
            window.addEventListener('resize', () => this.initImagesZooming());
        }
    }

    initProductOptionValidations() {
      document.querySelector('.product-form')?.addEventListener('change', function(){
        // reportValidity() natively focuses/scrolls to the first empty required option mid-edit; read validity instead
        const isComplete = Array.from(this.elements).every(el => !el.willValidate || el.validity.valid);
        isComplete && salla.product.getPrice(new FormData(this));
      });
    }

    initNativeGallery() {
        const slider = document.querySelector('salla-slider.details-slider');
        const images = JSON.parse(slider?.dataset.images || '[]');
        if (!images.length) return;
        // capture phase: fslightbox binds via anchor.onclick, stopPropagation keeps it from firing
        slider.addEventListener('click', (event) => {
            const link = event.target.closest('a[data-fslightbox]');
            // swiper sets allowClick=false for the click that ends a swipe-drag
            if (!link || slider.querySelector('.swiper')?.swiper?.allowClick === false) return;
            if (!salla.mobile?.openGallery?.(images, images[+link.dataset.slidIndex])) return;
            event.preventDefault();
            event.stopPropagation();
        }, { capture: true });
    }

    initImagesZooming() {
      // skip if the screen is not desktop or if glass magnifier
      // is already crated for the image before
      const imageZoom = document.querySelector('.image-slider .magnify-wrapper.swiper-slide-active .img-magnifier-glass');
      if (window.innerWidth  < 1024 || imageZoom) return;
      setTimeout(() => {
          // set delay after the resizing is done, start creating the glass
          // to create the glass in the proper position
          const image = document.querySelector('.image-slider .swiper-slide-active img');
          zoom(image?.id, 2);
      }, 250);
  

      document.querySelector('salla-slider.details-slider').addEventListener('slideChange', (e) => {
          // set delay till the active class is ready
          setTimeout(() => {
              const imageZoom = document.querySelector('.image-slider .swiper-slide-active .img-magnifier-glass');
    
              // if the zoom glass is already created skip
              if (window.innerWidth  < 1024 || imageZoom) return;
              const image = document.querySelector('.image-slider .magnify-wrapper.swiper-slide-active img');
              zoom(image?.id, 2);
          }, 250)
      })
    }

    /**
     * Identifier rows (SKU / barcode) follow the selected variant. An empty value hides the whole
     * row instead of leaving a labelled empty one, and a value shows it again - the parent product
     * may have none while a variant does. `undefined` means the endpoint didn't send the field at
     * all, so the row keeps whatever it is already showing.
     *
     * textContent, not innerHTML: identifiers are merchant-supplied and render as plain text
     * exactly as recorded, so there is nothing to parse as markup.
     */
    updateIdentifier(elements, wrapperSelector, value) {
        if (value === undefined) return;

        elements?.forEach((el) => {el.textContent = value || ''});
        document.querySelectorAll(wrapperSelector).forEach((el) => el.classList.toggle('hidden', !value));
    }

    registerEvents() {
      salla.event.on('product::price.updated.failed',()=>{
        app.element('.price-wrapper').classList.add('hidden');
        const outOfStock = app.element('.out-of-stock');
        outOfStock.classList.remove('hidden');
        outOfStock.classList.remove('scale-pulse');
        void outOfStock.offsetWidth; // trigger reflow
        outOfStock.classList.add('scale-pulse');
      })
      salla.product.event.onPriceUpdated((res) => {

        app.element('.out-of-stock').classList.add('hidden')
        document.querySelector('.sticky-product-bar').classList.remove('sticky-product-bar--sold-out')
        app.element('.price-wrapper').classList.remove('hidden')

        let data = res.data,
            is_on_sale = data.has_sale_price && data.regular_price > data.price;

        app.startingPriceTitle?.classList.add('hidden');

        app.productWeight.forEach((el) => {el.innerHTML = data.weight || ''});
        app.totalPrice.forEach((el) => {el.innerHTML = salla.money(data.price)});
        app.beforePrice.forEach((el) => {el.innerHTML = salla.money(data.regular_price)});
        this.updateIdentifier(app.productSku, '.product-sku-wrapper', data.sku);
        this.updateIdentifier(app.productBarcode, '.product-barcode-wrapper', data.barcode);

        app.toggleClassIf('.price_is_on_sale','showed','hidden', ()=> is_on_sale)
        app.toggleClassIf('.starting-or-normal-price','hidden','showed', ()=> is_on_sale)

        document.querySelectorAll('.total-price').forEach(el => {
          el.parentElement.classList.remove('price-bump');
          void el.offsetWidth;
          el.parentElement.classList.add('price-bump');
        });
      });

    }
}

Product.initiateWhenReady(['product.single']);
