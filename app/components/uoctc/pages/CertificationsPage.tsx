import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { taxonomy } from '../data/site';
import { forwardArrow, useCopy, useTaxonomyNames, useUoLocale } from '../i18n';
import { productSummary, searchKey } from '../productText';
import { Reveal } from '../Reveal';
import { useVideosUrl } from '../siteLinks';
import { UoLink } from '../UoLink';
import { settingLogos, useThemeValues, type SettingLogo } from '../themeSettings';
import { PageHero, UoPage } from '../UoPage';
import {
  CERTIFICATES_CATEGORY,
  categorySources,
  NO_HIDDEN,
  usePrograms,
  useStoreCatalogMap,
  useStoreCategoryId,
} from '../storeCatalog';

/** The wall's tiles in a row on wide screens: fewer logos make one row in the middle. */
const WALL_ROW = 5;

const PAGE_SIZE = 12;

interface ExplorerCopy {
  search: string;
  searchPlaceholder: string;
  field: string;
  allFields: string;
  issuer: string;
  allIssuers: string;
  results: string;
  listTitle: string;
  reset: string;
  details: string;
  loading: string;
  failed: string;
  /** The store has no «الشهادات الاحترافية» category: nothing to list, and nothing failed. */
  unavailable: string;
  empty: string;
  more: string;
  byBoth: string;
  byField: string;
  byIssuer: string;
  /** The mark on a program the store has sold out of. */
  soldOut: string;
}

/** The awarding body of a program: its brand («الماركة») in Salla, when the merchant set one. */
function issuerOf(p: Product): string {
  return p.brand?.name?.trim() ?? '';
}

/**
 * The store has no seat left: Salla's `is_out_of_stock` (list and detail responses), or the
 * `out` / `out-and-notify` status a detail response can carry instead.
 */
export function isSoldOut(p: Pick<Product, 'is_out_of_stock' | 'status'>): boolean {
  return Boolean(p.is_out_of_stock) || p.status === 'out' || p.status === 'out-and-notify';
}

/**
 * «استكشف الشهادات»: the store's certificate preparation programs («الشهادات الاحترافية»).
 * The field filter lists every site field the store has as a category, and the awarding-body
 * filter the programs' brands; each filter shows once it has something to offer. A field's
 * programs are asked for only when the visitor picks it (Salla's review: no request per item
 * of a list): one request per store category of that field, kept for five minutes.
 */
function CertificateExplorer({ title }: { title: string }) {
  const locale = useUoLocale();
  const arrow = forwardArrow(locale);
  const c = useCopy<ExplorerCopy>('uoctc.certifications.explorer');
  const [query, setQuery] = useState('');
  const [field, setField] = useState('');
  const [issuer, setIssuer] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);
  const picked = field !== '';

  const certificates = useStoreCategoryId(CERTIFICATES_CATEGORY);
  const { map } = useStoreCatalogMap();
  // Fields by their names in the page's language; the filter keeps their place in `taxonomy`.
  const names = useTaxonomyNames();
  const sources = useMemo(
    () => categorySources(certificates.id, map?.hidden),
    [certificates.id, map]
  );
  const programs = usePrograms(sources);
  // The picked field's programs: none before a field is picked. The store can hold a field
  // twice, so a field is one store category or two, each asked for on its own.
  const fieldSources = useMemo(
    () =>
      picked && map ? { ids: map.fields[Number(field)] ?? [], hidden: NO_HIDDEN } : null,
    [picked, field, map]
  );
  const fieldPrograms = usePrograms(fieldSources);

  const items = useMemo(
    () =>
      programs.items.map((p) => {
        const summary = productSummary(p);
        const issuerName = issuerOf(p);
        return {
          product: p,
          summary,
          issuer: issuerName,
          key: searchKey([p.name, summary, issuerName].join(' ')),
        };
      }),
    [programs.items]
  );
  // Every field the store has, in the site's order; a field with no certificate programs
  // shows the empty list once picked.
  const fieldOptions = taxonomy.flatMap((f, i) =>
    map?.fields[i]?.length ? [{ value: String(i), name: names[i]?.name ?? f.name }] : []
  );
  const issuers = [...new Set(items.map((x) => x.issuer).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  );
  const showFields = fieldOptions.length > 0;
  const showIssuers = issuers.length > 0;

  const q = searchKey(query.trim());
  const fieldIds = picked ? new Set(fieldPrograms.items.map((p) => String(p.id))) : null;
  const shown = items.filter(
    (x) =>
      (!fieldIds || fieldIds.has(String(x.product.id))) &&
      (!issuer || x.issuer === issuer) &&
      (!q || x.key.includes(q))
  );
  const fieldName = picked ? (names[Number(field)]?.name ?? '') : '';

  const loading =
    certificates.isPending || programs.isPending || (picked && fieldPrograms.isPending);
  const failed =
    !loading &&
    (certificates.isError || programs.isError || (picked && fieldPrograms.isError));
  // A store without «الشهادات الاحترافية» has nothing to list: a calm message, not the failure.
  const unavailable = !loading && !failed && certificates.id === undefined;
  const lead =
    showFields && showIssuers
      ? c.byBoth
      : showFields
        ? c.byField
        : showIssuers
          ? c.byIssuer
          : '';
  const controls = 1 + (showFields ? 1 : 0) + (showIssuers ? 1 : 0);

  // Any change of the filters starts again from the first twelve.
  const change = (fn: () => void) => {
    fn();
    setLimit(PAGE_SIZE);
  };

  return (
    <>
      <div className="catalog-head">
        <div>
          <h2>{title}</h2>
          {lead ? <p>{lead}</p> : null}
        </div>
      </div>
      <div className={`catalog-filters uo-catalog-filters--${controls}`}>
        <label>
          {c.search}
          <input
            type="search"
            placeholder={c.searchPlaceholder}
            value={query}
            onChange={(e) => change(() => setQuery(e.target.value))}
          />
        </label>
        {showFields ? (
          <label>
            {c.field}
            <select value={field} onChange={(e) => change(() => setField(e.target.value))}>
              <option value="">{c.allFields}</option>
              {fieldOptions.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {showIssuers ? (
          <label>
            {c.issuer}
            <select value={issuer} onChange={(e) => change(() => setIssuer(e.target.value))}>
              <option value="">{c.allIssuers}</option>
              {issuers.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
      <div className="catalog-meta">
        <span aria-live="polite">
          {!loading && !unavailable && shown.length === 0
            ? c.results
            : `${c.listTitle}${fieldName ? ` — ${fieldName}` : ''}`}
        </span>
        <button
          type="button"
          className="catalog-reset"
          onClick={() =>
            change(() => {
              setQuery('');
              setField('');
              setIssuer('');
            })
          }
        >
          {c.reset}
        </button>
      </div>
      <div className="credential-grid" aria-busy={loading}>
        {loading ? (
          <p className="catalog-empty">{c.loading}</p>
        ) : failed ? (
          <p className="catalog-empty">{c.failed}</p>
        ) : unavailable ? (
          <p className="catalog-empty">{c.unavailable}</p>
        ) : shown.length ? (
          shown.slice(0, limit).map(({ product: p, summary, issuer: issuerName }) => {
            const soldOut = isSoldOut(p);
            return (
              <article
                className={`credential uo-store-credential${soldOut ? ' uo-store-credential--sold-out' : ''}`}
                key={p.id}
              >
                <Link to={p.url} className="uo-credential-link">
                  <span className="cred-accent" aria-hidden="true"></span>
                  <span className="cred-content">
                    {soldOut ? <span className="uo-cred-sold-out">{c.soldOut}</span> : null}
                    <h3 className="cred-name">{p.name}</h3>
                    {summary ? <span className="uo-cred-summary">{summary}</span> : null}
                    {issuerName ? (
                      <span className="cred-issuer" dir="ltr">
                        {issuerName}
                      </span>
                    ) : null}
                    <span className="cred-link">
                      {c.details}
                      <span aria-hidden="true">{arrow}</span>
                    </span>
                  </span>
                </Link>
              </article>
            );
          })
        ) : (
          <p className="catalog-empty">{c.empty}</p>
        )}
      </div>
      <div className="catalog-more">
        <button
          type="button"
          className="btn light"
          hidden={loading || shown.length <= limit}
          onClick={() => setLimit((n) => n + PAGE_SIZE)}
        >
          {c.more}
        </button>
      </div>
    </>
  );
}

interface CertificationsCopy {
  title: string;
  lead: string;
  issuers: string;
  explore: string;
  valueTitle: string;
  valueText: string;
  chooseTitle: string;
  chooseText: string;
  careerExplorer: string;
  supportTitle: string;
  supportText: string;
  coveredTitle: string;
  coveredText: string;
  hrdfGuide: string;
}

/**
 * The awarding bodies' logos behind the heading, from the merchant's «شعارات جهات الشهادات»
 * setting. Each tile keeps its box whatever the logo's size, so nothing moves as logos load.
 */
function IssuerWall({ logos }: { logos: SettingLogo[] }) {
  const few = logos.length < WALL_ROW;
  return (
    <>
      {/* Keeps only the dark ink of each issuer logo (the CSS uses url(#cert-ink-only)). */}
      <svg
        aria-hidden="true"
        width="0"
        height="0"
        style={{ position: 'absolute' }}
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <filter id="cert-ink-only" colorInterpolationFilters="sRGB">
            <feColorMatrix
              in="SourceGraphic"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -0.2126 -0.7152 -0.0722 0 1"
              result="matte"
            />
            <feComponentTransfer in="matte" result="inkAlpha">
              <feFuncA type="linear" slope="5" intercept="-0.86" />
            </feComponentTransfer>
            <feComposite in="SourceGraphic" in2="inkAlpha" operator="in" />
          </filter>
        </defs>
      </svg>
      <div
        className={`issuer-backdrop issuer-art aligned-issuers${few ? ' issuer-art--few' : ''}`}
        style={few ? ({ '--issuer-count': logos.length } as CSSProperties) : undefined}
        aria-hidden="true"
      >
        {logos.map((logo, i) => (
          <div className="issuer-tile" key={`${logo.image}-${i}`}>
            <img src={logo.image} alt={logo.name} width={240} height={110} />
          </div>
        ))}
      </div>
    </>
  );
}

/** «الشهادات الاحترافية». */
export function CertificationsPage() {
  const c = useCopy<CertificationsCopy>('uoctc.certifications.page');
  const locale = useUoLocale();
  const arrow = forwardArrow(locale);
  const logos = settingLogos(useThemeValues().certifications_issuers, locale);
  return (
    <UoPage name="certifications">
      <PageHero
        page="certifications"
        title={c.title}
        lead={c.lead}
        art={logos.length ? <IssuerWall logos={logos} /> : undefined}
      >
        {logos.length ? <p className="issuer-context">{c.issuers}</p> : null}
        <UoLink to="/certifications" className="btn gold" hash="explore">
          {`${c.explore} ${arrow}`}
        </UoLink>
      </PageHero>
      <section className="section certificate-explore subsection" id="explore">
        <Reveal>
          <CertificateExplorer title={c.explore} />
        </Reveal>
      </section>
      <section className="section paper subsection" id="value">
        <Reveal>
          <div className="knowledge-strip">
            <div>
              <h2>{c.valueTitle}</h2>
              <p>{c.valueText}</p>
            </div>
            <div>
              <h3>{c.chooseTitle}</h3>
              <p>{c.chooseText}</p>
              <div style={{ marginTop: '22px' }}>
                <UoLink to="/training" className="btn light" hash="navigator">
                  {c.careerExplorer}
                  <span aria-hidden="true">{arrow}</span>
                </UoLink>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
      <section className="section subsection" id="support">
        <Reveal>
          <div className="knowledge-strip">
            <div>
              <h2>{c.supportTitle}</h2>
              <p>{c.supportText}</p>
            </div>
            <div>
              <h3>{c.coveredTitle}</h3>
              <p>{c.coveredText}</p>
              <div style={{ marginTop: '22px' }}>
                <UoLink to="/resources" className="btn light" hash="support">
                  {c.hrdfGuide}
                  <span aria-hidden="true">{arrow}</span>
                </UoLink>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
      <section className="section paper subsection" id="videos">
        <Reveal>
          <VideoBlock />
        </Reveal>
      </section>
    </UoPage>
  );
}

interface VideosCopy {
  title: string;
  text: string;
  watch: string;
}

/**
 * «المحتوى المرئي», shared with «المعرفة والموارد». Its button opens the merchant's
 * `certifications_videos_url` setting; saved empty, the block has no button.
 */
export function VideoBlock() {
  const c = useCopy<VideosCopy>('uoctc.certifications.videos');
  const videosUrl = useVideosUrl();
  return (
    <div className="video-block">
      <div>
        <h3>{c.title}</h3>
        <p>{c.text}</p>
      </div>
      {videosUrl ? (
        <a className="btn light" href={videosUrl} target="_blank" rel="noopener">
          {c.watch}
          <span aria-hidden="true">↗</span>
        </a>
      ) : null}
    </div>
  );
}
