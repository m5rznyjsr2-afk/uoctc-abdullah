import { memo, type CSSProperties } from 'react';
import { forwardArrow, useCopy, useUoLocale } from '../i18n';
import { Reveal } from '../Reveal';
import {
  cssUrl,
  settingChoice,
  settingImageUrl,
  settingLink,
  type SettingLink,
} from '../themeSettings';
import { UoLink } from '../UoLink';
import { blockRows, blockText, type BlockData } from './blockData';

/** The two home sections drawn by this block: «كيف يمكننا مساعدتك؟» and «اتخذ قرارك المهني بمعرفة». */
export type LinkRowsVariant = 'needs' | 'knowledge';

interface LinkRow {
  title: string;
  text: string;
  /** Where the row leads; a row of the merchant's with no link is shown without one. */
  link: SettingLink | null;
}

/** The sections' default words (locales: `uoctc.home.page.*`). */
interface HomeCopy {
  needs: Pick<LinkRow, 'title' | 'text'>[];
  knowledge: Pick<LinkRow, 'title' | 'text'>[];
  needsKicker: string;
  needsTitle: string;
  knowledgeKicker: string;
  knowledgeTitle: string;
  knowledgeLead: string;
}

/** Where each default row leads, in the order of the rows' words in the locale files. */
const DEFAULT_LINKS: Record<LinkRowsVariant, SettingLink[]> = {
  needs: [{ to: '/training' }, { to: '/certifications' }, { to: '/professional' }, { to: '/business' }],
  knowledge: [
    { to: '/resources', hash: 'guide' },
    { to: '/resources', hash: 'support' },
  ],
};

/** Each section's own classes in the prototype's stylesheet. */
const SECTION_CLASS: Record<LinkRowsVariant, string> = {
  needs: 'section needs-scene subsection',
  knowledge: 'section paper home-knowledge',
};

const BACKGROUNDS = ['photo', 'plain'] as const;

function LinkRows({ rows }: { rows: LinkRow[] }) {
  const arrow = forwardArrow(useUoLocale());
  return (
    <div className="links">
      {rows.map((row, i) => {
        const words = (
          <div>
            <h3>{row.title}</h3>
            {row.text && <p>{row.text}</p>}
          </div>
        );
        return row.link ? (
          <UoLink key={i} {...row.link} className="linkrow">
            {words}
            <span className="arrow" aria-hidden="true">
              {arrow}
            </span>
          </UoLink>
        ) : (
          <div key={i} className="linkrow">
            {words}
          </div>
        );
      })}
    </div>
  );
}

/**
 * A home section of link rows from the prototype, as a home block: its kicker, heading, lead,
 * rows (title, text, link), photo and background come from the block. A field left empty keeps
 * the centre's own: the words in the locale files (so an English page reads English), the
 * photo in the stylesheet. The merchant's rows replace the centre's; a row they left unnamed in
 * the place of one of the centre's keeps that row, with the text or link they gave it.
 */
function LinkRowsSection({ data, variant }: { data: BlockData; variant: LinkRowsVariant }) {
  const locale = useUoLocale();
  const c = useCopy<HomeCopy>('uoctc.home.page');
  const text = (name: string) => blockText(data, name, locale);
  const defaults: LinkRow[] = (variant === 'needs' ? c.needs : c.knowledge).map((row, i) => ({
    ...row,
    link: DEFAULT_LINKS[variant][i] ?? null,
  }));

  const own = blockRows(data.rows);
  const rows = own.length
    ? own.flatMap((row, i): LinkRow[] => {
        const title = blockText(row, 'title', locale);
        const text = blockText(row, 'text', locale);
        const link = settingLink(row.link, locale, row.link__type);
        // A row the merchant named is theirs; one they left unnamed keeps the centre's row in
        // its place (an English page where they wrote only Arabic, a row whose link alone they
        // changed), with what they did fill.
        if (title) return [{ title, text, link }];
        const fallback = defaults[i];
        return fallback
          ? [{ title: fallback.title, text: text || fallback.text, link: link ?? fallback.link }]
          : [];
      })
    : defaults;

  const kicker = text('kicker') || (variant === 'needs' ? c.needsKicker : c.knowledgeKicker);
  const title = text('title') || (variant === 'needs' ? c.needsTitle : c.knowledgeTitle);
  const lead = text('lead') || (variant === 'needs' ? '' : c.knowledgeLead);

  const plain = settingChoice(data.background, BACKGROUNDS, 'photo') === 'plain';
  const photo = plain ? '' : settingImageUrl(data.image);
  const look = plain ? ' uo-plain' : photo ? ' uo-photo' : '';

  return (
    <div className="uo">
      <div className="pagebody" data-site-page="home">
        <section
          className={`${SECTION_CLASS[variant]}${look}`}
          id={variant === 'needs' ? 'needs' : undefined}
          style={photo ? ({ '--uo-section-photo': cssUrl(photo) } as CSSProperties) : undefined}
        >
          <Reveal>
            <div className="split">
              <div>
                <div className="kicker">{kicker}</div>
                <h2>{title}</h2>
                {lead && <p className="lead">{lead}</p>}
              </div>
              <LinkRows rows={rows} />
            </div>
          </Reveal>
        </section>
      </div>
    </div>
  );
}

/** «كيف يمكننا مساعدتك؟» (twilight.json `home.uoctc-needs`). */
export const NeedsBlock = memo(function NeedsBlock({ data }: { data: BlockData }) {
  return <LinkRowsSection data={data} variant="needs" />;
});

/** «اتخذ قرارك المهني بمعرفة» (twilight.json `home.uoctc-knowledge`). */
export const KnowledgeBlock = memo(function KnowledgeBlock({ data }: { data: BlockData }) {
  return <LinkRowsSection data={data} variant="knowledge" />;
});
