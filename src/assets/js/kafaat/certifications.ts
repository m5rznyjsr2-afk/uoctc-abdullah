import { safeUrl } from './shared';
import { t, useTaxonomyNames } from './i18n';
import { productSummary, searchKey } from './productText';
import {
  CERTIFICATES_CATEGORY, NO_HIDDEN, categorySources, loadCategories, loadPrograms,
  mapStoreCatalog, topCategoryId, type Product, type StoreCatalogMap
} from './storeCatalog';

const PAGE_SIZE = 12;

export function isSoldOut(p: Pick<Product, 'is_out_of_stock' | 'status'>): boolean {
  return Boolean(p.is_out_of_stock) || p.status === 'out' || p.status === 'out-and-notify';
}

function credential(product: Product) {
  const summary = productSummary(product);
  const issuer = product.brand?.name?.trim() ?? '';
  const key = searchKey([product.name, summary, issuer].join(' '));
  return { product, summary, issuer, key };
}

type Credential = ReturnType<typeof credential>;

function credentialCard(template: HTMLTemplateElement, { product, summary, issuer }: Credential) {
  const entry = template.content.cloneNode(true) as DocumentFragment;
  const link = entry.querySelector<HTMLAnchorElement>('.uo-credential-link')!;
  const href = safeUrl(product.url);
  if (href) link.href = href;
  if (isSoldOut(product)) entry.querySelector('.credential')!.classList.add('uo-store-credential--sold-out');
  else entry.querySelector('.uo-cred-sold-out')!.remove();
  entry.querySelector('.cred-name')!.textContent = product.name;
  const description = entry.querySelector('.uo-cred-summary')!;
  if (summary) description.textContent = summary;
  else description.remove();
  const brand = entry.querySelector('.cred-issuer')!;
  if (issuer) brand.textContent = issuer;
  else brand.remove();
  return entry;
}

const copy = (key: string) => t('uoctc.certifications.explorer.' + key);

export async function init() {
  const section = document.querySelector<HTMLElement>('[data-site-page="certifications"] #explore');
  if (!section) return;
  const head = section.querySelector('.catalog-head > div')!;
  const controls = section.querySelector('.catalog-filters')!;
  const search = controls.querySelector<HTMLInputElement>('input')!;
  const grid = section.querySelector<HTMLElement>('.credential-grid')!;
  const meta = section.querySelector('.catalog-meta span')!;
  const more = section.querySelector<HTMLButtonElement>('.catalog-more button')!;
  const card = section.querySelector<HTMLTemplateElement>('[data-credential-card]')!;
  const names = useTaxonomyNames();
  let items: Credential[] = [];
  let map: StoreCatalogMap | null = null;
  let catalogStatus: 'loading' | 'failed' | 'unavailable' | 'ready' = 'loading';
  let fieldStatus: 'loading' | 'failed' | 'ready' = 'ready';
  let field: HTMLSelectElement | undefined;
  let issuer: HTMLSelectElement | undefined;
  let fieldIds: Set<string> | null = null;
  let limit = PAGE_SIZE;
  let request = 0;

  function render() {
    const status = fieldStatus === 'ready' ? catalogStatus : fieldStatus;
    const fieldName = field?.value ? names[Number(field.value)]?.name : '';
    const query = searchKey(search.value.trim());
    const shown = items.filter(row =>
      (!fieldIds || fieldIds.has(String(row.product.id))) &&
      (!issuer?.value || row.issuer === issuer.value) &&
      (!query || row.key.includes(query))
    );
    meta.textContent = status !== 'loading' && status !== 'unavailable' && !shown.length
      ? copy('results')
      : copy('listTitle') + (fieldName ? ' — ' + fieldName : '');
    grid.setAttribute('aria-busy', String(status === 'loading'));
    more.hidden = status !== 'ready' || shown.length <= limit;
    if (status === 'ready' && shown.length) {
      grid.replaceChildren(...shown.slice(0, limit).map(item => credentialCard(card, item)));
    } else {
      const empty = document.createElement('p');
      empty.className = 'catalog-empty';
      empty.textContent = copy(status === 'ready' ? 'empty' : status);
      grid.replaceChildren(empty);
    }
  }

  function change() {
    limit = PAGE_SIZE;
    render();
  }

  // Only ask for the selected field. A later choice or reset supersedes pending results.
  async function selectField() {
    const current = ++request;
    const value = field?.value;
    fieldIds = value ? new Set() : null;
    if (!value || !map) {
      fieldStatus = 'ready';
      change();
      return;
    }
    fieldStatus = 'loading';
    change();
    try {
      const products = await loadPrograms({ ids: map.fields[Number(value)] ?? [], hidden: NO_HIDDEN });
      if (current !== request) return;
      fieldIds = new Set(products.map(p => String(p.id)));
      fieldStatus = 'ready';
    } catch {
      if (current !== request) return;
      fieldStatus = 'failed';
    }
    render();
  }

  // A field without certificate programs still belongs in the list. Brands come from
  // the certificate programs themselves, independent of the selected field.
  function addSelect(selector: string, options: [string, string][]) {
    if (!options.length) return;
    const template = section!.querySelector<HTMLTemplateElement>(selector)!;
    const content = template.content.cloneNode(true) as DocumentFragment;
    const select = content.querySelector('select')!;
    for (const [value, name] of options) select.add(new Option(name, value));
    controls.append(content);
    return select;
  }

  search.addEventListener('input', change);
  section.querySelector('.catalog-reset')!.addEventListener('click', () => {
    search.value = '';
    if (issuer) issuer.value = '';
    if (field?.value) {
      field.value = '';
      void selectField();
    } else change();
  });
  more.addEventListener('click', () => {
    limit += PAGE_SIZE;
    render();
  });

  try {
    const categories = await loadCategories();
    map = mapStoreCatalog(categories);
    const id = topCategoryId(categories, CERTIFICATES_CATEGORY);
    const products = await loadPrograms(categorySources(id, map?.hidden));
    items = products.map(credential);
    catalogStatus = id === undefined ? 'unavailable' : 'ready';
  } catch {
    catalogStatus = 'failed';
  }
  if (map || items.length) {
    const fieldOptions: [string, string][] = [];
    names.forEach((f, index) => {
      if (map?.fields[index]?.length) fieldOptions.push([String(index), f.name]);
    });
    const brands = [...new Set(items.map(x => x.issuer).filter(Boolean))].sort((a, b) => a.localeCompare(b));
    field = addSelect('[data-credential-field]', fieldOptions);
    issuer = addSelect('[data-credential-issuer]', brands.map(name => [name, name]));
    field?.addEventListener('change', selectField);
    issuer?.addEventListener('change', change);
    if (field || issuer) {
      const lead = document.createElement('p');
      lead.textContent = copy(field && issuer ? 'byBoth' : field ? 'byField' : 'byIssuer');
      head.append(lead);
      controls.classList.replace('uo-catalog-filters--1', field && issuer ? 'uo-catalog-filters--3' : 'uo-catalog-filters--2');
    }
  }
  render();
}
