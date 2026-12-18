import { useState } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import imgField1 from '../../../assets/uoctc/business-field-1.webp';
import imgField2 from '../../../assets/uoctc/business-field-2.webp';
import imgField3 from '../../../assets/uoctc/business-field-3.webp';
import imgField4 from '../../../assets/uoctc/business-field-4.webp';
import imgField5 from '../../../assets/uoctc/business-field-5.webp';
import imgField6 from '../../../assets/uoctc/business-field-6.webp';
import imgField7 from '../../../assets/uoctc/business-field-7.webp';
import imgField8 from '../../../assets/uoctc/business-field-8.webp';
import { fill, useCopy, useUoLocale, type UoLocale } from '../i18n';
import { Reveal } from '../Reveal';
import { settingLogos, useThemeValues, type SettingLogo } from '../themeSettings';
import { loopSet, loopStyle, type LoopEntry } from '../stripLoop';
import { PageHero, UoPage } from '../UoPage';

/** The center's contacts, as the footer gives them. */
const MAIL = 'uoctc@hotmail.com';
const PHONE_HREF = 'tel:+966539402027';
const PHONE_TEXT = '+966 53 940 2027';

/** One picture per training field, in the order of `fields` below. */
const FIELD_IMAGES = [
  imgField1,
  imgField2,
  imgField3,
  imgField4,
  imgField5,
  imgField6,
  imgField7,
  imgField8,
];

interface Solution {
  title: string;
  text: string;
  /** How the work is done: a labelled line under the text. */
  approach?: { label: string; text: string };
}

interface StripTitles {
  partners: string;
  accreditations: string;
  clients: string;
}

interface BusinessCopy {
  title: string;
  lead: string;
  expertiseTitle: string;
  expertiseText: string;
  fieldsTitle: string;
  fields: string[];
  strips: StripTitles;
  solutionsTitle: string;
  solutions: Solution[];
  ctaText: string;
  ctaButton: string;
  mailSubject: string;
  /** With {{phone}}, filled through fill. */
  phoneLabel: string;
}

/* ------------------------------------------------------------------ moving strips */

/** One organization in a strip: its logo and its name. */
export type StripItem = SettingLogo;

/** The three strips, by their setting ids in twilight.json. */
const STRIPS: { id: string; key: keyof StripTitles }[] = [
  { id: 'business_partners', key: 'partners' },
  { id: 'business_accreditations', key: 'accreditations' },
  { id: 'business_clients', key: 'clients' },
];

/**
 * The organizations the merchant entered in a strip's setting. A row may carry its keys as
 * `name` or as `business_partners.name`; rows without both a logo and a name are left out.
 */
export function stripItems(value: unknown, locale: UoLocale): StripItem[] {
  return settingLogos(value, locale);
}

function StripSet({ set, hidden }: { set: LoopEntry<StripItem>[]; hidden?: boolean }) {
  return (
    <div className="uo-partner-set" aria-hidden={hidden || undefined}>
      {set.map(({ item, copy }, i) => (
        // A repeat is for the loop only: screen readers hear each name once.
        <figure
          className={`biz-strip-item${copy ? ' uo-loop-copy' : ''}`}
          aria-hidden={copy && !hidden ? true : undefined}
          key={`${item.image}-${i}`}
        >
          <img src={item.image} alt="" width={140} height={65} loading="lazy" />
          <figcaption>{item.name}</figcaption>
        </figure>
      ))}
    </div>
  );
}

/**
 * The third screen: training partners, accreditations and clients, each a moving strip of
 * logos with names that the merchant fills from the theme editor. Every filled strip moves,
 * however few its logos; an empty strip is not shown, and the screen is not shown while all
 * three are empty. One button pauses every strip.
 */
function BusinessStrips({ titles }: { titles: StripTitles }) {
  const values = useThemeValues();
  const { t } = useTranslation();
  const locale = useUoLocale();
  const [paused, setPaused] = useState(false);
  const strips = STRIPS.map((strip) => ({
    ...strip,
    items: stripItems(values[strip.id], locale),
  })).filter((strip) => strip.items.length);
  if (!strips.length) return null;

  return (
    <section id="partners" className="section biz-screen biz-strips subsection">
      <Reveal>
        {strips.map((strip) => {
          const set = loopSet(strip.items);
          return (
            <div className="biz-strip" key={strip.id}>
              <h2>{titles[strip.key]}</h2>
              <div className="partner-viewport">
                <div className={`partner-track${paused ? ' uo-paused' : ''}`} style={loopStyle(set)}>
                  <StripSet set={set} />
                  <StripSet set={set} hidden />
                </div>
              </div>
            </div>
          );
        })}
        <div className="biz-strips-control">
          <button type="button" className="btn light" onClick={() => setPaused((p) => !p)}>
            {paused
              ? t('uoctc.partners.play', 'تشغيل الحركة')
              : t('uoctc.partners.pause', 'إيقاف الحركة')}
          </button>
        </div>
      </Reveal>
    </section>
  );
}

/* ------------------------------------------------------------------ page */

function PhoneIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z" />
    </svg>
  );
}

/**
 * «حلول الأعمال»: four screens in the order the center set. The banner with the training
 * expertise under it; the eight training fields; the moving strips of partners, accreditations
 * and clients; the three training solutions with the quote request and the phone.
 */
export function BusinessPage() {
  const copy = useCopy<BusinessCopy>('uoctc.business');

  return (
    <UoPage name="business">
      <PageHero page="business" title={copy.title} lead={copy.lead} />

      <section id="expertise" className="section biz-expertise subsection">
        <Reveal>
          <h2>{copy.expertiseTitle}</h2>
          <p>{copy.expertiseText}</p>
        </Reveal>
      </section>

      <section id="fields" className="section paper biz-screen subsection">
        <Reveal>
          <h2>{copy.fieldsTitle}</h2>
          <ul className="biz-fields">
            {copy.fields.map((name, i) => (
              <li className="biz-field" key={name}>
                <img
                  src={FIELD_IMAGES[i]}
                  alt=""
                  width={800}
                  height={800}
                  loading="lazy"
                  decoding="async"
                />
                <h3>{name}</h3>
              </li>
            ))}
          </ul>
        </Reveal>
      </section>

      <BusinessStrips titles={copy.strips} />

      <section id="solutions" className="section biz-screen subsection">
        <Reveal>
          <h2>{copy.solutionsTitle}</h2>
          <div className="biz-solutions">
            {copy.solutions.map((solution) => (
              <article className="biz-solution" key={solution.title}>
                <h3>{solution.title}</h3>
                <p>{solution.text}</p>
                {solution.approach && (
                  <p className="biz-approach">
                    <strong>{solution.approach.label}</strong> {solution.approach.text}
                  </p>
                )}
              </article>
            ))}
          </div>
          <div className="biz-cta">
            <p>{copy.ctaText}</p>
            <div className="biz-cta-actions">
              <a
                className="btn"
                href={`mailto:${MAIL}?subject=${encodeURIComponent(copy.mailSubject)}`}
              >
                {copy.ctaButton}
              </a>
              <a
                className="btn light biz-phone"
                href={PHONE_HREF}
                dir="ltr"
                aria-label={fill(copy.phoneLabel, { phone: PHONE_TEXT })}
              >
                <PhoneIcon />
                <span>{PHONE_TEXT}</span>
              </a>
            </div>
          </div>
        </Reveal>
      </section>
    </UoPage>
  );
}
