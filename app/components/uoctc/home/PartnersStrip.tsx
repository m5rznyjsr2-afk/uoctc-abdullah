import { memo, useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useUoLocale } from '../i18n';
import { loopSet, loopStyle, type LoopEntry } from '../stripLoop';
import { settingUrl } from '../themeSettings';

export interface PartnerLogo {
  image?: string;
  name?: string;
  url?: string;
}

export interface PartnersStripData {
  title?: string;
  logos?: PartnerLogo[];
}

/** The block's default title in twilight.json. */
const DEFAULT_TITLE = 'الشركاء والاعتمادات';

function LogoSet({ set, hidden }: { set: LoopEntry<PartnerLogo>[]; hidden?: boolean }) {
  const locale = useUoLocale();
  return (
    <div className="uo-partner-set" aria-hidden={hidden || undefined}>
      {set.map(({ item: logo, copy }, i) => {
        // A repeat is for the loop only: no second name for screen readers, no second tab stop.
        const quiet = hidden || copy;
        const img = (
          <img
            src={logo.image}
            alt={quiet ? '' : (logo.name ?? '')}
            width={140}
            height={65}
            loading="lazy"
          />
        );
        const marks = {
          className: copy ? 'uo-loop-copy' : undefined,
          'aria-hidden': copy && !hidden ? true : undefined,
        };
        // Only a web address (https:, http:) is a link; anything else the merchant typed
        // (`javascript:`, a bare word) shows the logo without one.
        const href = settingUrl(logo.url, locale);
        return href ? (
          <a
            key={`${logo.image}-${i}`}
            href={href}
            target="_blank"
            rel="noopener"
            tabIndex={quiet ? -1 : undefined}
            {...marks}
          >
            {img}
          </a>
        ) : (
          <span key={`${logo.image}-${i}`} {...marks}>
            {img}
          </span>
        );
      })}
    </div>
  );
}

/**
 * The merchant's title. The untouched default is Arabic text, so an English page shows its
 * own default until the merchant writes an English title in the theme editor.
 */
function stripTitle(title: string | undefined, english: boolean): string {
  const value = title?.trim() ?? '';
  return english && value === DEFAULT_TITLE ? '' : value;
}

/**
 * «الشركاء والاعتمادات»: the prototype's moving strip of partner logos, as a home block the
 * merchant fills from the theme editor (twilight.json `home.uoctc-partners`). The logos always
 * run in a loop, however few, that pauses on hover or with its button, and stand still for
 * reduced motion.
 */
export const PartnersStrip = memo(function PartnersStrip({ data }: { data: PartnersStripData }) {
  const [paused, setPaused] = useState(false);
  const { t } = useTranslation();
  const locale = useUoLocale();
  const logos = (data.logos ?? []).filter((logo) => logo.image && logo.name);
  if (!logos.length) return null;
  const set = loopSet(logos);

  return (
    <div className="uo">
      <section className="partner-strip">
        <div className="wrap">
          <h2>{stripTitle(data.title, locale === 'en') || t('uoctc.partners.title', DEFAULT_TITLE)}</h2>
          <div className="partner-viewport">
            <div className={`partner-track${paused ? ' uo-paused' : ''}`} style={loopStyle(set)}>
              <LogoSet set={set} />
              <LogoSet set={set} hidden />
            </div>
          </div>
          <button type="button" className="btn light" onClick={() => setPaused((p) => !p)}>
            {paused
              ? t('uoctc.partners.play', 'تشغيل الحركة')
              : t('uoctc.partners.pause', 'إيقاف الحركة')}
          </button>
        </div>
      </section>
    </div>
  );
});
