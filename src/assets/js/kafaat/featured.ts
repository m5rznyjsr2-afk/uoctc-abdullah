import { ready } from './shared';
import type { Product } from './storeCatalog';

type ProductsListSource = 'categories' | 'sales' | 'latest' | 'selected' | 'top-rated' | 'tags';

const TYPE_TO_SOURCE: Record<string, ProductsListSource> = {
  category: 'categories',
  most_sales: 'sales',
  latest_products: 'latest',
  chosen_products: 'selected',
  top_rated_products: 'top-rated',
  tag: 'tags',
  random_products: 'latest',
};

/**
 * `random_products` tabs. Twig asks the database for random products
 * (`inRandomOrder`) and lists their ids, but the storefront API has no random
 * source, so such a tab loads a pool of the newest products, as many as the API
 * returns in one page, and shows a shuffled few. The list loads in the browser,
 * so the server never renders a different shuffle.
 */
const RANDOM_TYPE = 'random_products';
const RANDOM_POOL = 32;

/** A dropdown-list value as the backend may send it: scalar, `{value|key|id}`, or an array of those. */
type PickerValue = string | number | { id?: unknown; value?: unknown; key?: unknown } | null | undefined;

export interface FeaturedProductsSection {
  name?: string;
  /** Legacy (pre-custom-component) payload: tab name and pre-hydrated stubs. */
  label?: string;
  title?: string;
  products?: Array<{ id?: unknown }>;
  type?: PickerValue | PickerValue[];
  category?: PickerValue | PickerValue[];
  tag?: PickerValue | PickerValue[];
  chosen_products?: PickerValue | PickerValue[] | { source_value?: PickerValue[] } | null;
  special_product?: Product | { source_value?: PickerValue[] } | PickerValue | PickerValue[] | null;
  [key: string]: unknown;
}

interface Tab {
  source?: ProductsListSource;
  sourceValue?: number[];
  /** Show a shuffled few of the source's first page (see {@link RANDOM_TYPE}). */
  random?: boolean;
}

/** What a list loads: a tab's source, its ids, and whether to shuffle them. */
type TabSource = Required<Pick<Tab, 'source'>> & Pick<Tab, 'sourceValue' | 'random'>;

function shuffled<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const scalar = (v: unknown): string => {
  if (Array.isArray(v)) return scalar(v[0]);
  if (v && typeof v === 'object') {
    const o = v as { value?: unknown; key?: unknown; id?: unknown };
    return scalar(o.value ?? o.key ?? o.id);
  }
  return v === null || v === undefined ? '' : String(v);
};

const toIds = (v: unknown): number[] => {
  if (v && typeof v === 'object' && !Array.isArray(v) && 'source_value' in v) {
    return toIds((v as { source_value?: unknown }).source_value);
  }
  return (Array.isArray(v) ? v : v === null || v === undefined || v === '' ? [] : [v])
    .map((x) => Number(scalar(x)))
    .filter((id) => Number.isFinite(id) && id > 0);
};

/** Maps one merchant-configured tab to the `Twilight` source it should load. */
function resolveTab(
  section: FeaturedProductsSection
): Pick<Tab, 'source' | 'sourceValue' | 'random'> {
  if (Array.isArray(section.products)) {
    return { source: 'selected', sourceValue: toIds(section.products.map((p) => p?.id)) };
  }
  const type = scalar(section.type);
  const source = TYPE_TO_SOURCE[type];
  if (!source) return {};
  if (type === RANDOM_TYPE) return { source, random: true };
  if (source === 'selected') return { source, sourceValue: toIds(section.chosen_products) };
  if (source === 'categories') return { source, sourceValue: toIds(section.category) };
  if (source === 'tags') return { source, sourceValue: toIds(section.tag) };
  return { source };
}

const needsValue = (source: ProductsListSource) =>
  source === 'selected' || source === 'categories' || source === 'tags';

const isValidTab = (tab: Tab) =>
  !!tab.source && (!needsValue(tab.source) || !!tab.sourceValue?.length);

const isFullProduct = (v: unknown): v is Product =>
  !!v && typeof v === 'object' && !Array.isArray(v) && 'name' in v && 'id' in v;

function card(product: Product, layout: string) {
  const node = document.createElement('custom-salla-product-card');
  if (layout === 'special') {
    node.setAttribute('isSpecial', '');
    node.setAttribute('shadowOnHover', '');
  } else if (layout === 'horizontal') node.setAttribute('horizontal', '');
  node.setAttribute('product', JSON.stringify(product));
  return node;
}

async function loadTab({source, sourceValue, random}: TabSource, limit: number): Promise<Product[]> {
  const sdk = await ready();
  if (!sdk) return [];
  const response = await sdk.product.fetch({
    source,
    ...(sourceValue ? {source_value:sourceValue} : {}),
    per_page: random ? RANDOM_POOL : limit
  });
  const items: Product[] = response.data ?? [];
  return (random ? shuffled(items) : items).slice(0, limit);
}

async function mountSpecial(node: HTMLElement) {
  const value = JSON.parse(node.dataset.featuredSpecial!);
  const sourceValue = toIds(value);
  const item = isFullProduct(value) ? value : sourceValue.length
    ? (await loadTab({source:'selected', sourceValue}, 1))[0] : null;
  if (item) node.append(card(item, 'special'));
}

async function mountList(node: HTMLElement, defaultLayout: string) {
  if (node.dataset.loaded) return;
  const raw = JSON.parse(node.dataset.featuredItems!);
  const section = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.replace(/^items\./, ''),value]));
  const tab = resolveTab(section);
  if (!isValidTab(tab)) return;
  const column = node.closest('.featured-products__column-body');
  const hasSpecial = !!node.closest('.has-special');
  const count = column ? (hasSpecial ? 3 : 4) : (hasSpecial ? 4 : 10);
  const layout = column ? 'horizontal' : hasSpecial ? 'vertical' : defaultLayout;
  node.dataset.loaded = 'true';
  node.setAttribute('aria-busy', 'true');
  try {
    const items = await loadTab(tab as TabSource, count);
    if (!items.length) return;
    const wrapper = document.createElement('div');
    wrapper.className = 's-products-list-wrapper s-products-list-' + layout + '-cards';
    if (column && !hasSpecial) wrapper.classList.add('featured-products__column-grid');
    items.forEach((item, i) => wrapper.append(card(item, column && !hasSpecial && !i ? 'special' : layout)));
    node.append(wrapper);
  } catch {
    delete node.dataset.loaded;
  } finally {
    node.removeAttribute('aria-busy');
  }
}

export function init() {
  document.querySelectorAll<HTMLElement>('[data-kafaat-featured]').forEach(block => {
    const layout = scalar(JSON.parse(block.dataset.cardLayout!)) === 'horizontal' ? 'horizontal' : 'vertical';
    const buttons = block.querySelectorAll<HTMLButtonElement>('.tab-trigger');
    const panels = block.querySelectorAll<HTMLElement>('.tabs__item');
    const populate = (root: Element) => root.querySelectorAll<HTMLElement>('[data-featured-items]').forEach(node => {
      void mountList(node, layout);
    });
    buttons.forEach((button, i) => button.addEventListener('click', () => {
      buttons.forEach((item, j) => {
        item.setAttribute('aria-pressed', String(i === j));
        item.classList.toggle('is-active', i === j);
        panels[j].classList.toggle('is-active', i === j);
      });
      populate(panels[i]);
    }));
    block.querySelectorAll<HTMLElement>('[data-featured-special]').forEach(node => {
      void mountSpecial(node).catch(() => {});
    });
    populate(panels[0] ?? block);
  });
}
