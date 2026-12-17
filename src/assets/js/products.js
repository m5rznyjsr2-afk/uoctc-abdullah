import BasePage from './base-page';

function readPref(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}
function savePref(key, value) {
    try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

class Products extends BasePage {
    onReady() {
        const root = document.querySelector('.container--products-list');
        const products = root?.querySelector('salla-products-list');
        if (!products) return;
        const sort = root.querySelector('#product-filter');
        if (sort) {
            const updateLabel = () => {
                root.querySelector('.s-catalog-toolbar__sort-label b').textContent = sort.selectedOptions[0]?.textContent || '';
            };
            const value = new URLSearchParams(location.search).get('sort');
            if (Array.from(sort.options).some(option => option.value === value)) sort.value = value;
            updateLabel();
            sort.addEventListener('change', () => {
                const url = new URL(window.location.href);
                url.searchParams.set('sort', sort.value);
                url.searchParams.delete('page');
                history.replaceState(null, '', url);
                updateLabel();
                products.sortBy = sort.value;
                products.reload();
            });
        }

        const layout = root.dataset.layout;
        const key = 'catalog-view-' + layout;
        const buttons = root.querySelectorAll('[data-catalog-view]');
        const showView = view => {
            const list = view === 'list';
            root.dataset.view = list ? 'list' : 'grid';
            buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.catalogView === root.dataset.view)));
            products.horizontalCards = list;
            products.querySelectorAll('custom-salla-product-card').forEach(card => card.toggleAttribute('horizontal', list));
        };
        showView(readPref(key) || root.dataset.view);
        buttons.forEach(button => button.addEventListener('click', () => {
            showView(button.dataset.catalogView);
            savePref(key, root.dataset.view);
        }));
        salla.event.on('salla-products-list::products.fetched', result => {
            if (result.title && salla.config.get('page.slug') !== 'brands.single') root.querySelector('#page-main-title').textContent = result.title;
        });
        this.setupFilters(root);
        this.setupStickyToolbar(root);
    }

    setupFilters(root) {
        const menu = root.querySelector('#filters-menu');
        if (!menu) return;
        const desktop = root.querySelector('#desktop-filters');
        const toggle = root.querySelector('.s-catalog-toolbar__filters-toggle');
        const sheet = root.querySelector('#catalog-filters');
        const mobile = matchMedia('(max-width: 767px)');
        const hiddenKey = 'catalog-filters-hidden';
        const collapse = hidden => {
            desktop.classList.toggle('md:block', !hidden);
            toggle.setAttribute('aria-pressed', String(hidden));
            toggle.querySelector('span').textContent = hidden ? toggle.dataset.showLabel : toggle.dataset.hideLabel;
        };
        collapse(readPref(hiddenKey) === '1');
        toggle.addEventListener('click', () => {
            const hide = toggle.getAttribute('aria-pressed') === 'false';
            collapse(hide);
            savePref(hiddenKey, hide ? '1' : '0');
        });
        // Reuse the same Salla control so a resize preserves every selected filter.
        const place = () => {
            if (!mobile.matches && sheet.open) sheet.close();
            (mobile.matches ? sheet : desktop).append(menu);
        };
        place();
        mobile.addEventListener('change', place);
        root.querySelector('.s-catalog-toolbar__filters-trigger').addEventListener('click', () => sheet.showModal());
        sheet.querySelector('button').addEventListener('click', () => sheet.close());
        sheet.addEventListener('click', event => {
            if (event.target === sheet && event.clientY < sheet.getBoundingClientRect().top) sheet.close();
        });
        salla.event.on('salla-filters::changed', () => { if (sheet.open) sheet.close(); });
    }

    setupStickyToolbar(root) {
        const toolbar = root.querySelector('.s-catalog-toolbar-sticky');
        const sentinel = document.createElement('div');
        sentinel.setAttribute('aria-hidden', 'true');
        toolbar.before(sentinel);
        let last = scrollY;
        window.addEventListener('scroll', () => {
            const line = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 48;
            const pinned = sentinel.getBoundingClientRect().top < line;
            toolbar.classList.toggle('is-stuck', pinned);
            toolbar.classList.toggle('is-hidden', pinned && scrollY > last);
            last = scrollY;
        }, {passive: true});
    }
}

Products.initiateWhenReady([
    'brands.single', 'product.index', 'product.index.latest', 'product.index.offers', 'product.index.search', 'product.index.tag',
]);
