import type { ReactNode } from 'react';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { UoLink } from './UoLink';

/**
 * Frame of a UOCTC page: `.uo` switches on the prototype styles and `data-site-page` picks the
 * page's background photo, as the prototype's `.pagebody` did.
 */
export function UoPage({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="uo">
      <div className="pagebody" data-site-page={name}>
        {children}
      </div>
    </div>
  );
}

interface PageHeroProps {
  /** `data-page` of the hero, the same name as the page. */
  page: string;
  title: string;
  lead: string;
  /** Decoration drawn behind the text (the certificates wall, the CV art). */
  art?: ReactNode;
  /** Shown under the lead. */
  children?: ReactNode;
}

/** The prototype's page heading: breadcrumb, gold line, title and lead. */
export function PageHero({ page, title, lead, art, children }: PageHeroProps) {
  const { t } = useTranslation();
  return (
    <section className="pagehero" data-page={page}>
      {art}
      <div className="wrap">
        <div className="crumb">
          <UoLink to="/">{t('uoctc.crumb.home', 'الرئيسية')}</UoLink> / {title}
        </div>
        <div className="goldline"></div>
        <h1>{title}</h1>
        <p className="lead">{lead}</p>
        {children}
      </div>
    </section>
  );
}
