import { useRef, useState } from 'react';
import { HRDF_URL, HRDF_URL_EN, issuerDirectory, issuerKey } from '../data/site';
import { useCopy, useUoLocale } from '../i18n';
import { Reveal } from '../Reveal';
import { PageHero, UoPage } from '../UoPage';
import { settingImage, useThemeValues } from '../themeSettings';
import { VideoBlock } from './CertificationsPage';

const HRDF_DIRECT_SUPPORT_URL = `${HRDF_URL.replace(/\/$/, '')}/direct-support`;
/** The English quotes below are taken word for word from these two English pages. */
const HRDF_DIRECT_SUPPORT_URL_EN = `${HRDF_URL_EN.replace(/\/$/, '')}/direct-support`;

/** Names on the faint wall behind the sections. */
const WALL = [
  'PMI',
  'NEBOSH',
  'IOSH',
  'ISC2',
  'ISACA',
  'ASQ',
  'SHRM',
  'CIPD',
  'CFA Institute',
  'PeopleCert',
  'The IIA',
  'PECB',
  'CMI',
  'ICMA',
  'CIWEM',
  'IIBA',
  'IMA',
  'CIPS',
];

/** The editorial cards' sources, in the order of `editorial` in the page's copy. */
const EDITORIAL_URLS = [
  'https://www.weforum.org/publications/the-future-of-jobs-report-2025/3-skills-outlook',
  'https://iosh.com/cpd',
  'https://www.ipa.edu.sa/ar/corporate-training',
  'https://fcms.bsigroup.com/en-US/products-and-services/training-courses-and-qualifications/custom-training/',
];

interface GuideCopy {
  search: string;
  placeholder: string;
  hide: string;
  show: string;
  official: string;
  empty: string;
}

interface ResourcesCopy {
  title: string;
  /** The editorial cards, each read through its link in `EDITORIAL_URLS`. */
  editorial: Array<{ kicker: string; title: string; text: string }>;
  lead: string;
  hrdfLogo: string;
  hrdfName: string;
  supportTitle: string;
  supportText: string;
  step1: string;
  step1Text: string;
  step1Link: string;
  step2: string;
  step2Text: string;
  step2Quote: string;
  step2Link: string;
  step3: string;
  step3Text: string;
  step3Cta: string;
  rulesToggle: string;
  rulesNote: string;
  rules: string[];
  rulesQuote: string;
  documentsLabel: string;
  documents: string;
  process: string;
  officialText: string;
  officialDocs: string;
  reviewed: string;
  guideTitle: string;
  guideLead: string;
  guideNote: string;
  articlesTitle: string;
  readSource: string;
}

/** An awarding body's texts, `uoctc.issuers.<issuerKey>.*` in the locale files. */
interface IssuerCopy {
  name: string;
  field: string;
  notes?: string[];
}

/** «تعرّف على الجهات المانحة»: search, and one summary open at a time per entry. */
function IssuerGuide() {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const g = useCopy<GuideCopy>('uoctc.resources.guide');
  const issuers = useCopy<Record<string, IssuerCopy>>('uoctc.issuers');
  // The Arabic texts are searched in both languages, as a visitor may type either.
  const issuersAr = useCopy<Record<string, IssuerCopy>>('uoctc.issuers', 'ar');

  const term = query.trim().toLowerCase();
  const entries = issuerDirectory
    .map(([name, url], index) => {
      const own = issuers[issuerKey(name)];
      const ar = issuersAr[issuerKey(name)];
      // «معهد إدارة المشاريع (PMI)»: the short name inside the title, unless the title is it.
      const title = own.name.includes(name) ? own.name : `${own.name} (${name})`;
      const notes = own.notes ?? [own.field];
      const searched = [name, title, own.field, ...notes, ar.name, ar.field, ...(ar.notes ?? [])];
      return { name, url, index, title, shownField: own.field, notes, searched };
    })
    .filter(({ searched }) => searched.some((v) => v.toLowerCase().includes(term)));

  const toggle = (index: number, value: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (value) next.add(index);
      else next.delete(index);
      return next;
    });

  return (
    <>
      <label className="guide-search">
        {g.search}
        <input
          type="search"
          placeholder={g.placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <div className="issuer-grid">
        {entries.length ? (
          entries.map(({ name, url, index, title, shownField, notes }) => {
            const isOpen = open.has(index);
            return (
              <article
                className="issuer-entry"
                key={name}
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && isOpen) {
                    toggle(index, false);
                    buttons.current[index]?.focus();
                  }
                }}
              >
                <button
                  type="button"
                  className="issuer-disclosure"
                  aria-controls={`issuer-detail-${index}`}
                  aria-expanded={isOpen}
                  ref={(el) => {
                    buttons.current[index] = el;
                  }}
                  onClick={() => toggle(index, !isOpen)}
                >
                  <span className="issuer-title" role="heading" aria-level={3}>
                    {title}
                  </span>
                  <span className="issuer-field">{shownField}</span>
                  <span className="issuer-toggle-label">{isOpen ? g.hide : g.show}</span>
                </button>
                <div className="issuer-expanded" id={`issuer-detail-${index}`} hidden={!isOpen}>
                  {notes.map((v) => (
                    <p key={v}>{v}</p>
                  ))}
                  <a className="textlink" href={url} target="_blank" rel="noopener">
                    {g.official}
                  </a>
                </div>
              </article>
            );
          })
        ) : (
          <p role="status">{g.empty}</p>
        )}
      </div>
    </>
  );
}

/**
 * «المعرفة والموارد». The fund's logo on its card comes from the `resources_hrdf_logo` setting;
 * while it is empty the card shows the fund's name and link alone.
 */
export function ResourcesPage() {
  const c = useCopy<ResourcesCopy>('uoctc.resources.page');
  const hrdfLogo = settingImage(useThemeValues().resources_hrdf_logo);
  const english = useUoLocale() === 'en';
  const hrdfUrl = english ? HRDF_URL_EN : HRDF_URL;
  const directUrl = english ? HRDF_DIRECT_SUPPORT_URL_EN : HRDF_DIRECT_SUPPORT_URL;
  const editorial = c.editorial.map((card, i) => ({ ...card, url: EDITORIAL_URLS[i] }));
  return (
    <UoPage name="resources">
      <PageHero page="resources" title={c.title} lead={c.lead} />
      <div className="knowledge-landscape">
        <div className="credential-wall" aria-hidden="true">
          {WALL.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        <section className="section knowledge-panel subsection" id="support">
          <Reveal>
            <div className="hrdf-feature">
              <a className="hrdf-wordmark" href={hrdfUrl} target="_blank" rel="noopener">
                {hrdfLogo ? (
                  <img
                    className="support-official-logo"
                    src={hrdfLogo}
                    alt={c.hrdfLogo}
                    width={1000}
                    height={537}
                  />
                ) : null}
                <span>{c.hrdfName}</span>
              </a>
              <div>
                <h2>{c.supportTitle}</h2>
                <p>{c.supportText}</p>
              </div>
            </div>
            <div className="support-steps">
              <article>
                <b>01</b>
                <h3>{c.step1}</h3>
                <p>{c.step1Text}</p>
                <a className="textlink" href={hrdfUrl} target="_blank" rel="noopener">
                  {c.step1Link}
                </a>
              </article>
              <article>
                <b>02</b>
                <h3>{c.step2}</h3>
                <p>{c.step2Text}</p>
                <blockquote className="hadaf-citation" cite={directUrl}>
                  {c.step2Quote}
                </blockquote>
                <a className="textlink" href={directUrl} target="_blank" rel="noopener">
                  {c.step2Link}
                </a>
              </article>
              <article>
                <b>03</b>
                <h3>{c.step3}</h3>
                <p>{c.step3Text}</p>
                <a className="btn" href={directUrl} target="_blank" rel="noopener">
                  {c.step3Cta}
                </a>
              </article>
            </div>
            <details className="hadaf-eligibility-toggle">
              <summary>{c.rulesToggle}</summary>
              <div className="support-rules hadaf-eligibility-content">
                <p className="note">{c.rulesNote}</p>
                <ul className="hadaf-rule-list">
                  {c.rules.map((rule) => (
                    <li key={rule}>{rule}</li>
                  ))}
                </ul>
                <blockquote className="hadaf-citation" cite={hrdfUrl}>
                  {c.rulesQuote}
                </blockquote>
                <p>
                  <strong>{c.documentsLabel}</strong> {c.documents}
                </p>
                <p>{c.process}</p>
                <div className="hadaf-official-links">
                  <a className="textlink" href={hrdfUrl} target="_blank" rel="noopener">
                    {c.officialText}
                  </a>
                  <a className="textlink" href={directUrl} target="_blank" rel="noopener">
                    {c.officialDocs}
                  </a>
                </div>
                <p className="note hadaf-reviewed">{c.reviewed}</p>
              </div>
            </details>
          </Reveal>
        </section>
        <section className="section knowledge-panel subsection" id="guide">
          <Reveal>
            <h2>{c.guideTitle}</h2>
            <p className="lead">{c.guideLead}</p>
            <IssuerGuide />
            <p className="note">{c.guideNote}</p>
          </Reveal>
        </section>
        <section className="section knowledge-panel subsection" id="articles">
          <Reveal>
            <h2>{c.articlesTitle}</h2>
            <div className="editorial-grid">
              {editorial.map((x) => (
                <article className="editorial-entry" key={x.title}>
                  <div className="kicker">{x.kicker}</div>
                  <h3>{x.title}</h3>
                  <p>{x.text}</p>
                  <a className="textlink" href={x.url} target="_blank" rel="noopener">
                    {c.readSource}
                  </a>
                </article>
              ))}
            </div>
          </Reveal>
        </section>
        <section className="section knowledge-panel subsection" id="videos">
          <Reveal>
            <VideoBlock />
          </Reveal>
        </section>
      </div>
    </UoPage>
  );
}
