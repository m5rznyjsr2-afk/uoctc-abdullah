import { nav, navKey, taxonomy } from './data/site';
import { fill, forwardArrow, locale, t, useTaxonomyNames, type UoLocale } from './i18n';
import { ready, routes, safeUrl, settings } from './shared';
import { emailAddress, phoneLink, telegramHref, whatsappHref } from './storeContacts';
import { settingImageUrl, settingRows, settingText, settingUrl } from './themeSettings';

type SearchItem = [label: string, href: string, alsoSearched?: string];

function destination(base: string, search: Record<string, string> = {}, hash = ''): string {
  const address = safeUrl(base);
  if (!address) return '';
  const url = new URL(address, location.href);
  if (url.hash.startsWith('#/')) {
    const encoded = new URLSearchParams(search).toString();
    url.hash += (encoded ? '?' + encoded : '') + (hash ? '#' + hash : '');
    return url.href;
  }
  for (const [name, value] of Object.entries(search)) url.searchParams.set(name, value);
  if (hash) url.hash = hash;
  return url.href;
}

/** A translated name is searchable in either the displayed language or the store taxonomy.
 *  Deep links always carry the exact Arabic key the specialty finder uses. */
function buildSearchIndex(): SearchItem[] {
  const shown = useTaxonomyNames();
  return [
    ...nav.map((to): SearchItem => [
      t('uoctc.nav.' + navKey(to)), destination(routes[navKey(to)])
    ]),
    [t('uoctc.search.specialty'), destination(routes.training, {mode: 'specialty'}, 'navigator')],
    [t('uoctc.search.career'), destination(routes.training, {mode: 'career'}, 'navigator')],
    [t('uoctc.search.hrdf'), destination(routes.resources, {}, 'support')],
    [t('uoctc.search.issuers'), destination(routes.resources, {}, 'guide')],
    [t('uoctc.search.cv'), destination(routes.professional)],
    ...taxonomy.flatMap((field, i) =>
      field.specialties.map((specialty, j): SearchItem => [
        shown[i]?.specialties[j] ?? specialty,
        destination(routes.training, {mode: 'specialty', field: String(i), specialty}, 'navigator'),
        specialty
      ])
    )
  ];
}

function initSearch(header: HTMLElement, closeMenu: () => void) {
  const dialog = header.querySelector<HTMLDialogElement>('#searchDialog')!;
  const form = dialog.querySelector('form')!;
  const input = dialog.querySelector<HTMLInputElement>('#searchInput')!;
  const results = dialog.querySelector<HTMLElement>('#searchResults')!;
  let index: SearchItem[] | undefined;

  header.querySelectorAll('[aria-controls="searchDialog"]').forEach(button => {
    button.addEventListener('click', () => {
      dialog.showModal();
      input.focus();
    });
  });
  dialog.querySelector('#closeSearch')!.addEventListener('click', () => dialog.close());
  form.addEventListener('submit', event => {
    event.preventDefault();
    const q = input.value.trim();
    if (!q) return;
    const target = destination(form.action, { q });
    if (!target) return;
    dialog.close();
    location.assign(target);
  });
  results.addEventListener('click', event => {
    if ((event.target as Element).closest('a[href]')) {
      dialog.close();
      closeMenu();
    }
  });

  function showMatches() {
    results.replaceChildren();
    const words = input.value.trim();
    if (!words) return;
    const q = words.toLowerCase();
    index ??= buildSearchIndex();
    const matches = index
      .filter(([label, , also]) => label.toLowerCase().includes(q) || also?.includes(q))
      .slice(0, 25);
    if (!matches.length) {
      const empty = document.createElement('p');
      empty.textContent = t('uoctc.search.empty');
      results.append(empty);
    }
    for (const [label, href] of matches) {
      const item = document.createElement('a');
      if (href) item.href = href;
      item.textContent = label + ' ' + forwardArrow(locale);
      results.append(item);
    }
    const href = destination(form.action, {q: words});
    if (href) {
      const link = document.createElement('a');
      link.href = href;
      link.className = 'uo-store-search';
      link.textContent = t('uoctc.search.store').replace('{q}', () => words);
      results.append(link);
    }
  }
  input.addEventListener('input', showMatches);
}

/** Salla's localization modal uses the s-lang cookie and lang parameter.
 *  The SDK-free local preview uses the original theme's locale prefixes. */
async function initLanguages(header: HTMLElement) {
  const controls = header.querySelectorAll<HTMLElement>('.uo-lang');
  if (!controls.length) return;
  const sdk = await ready();
  if (sdk) {
    try {
      const languages = await sdk.config.languages();
      const codes = new Set(languages.map((lang: {iso_code?: string, code: string}) =>
        (lang.iso_code || lang.code).toLowerCase()));
      if (!codes.has('ar') || !codes.has('en')) return;
    } catch {
      // Do not advertise a language that the store has not confirmed.
      return;
    }
  }
  const code: UoLocale = locale === 'en' ? 'ar' : 'en';
  function alternateUrl() {
    const url = new URL(location.href);
    if (sdk) {
      const mapped = safeUrl(header.dataset.alternate);
      if (mapped && new URL(mapped, location.href).origin === location.origin) {
        const other = new URL(mapped, location.href);
        for (const [key, value] of url.searchParams) other.searchParams.set(key, value);
        other.searchParams.set('lang', code);
        other.hash = url.hash;
        return other.href;
      }
      url.searchParams.set('lang', code);
      url.pathname = url.pathname.replace(new RegExp('/' + locale + '(?=/|$)'), '/' + code);
    } else {
      const path = url.pathname.replace(/^\/(ar|en)(?=\/|$)/, '').replace(/\/+$/, '');
      url.pathname = '/' + code + path;
    }
    return url.href;
  }
  for (const control of controls) {
    const link = control.querySelector<HTMLAnchorElement>('a[hreflang]')!;
    const update = () => { link.href = alternateUrl(); };
    update();
    window.addEventListener('hashchange', update);
    window.addEventListener('popstate', update);
    link.addEventListener('click', () => {
      update();
      sdk?.cookie?.set('s-lang', code);
    });
    control.hidden = false;
  }
}

function initHeader(header: HTMLElement) {
  const toggle = header.querySelector('button.mobile-toggle')!;
  const navigation = header.querySelector('#nav')!;
  const openMenu = (open: boolean) => {
    navigation.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => openMenu(!navigation.classList.contains('open')));
  navigation.querySelectorAll<HTMLAnchorElement>('#navlinks > a[href]').forEach(link => {
    const target = new URL(link.href);
    const path = target.pathname.replace(/\/+$/, '');
    const markActive = () => {
      const active = target.hash.startsWith('#/')
        ? target.hash.slice(1) === location.hash.slice(1).split(/[?#]/)[0]
        : !!path && (location.pathname === path || location.pathname.startsWith(path + '/'));
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    };
    markActive();
    window.addEventListener('hashchange', markActive);
    link.addEventListener('click', () => openMenu(false));
  });
  const measure = () => document.documentElement.style.setProperty('--header-h', header.offsetHeight + 'px');
  measure();
  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(header);
  initSearch(header, () => openMenu(false));
  void initLanguages(header);
}

function initContacts(contacts: HTMLElement) {
  const {email, mobile, phone, whatsapp, telegram} = contacts.dataset;
  const links = document.createDocumentFragment();
  function add(href: string, label: string, external = false) {
    if (!href) return;
    const link = document.createElement('a');
    link.href = href;
    link.textContent = label;
    if (external) {
      link.target = '_blank';
      link.rel = 'noopener';
    } else {
      link.dir = 'ltr';
      link.style.textAlign = locale === 'en' ? 'left' : 'right';
      if (href.startsWith('mailto:')) link.className = 'footer-email-aligned';
    }
    links.append(link);
  }
  const mail = emailAddress(email);
  const call = phoneLink(mobile) ?? phoneLink(phone);
  if (mail) add('mailto:' + mail, mail);
  if (call) add(call.href, call.text);
  add(whatsappHref(whatsapp), t('uoctc.footer.whatsapp'), true);
  add(telegramHref(telegram), t('uoctc.footer.telegram'), true);
  contacts.prepend(links);
}

function initRelated(footer: HTMLElement) {
  const grid = footer.querySelector('.footgrid')!;
  const template = footer.querySelector<HTMLTemplateElement>('#uo-footer-related')!;
  const mark = footer.querySelector<HTMLTemplateElement>('#uo-footer-mark')!;
  const column = template.content.cloneNode(true) as DocumentFragment;
  const row = column.querySelector('.footer-logo-row')!;
  for (const fields of settingRows(settings.footer_related_links)) {
    const logo = settingImageUrl(fields.logo);
    const name = settingText(fields.name, locale);
    if (!logo || !name) continue;
    const href = settingUrl(fields.link, locale);
    const item = document.createElement(href ? 'a' : 'span');
    item.className = 'footer-mark';
    item.append(mark.content.cloneNode(true));
    const image = item.querySelector('img')!;
    image.src = logo;
    image.alt = fill(t('uoctc.footer.logoOf'), {name});
    const label = item.querySelector('.footer-mark-label')!;
    label.textContent = name;
    if (href && item instanceof HTMLAnchorElement) {
      item.href = href;
      item.target = '_blank';
      item.rel = 'noopener';
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = ' ↗';
      label.append(arrow);
    }
    row.append(item);
  }
  if (!row.children.length) return;
  grid.classList.remove('footer-no-related');
  grid.querySelector('.footer-brand')!.after(column);
}

export function init() {
  const header = document.querySelector<HTMLElement>('.uo > header.header');
  if (header) initHeader(header);
  const footer = document.querySelector<HTMLElement>('.uo > footer.footer');
  if (footer) {
    initContacts(footer.querySelector<HTMLElement>('.footer-contact-links')!);
    initRelated(footer);
  }
}
