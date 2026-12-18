import { useRouterState } from '@tanstack/react-router';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useTwilight } from '@salla.sa/twilight-theme-engine/providers';
import { useUoLocale, type UoLocale } from './i18n';
import { UoLink } from './UoLink';
import { stripLocale } from './usePagePath';

/** Each language as the switch shows it, with its own name for screen readers. */
const LANGUAGES: { code: UoLocale; label: string; name: string }[] = [
  { code: 'ar', label: 'عربي', name: 'العربية' },
  { code: 'en', label: 'EN', name: 'English' },
];

/** The switch shows only on a store that offers both Arabic and English. */
export function offersArabicAndEnglish(
  isMultilingual: boolean | undefined,
  languages: { code: string }[] | undefined
): boolean {
  const codes = new Set((languages ?? []).map((l) => l.code));
  return !!isMultilingual && codes.has('ar') && codes.has('en');
}

/** The same page in the other language: `/business` gives `/en/business`, home gives `/en`. */
export function pathIn(code: UoLocale, pathname: string): string {
  const path = stripLocale(pathname);
  return path === '/' ? `/${code}` : `/${code}${path}`;
}

/**
 * «عربي | EN» in the header (`full`: «العربية | English», for the phone menu). The current language is marked; the other is a link to the same
 * page, with its query and anchor, loaded as a new page so the header, the account and cart
 * widgets and the page direction all start in the new language.
 */
export function LangSwitch({ className, full }: { className?: string; full?: boolean }) {
  const locale = useUoLocale();
  const { t } = useTranslation();
  const { store, settings } = useTwilight();
  const location = useRouterState({ select: (s) => s.location });

  if (!offersArabicAndEnglish(store?.settings?.is_multilingual, settings?.languages)) return null;

  return (
    <div
      className={`uo-lang${className ? ` ${className}` : ''}`}
      role="group"
      aria-label={t('uoctc.lang.label', 'لغة الموقع')}
    >
      {LANGUAGES.map((lang) =>
        lang.code === locale ? (
          <span
            key={lang.code}
            className="uo-lang-option is-current"
            lang={lang.code}
            title={lang.name}
            aria-current="true"
          >
            {full ? lang.name : lang.label}
          </span>
        ) : (
          <UoLink
            key={lang.code}
            className="uo-lang-option"
            to={pathIn(lang.code, location.pathname)}
            search={location.search as Record<string, string>}
            hash={location.hash || undefined}
            lang={lang.code}
            hrefLang={lang.code}
            reloadDocument
          >
            {full ? lang.name : <span title={lang.name}>{lang.label}</span>}
          </UoLink>
        )
      )}
    </div>
  );
}
