import { useEffect, useMemo, useRef, useState } from 'react';
import { SallaUserMenu } from '@salla.sa/twilight-components-react/user-menu';
import { SallaCartSummary } from '@salla.sa/twilight-components-react/cart-summary';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { useNavigate } from '@tanstack/react-router';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
// The center's header logos, used exactly as supplied (UOCTC_Header_AR_Original.png, with the G
// on the right, and UOCTC_Header_EN_Original_Bold.png, with the G on the left).
import imgHeaderLogoAr from '../../assets/uoctc/header-logo-ar.webp';
import imgHeaderLogoEn from '../../assets/uoctc/header-logo-en.webp';
import { nav, navKey, taxonomy, type Field } from './data/site';
import { forwardArrow, useCopy, useUoLocale } from './i18n';
import { LangSwitch } from './LangSwitch';
import { UoLink, type UoLinkProps } from './UoLink';
import { usePagePath } from './usePagePath';

type Target = Pick<UoLinkProps, 'to' | 'hash' | 'search'>;
/** What the dialog shows, where it leads, and the store's Arabic name, also searched in English. */
type SearchItem = [label: string, target: Target, alsoSearched?: string];

type Translate = (key: string, fallback: string) => string;

/**
 * The site index the prototype's search dialog searched: pages, guides, specialties. A specialty
 * shows its name in the page's language and is found by its Arabic store name too; the page it
 * opens is given that Arabic name. The store's programs and services are found by the dialog's
 * last line, the store's own search.
 */
function buildSearchIndex(t: Translate, menu: Record<string, string>, shown: Field[]): SearchItem[] {
  return [
    ...nav.map((to): SearchItem => [menu[navKey(to)], { to }]),
    [
      t('uoctc.search.specialty', 'اختر تخصصك'),
      { to: '/training', hash: 'navigator', search: { mode: 'specialty' } },
    ],
    [
      t('uoctc.search.career', 'مستكشف المسارات المهنية'),
      { to: '/training', hash: 'navigator', search: { mode: 'career' } },
    ],
    [t('uoctc.search.hrdf', 'دليل دعم هدف'), { to: '/resources', hash: 'support' }],
    [t('uoctc.search.issuers', 'تعرّف على الجهات المانحة'), { to: '/resources', hash: 'guide' }],
    [t('uoctc.search.cv', 'السيرة الذاتية'), { to: '/professional' }],
    ...taxonomy.flatMap((f, i) =>
      f.specialties.map((s, j): SearchItem => [
        shown[i]?.specialties[j] ?? s,
        {
          to: '/training',
          hash: 'navigator',
          search: { mode: 'specialty', field: i, specialty: s },
        },
        s,
      ])
    ),
  ];
}

const SearchIcon = () => (
  <svg viewBox="0 0 24 24">
    <circle cx="10.5" cy="10.5" r="6.8"></circle>
    <path d="m16 16 5 5"></path>
  </svg>
);

/** Bag outline in the prototype's icon style (24px, 1.8 stroke), for Salla's cart widget. */
const BagIcon = () => (
  <svg viewBox="0 0 24 24" slot="icon" aria-hidden="true" className="uo-bag-icon">
    <path d="M5.5 8.5h13l-1 11.5H6.5Z" />
    <path d="M9 10.5V7a3 3 0 0 1 6 0v3.5" />
  </svg>
);

/**
 * Site header from the prototype: logo, six sections, search, «منصة التعلم», and Salla's
 * account and cart widgets (login/account menu, cart with its item count).
 */
export function UoHeader() {
  const path = usePagePath();
  const navigate = useNavigate();
  const locale = useUoLocale();
  const { t } = useTranslation();
  const arrow = forwardArrow(locale);
  // English has a shorter label for the narrow top row on phones.
  const learn = t('uoctc.header.learn', 'منصة التعلم ←');
  const learnShort = t('uoctc.header.learn_short', learn);
  // The store-search line, around the visitor's words.
  const storeLine = t('uoctc.search.store', 'ابحث عن «{q}» في البرامج والخدمات ←').split('{q}');
  const [menuOpen, setMenuOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const menu = useCopy<Record<string, string>>('uoctc.nav');
  const shown = useCopy<{ fields: Field[] }>('uoctc.taxonomy').fields;
  const index = useMemo(() => buildSearchIndex(t, menu, shown), [t, menu, shown]);

  // Close the mobile menu on every page change, as the prototype did on render().
  useEffect(() => setMenuOpen(false), [path]);

  // The prototype keeps --header-h in step with the header's height (used for scroll offsets).
  useEffect(() => {
    const el = headerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() =>
      document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`)
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const active = (to: string) => path === to || path.startsWith(`${to}/`);

  const q = query.trim().toLowerCase();
  const results = q
    ? index
        .filter(([label, , also]) => label.toLowerCase().includes(q) || also?.includes(q))
        .slice(0, 25)
    : [];

  const openSearch = () => {
    dialogRef.current?.showModal();
    inputRef.current?.focus();
  };
  const closeSearch = () => dialogRef.current?.close();

  return (
    <div className="uo">
      <header className="header" ref={headerRef}>
        <HookSlot name="header:start" />
        <div className="wrap headrow">
          <UoLink to="/" className="brand" aria-label={t('uoctc.header.home', 'الصفحة الرئيسية')}>
            {locale === 'en' ? (
              <>
                <img
                  alt={t('uoctc.brand.name', 'مركز اتحاد الكفاءات للتدريب')}
                  className="original-brand uo-brand-en"
                  src={imgHeaderLogoEn}
                  width={1200}
                  height={400}
                />
                {/* The English logo image has no short name: it follows the full name in text. */}
                <span className="uo-brand-short" translate="no">
                  UOCTC
                </span>
              </>
            ) : (
              <img
                alt={t('uoctc.brand.name', 'مركز اتحاد الكفاءات للتدريب')}
                className="original-brand"
                src={imgHeaderLogoAr}
                width={1310}
                height={190}
              />
            )}
          </UoLink>
          <div className="tools">
            <button
              type="button"
              aria-label={t('uoctc.header.search', 'بحث')}
              className="iconbtn desktop-search"
              onClick={openSearch}
            >
              <SearchIcon />
            </button>
            <div className="uo-salla uo-header-actions">
              <SallaUserMenu avatarOnly showHeader relativeDropdown className="header-action" />
              <SallaCartSummary className="header-action">
                <BagIcon />
              </SallaCartSummary>
            </div>
            <UoLink className="learn" to="/learning">
              {learn === learnShort ? (
                learn
              ) : (
                <>
                  <span className="uo-learn-long">{learn}</span>
                  <span className="uo-learn-short">{learnShort}</span>
                </>
              )}
            </UoLink>
            {/* Phones show the switch at the top of the menu instead: the top row has no room. */}
            <LangSwitch className="uo-lang-top" />
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="nav"
              aria-label={t('uoctc.header.menu', 'القائمة')}
              className="iconbtn mobile-toggle"
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24">
                <path d="M3 6h18M3 12h18M3 18h18"></path>
              </svg>
            </button>
          </div>
        </div>
        <nav
          aria-label={t('uoctc.header.nav', 'التنقل الرئيسي')}
          className={`nav${menuOpen ? ' open' : ''}`}
          id="nav"
        >
          <div className="wrap" id="navlinks">
            {/* Phones: the search button leaves the crowded top row (account and cart joined it)
                and opens the same dialog from the top of the menu. */}
            <button type="button" className="uo-nav-search" onClick={openSearch}>
              <SearchIcon />
              <span>{t('uoctc.search.prompt', 'ابحث عن صفحة أو تخصص أو خدمة')}</span>
            </button>
            <LangSwitch className="uo-lang-menu" full />
            {nav.map((to) => (
              <UoLink
                key={to}
                to={to}
                className={active(to) ? 'active' : ''}
                aria-current={active(to) ? 'page' : undefined}
              >
                {menu[navKey(to)]}
              </UoLink>
            ))}
          </div>
        </nav>
        <dialog
          id="searchDialog"
          ref={dialogRef}
          aria-label={t('uoctc.search.title', 'البحث في الموقع')}
        >
          <div className="dialoghead">
            <h3>{t('uoctc.search.title', 'البحث في الموقع')}</h3>
            <button
              type="button"
              aria-label={t('uoctc.search.close', 'إغلاق')}
              id="closeSearch"
              onClick={closeSearch}
            >
              ×
            </button>
          </div>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              if (!q) return;
              closeSearch();
              void navigate({ to: '/{-$locale}/search', search: { q: query.trim() } as never });
            }}
          >
            <input
              ref={inputRef}
              id="searchInput"
              placeholder={t('uoctc.search.prompt', 'ابحث عن صفحة أو تخصص أو خدمة')}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </form>
          <div className="search-results" id="searchResults">
            {q && results.length === 0 && <p>{t('uoctc.search.empty', 'لا توجد نتائج مطابقة.')}</p>}
            {results.map(([label, target]) => (
              <UoLink
                key={`${label}-${target.to}-${target.search?.specialty ?? ''}`}
                {...target}
                onClick={closeSearch}
              >
                {label}
                {` ${arrow}`}
              </UoLink>
            ))}
            {q && (
              <UoLink
                to="/search"
                search={{ q: query.trim() }}
                onClick={closeSearch}
                className="uo-store-search"
              >
                {storeLine[0]}
                {query.trim()}
                {storeLine[1]}
              </UoLink>
            )}
          </div>
        </dialog>
        <HookSlot name="header:end" />
      </header>
    </div>
  );
}
