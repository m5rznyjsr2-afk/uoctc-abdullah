import imgLogoAbout from '../../../assets/uoctc/logo-about.webp';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { useCopy } from '../i18n';
import { Reveal } from '../Reveal';
import { settingImage, useThemeValues } from '../themeSettings';
import { UoLink } from '../UoLink';
import { UoPage } from '../UoPage';

/** The map search for the centre; its words are a query to Google Maps, not shown on the page. */
const MAP_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  'مركز اتحاد الكفاءات للتدريب الرياض حي الشهداء طريق الإمام عبدالله بن سعود'
)}`;

interface AboutCopy {
  /** The core values: [value, what it means]. */
  valueList: [string, string][];
  title: string;
  logoAlt: string;
  tvtcAlt: string;
  supervision: string;
  narrative: string;
  location: string;
  address: string;
  toVision: string;
  toValues: string;
  vision: string;
  visionText: string;
  mission: string;
  missionText: string;
  values: string;
}

/**
 * «تعرّف علينا». The supervising body's mark beside the supervision line comes from the
 * `about_supervisor_mark` setting; while it is empty the line stands alone.
 */
export function AboutPage() {
  const c = useCopy<AboutCopy>('uoctc.about');
  const { t } = useTranslation();
  const mark = settingImage(useThemeValues().about_supervisor_mark);
  return (
    <UoPage name="about">
      <section className="about-continuous" id="intro">
        <div className="wrap">
          <div className="crumb">
            <UoLink to="/">{t('uoctc.crumb.home', 'الرئيسية')}</UoLink> / {c.title}
          </div>
          <div className="about-intro">
            <h1 className="about-logo-title">
              <img
                className="about-original-logo"
                src={imgLogoAbout}
                alt={c.logoAlt}
                width={900}
                height={818}
              />
            </h1>
            <p className="supervision supervision-with-logo">
              {mark ? (
                <span className="supervision-mark">
                  <img src={mark} alt={c.tvtcAlt} width={83} height={111} />
                </span>
              ) : null}
              <span>{c.supervision}</span>
            </p>
            <p className="about-narrative">{c.narrative}</p>
            <a className="address-line" href={MAP_URL} target="_blank" rel="noopener">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              <div>
                <strong>{c.location}</strong>
                <p>{c.address}</p>
              </div>
            </a>
          </div>
          <div className="about-nav">
            <UoLink to="/about" hash="vision">
              {c.toVision}
            </UoLink>
            <UoLink to="/about" hash="values">
              {c.toValues}
            </UoLink>
          </div>
        </div>
      </section>
      <section className="section vision-section subsection" id="vision">
        <Reveal>
          <div className="vision-flow">
            <article>
              <h2>{c.vision}</h2>
              <p>{c.visionText}</p>
            </article>
            <article>
              <h2>{c.mission}</h2>
              <p>{c.missionText}</p>
            </article>
          </div>
        </Reveal>
      </section>
      <section className="section values-section subsection" id="values">
        <Reveal>
          <h2 className="center-heading">{c.values}</h2>
          <div className="value-gold-grid">
            {c.valueList.map(([title, text]) => (
              <article className="value-gold" key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </Reveal>
      </section>
    </UoPage>
  );
}
