import { themeText, locale } from './i18n';

const titleKeys: Record<string,string> = {
  about: 'uoctc.about.title', training: 'uoctc.training.title',
  certifications: 'uoctc.certifications.page.title', professional: 'uoctc.professional.title',
  business: 'uoctc.business.title', resources: 'uoctc.resources.page.title',
  learning: 'uoctc.learning.title', preview: 'uoctc.network.preview.title'
};

/**
 * Only for pages without a Salla information-page URL. Carry the original
 * React path, query and optional section in the home document fragment.
 * Keep Twig in charge of markup and never inject data from the URL as HTML.
 */
export function mountSections(views: Record<string, () => void>, reveal: () => void) {
  const home = document.querySelector<HTMLElement>('[data-kafaat-home]');
  if (!home) return;
  const pages = new Map<string, HTMLElement>();
  for (const template of document.querySelectorAll<HTMLTemplateElement>('template[data-kafaat-template]')) {
    const page = template.content.querySelector<HTMLElement>('[data-kafaat-page]');
    const key = template.dataset.kafaatTemplate;
    if (page && key && key !== 'preview') pages.set('/' + key, page);
  }
  const title = document.title;
  const noindex = document.createElement('meta');
  noindex.name = 'robots';
  noindex.content = 'noindex, nofollow';
  const mounted = new WeakSet<HTMLElement>();
  let current: HTMLElement | undefined;
  function render(first = false) {
    const parts = /^#(\/[^?#]+)(?:\?[^#]*)?(?:#([^#]+))?$/.exec(location.hash);
    const section = parts ? pages.get(parts[1]) : undefined;
    const anchor = section ? parts?.[2] : location.hash.slice(1);
    if (!section && !current) return;
    const changed = current !== section;
    if (changed) {
      current?.remove();
      noindex.remove();
      current = section;
      home!.hidden = !!section;
      if (section) {
        home!.after(section);
        const key = section.dataset.kafaatPage!;
        if (key === 'preview') document.head.append(noindex);
        document.title = themeText(locale, titleKeys[key]) + ' - ' + themeText(locale, 'uoctc.brand.name');
        if (!mounted.has(section)) {
          mounted.add(section);
          // Keep a native in-page anchor in its source view, including when shared.
          for (const a of section.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')) {
            const raw = a.getAttribute('href')!;
            if (!raw.startsWith('#/')) a.setAttribute('href', '#' + parts![1] + raw);
          }
          if (Object.prototype.hasOwnProperty.call(views, key)) views[key]();
        }
      } else {
        document.title = title;
      }
      reveal();
    }
    const target = anchor && document.getElementById(anchor);
    if (target && (section ?? home!).contains(target)) {
      target.scrollIntoView({block: 'start', behavior: 'instant'});
    } else if (changed) {
      window.scrollTo({top: 0, behavior: 'instant'});
      if (!first) {
        const heading = (section ?? home!).querySelector('h1');
        if (heading) {
          heading.tabIndex = -1;
          heading.focus({preventScroll: true});
          heading.addEventListener('blur', () => heading.removeAttribute('tabindex'), {once: true});
        }
      }
    }
  }
  window.addEventListener('hashchange', () => render());
  render(true);
}
