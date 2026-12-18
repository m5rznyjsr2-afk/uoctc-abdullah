import { useMemo, type ReactNode } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import imgWordmarkLinkedin from '../../../assets/uoctc/wordmark-linkedin.svg';
import { forwardArrow, useCopy, useUoLocale } from '../i18n';
import { productSummary, searchKey } from '../productText';
import { Reveal } from '../Reveal';
import {
  SERVICES_CATEGORY,
  categorySources,
  usePrograms,
  useStoreCategoryId,
} from '../storeCatalog';
import { PageHero, UoPage } from '../UoPage';

/** A symbol for a service card, by the words of the product's name. */
function serviceSymbol(name: string): { symbol: ReactNode; symbolClass?: string } {
  const key = searchKey(name);
  if (key.includes('سيره') || /\bcv\b/.test(key)) {
    return {
      symbolClass: 'cv-symbol',
      symbol: (
        <>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <rect x="10" y="4" width="28" height="40" rx="3" />
            <path d="M16 14h16M16 21h16M16 28h10M16 35h14" />
          </svg>
          <span dir="ltr">
            CV <small>ATS</small>
          </span>
        </>
      ),
    };
  }
  if (key.includes('linkedin') || key.includes('الملف المهني')) {
    return {
      symbolClass: 'profile-symbol',
      symbol: (
        <img
          className="service-wordmark"
          src={imgWordmarkLinkedin}
          alt="LinkedIn"
          width={84}
          height={21}
        />
      ),
    };
  }
  if (key.includes('استشار')) {
    return {
      symbol: (
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <path d="M6 9h36v25H26l-9 8v-8H6zM14 18h20M14 25h13" />
        </svg>
      ),
    };
  }
  return {
    symbol: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <rect x="6" y="14" width="36" height="26" rx="3" />
        <path d="M18 14v-4h12v4M6 25h36" />
      </svg>
    ),
  };
}

interface ProfessionalCopy {
  title: string;
  lead: string;
  details: string;
  listTitle: string;
  loading: string;
  failed: string;
  none: string;
}

/** The CV and profile drawing behind the heading. */
function CareerArt() {
  return (
    <div className="career-art" aria-hidden="true">
      <div className="career-screen">
        <div className="screen-bar">
          <i></i>
          <i></i>
          <i></i>
        </div>
        <div className="profile-head">
          <div className="avatar-mark">
            <svg viewBox="0 0 48 48">
              <circle cx="24" cy="15" r="8" />
              <path d="M8 42v-5a16 16 0 0 1 32 0v5" />
            </svg>
          </div>
          <div>
            <b>Professional profile</b>
            <span className="line wide"></span>
            <span className="line short"></span>
          </div>
        </div>
        <div className="profile-details">
          <b>Experience</b>
          <span className="line wide"></span>
          <span className="line medium"></span>
          <b>Skills</b>
          <div className="skill-bars">
            <i></i>
            <i></i>
            <i></i>
          </div>
        </div>
      </div>
      <div className="career-cv">
        <div className="cv-title">
          CV <span>ATS</span>
        </div>
        <div className="cv-rule"></div>
        <b>PROFESSIONAL SUMMARY</b>
        <span className="line wide"></span>
        <span className="line medium"></span>
        <b>EXPERIENCE</b>
        <span className="line wide"></span>
        <span className="line short"></span>
        <b>SKILLS</b>
        <span className="line medium"></span>
        <span className="line wide"></span>
      </div>
      <div className="career-orbit"></div>
    </div>
  );
}

/**
 * «الخدمات المهنية»: under the banner, the store's career services («خدمات الأفراد»), each
 * card opening the service's own page in the store.
 */
export function ProfessionalPage() {
  const c = useCopy<ProfessionalCopy>('uoctc.professional');
  const arrow = forwardArrow(useUoLocale());
  const services = useStoreCategoryId(SERVICES_CATEGORY);
  const sources = useMemo(() => categorySources(services.id), [services.id]);
  const products = usePrograms(sources);
  const loading = services.isPending || products.isPending;
  const failed = !loading && (services.isError || products.isError);

  return (
    <UoPage name="professional">
      <PageHero page="professional" title={c.title} lead={c.lead} art={<CareerArt />} />
      <section className="section service-section" aria-label={c.listTitle}>
        <Reveal>
          {loading ? (
            <p className="catalog-empty" aria-busy="true">
              {c.loading}
            </p>
          ) : failed ? (
            <p className="catalog-empty">{c.failed}</p>
          ) : products.items.length ? (
            <div className="services-grid services-reworked career-services uo-store-services">
              {products.items.map((p) => {
                const { symbol, symbolClass } = serviceSymbol(p.name);
                const summary = productSummary(p);
                return (
                  <article className="service-entry" key={p.id}>
                    <Link to={p.url} className="service-trigger">
                      <span className={`service-symbol${symbolClass ? ` ${symbolClass}` : ''}`}>
                        {symbol}
                      </span>
                      <h3 className="service-card-heading">{p.name}</h3>
                      {summary ? <span className="service-card-summary">{summary}</span> : null}
                      <span className="service-more">
                        {c.details}
                        <span aria-hidden="true">{arrow}</span>
                      </span>
                    </Link>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="catalog-empty">{c.none}</p>
          )}
        </Reveal>
      </section>
    </UoPage>
  );
}
