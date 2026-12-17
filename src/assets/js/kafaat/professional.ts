import { safeUrl } from './shared';
import { t } from './i18n';
import { productSummary, searchKey } from './productText';
import { SERVICES_CATEGORY, categorySources, loadCategories, loadPrograms, topCategoryId, type Product } from './storeCatalog';

/** Services keep the source theme's symbols, selected by the service name in the store. */
function serviceSymbol(name: string): string {
  const key = searchKey(name);
  if (key.includes('سيره') || /\bcv\b/.test(key)) return 'cv';
  if (key.includes('linkedin') || key.includes('الملف المهني')) return 'profile';
  if (key.includes('استشار')) return 'consultation';
  return 'default';
}

function serviceCard(template: HTMLTemplateElement, product: Product) {
  const entry = template.content.cloneNode(true) as DocumentFragment;
  const link = entry.querySelector<HTMLAnchorElement>('.service-trigger')!;
  const href = safeUrl(product.url);
  if (href) link.href = href;
  entry.querySelector('.service-card-heading')!.textContent = product.name;
  const summary = productSummary(product);
  const description = entry.querySelector('.service-card-summary')!;
  if (summary) description.textContent = summary;
  else description.remove();
  const symbol = serviceSymbol(product.name);
  entry.querySelectorAll<HTMLElement>('[data-symbol]').forEach(icon => {
    if (icon.dataset.symbol !== symbol) icon.remove();
  });
  return entry;
}

export async function init() {
  const section = document.querySelector('[data-site-page="professional"] .service-section');
  if (!section) return;
  const status = section.querySelector<HTMLElement>('.catalog-empty')!;
  const template = section.querySelector<HTMLTemplateElement>('[data-service-card]')!;
  try {
    const id = topCategoryId(await loadCategories(), SERVICES_CATEGORY);
    const services = await loadPrograms(categorySources(id));
    if (services.length) {
      const grid = document.createElement('div');
      grid.className = 'services-grid services-reworked career-services uo-store-services';
      grid.append(...services.map(p => serviceCard(template, p)));
      status.replaceWith(grid);
    } else {
      status.textContent = t('uoctc.professional.none');
    }
  } catch {
    status.textContent = t('uoctc.professional.failed');
  } finally {
    status.removeAttribute('aria-busy');
  }
}
