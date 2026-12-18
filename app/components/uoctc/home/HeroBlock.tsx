import { memo } from 'react';
import { useCopy, useUoLocale } from '../i18n';
import { settingChoice, settingImageUrl, settingLink, type SettingLink } from '../themeSettings';
import { blockText, type BlockData } from './blockData';
import { HeroScene, type HeroSceneCopy } from './HeroScene';

/** The hero's default words (locales: `uoctc.home.hero.*`): the prototype's two scenes and the hint. */
interface HeroCopy {
  scenes: { title: [string, string]; text: string; cta: string; num: string }[];
  scroll: string;
}

/** «كيف يمكننا مساعدتك؟» on the same page: where the buttons and the hint lead by default. */
const TO_NEEDS: SettingLink = { to: '/', hash: 'needs' };

const SCENES = ['two', 'one'] as const;
const SHADES = ['normal', 'strong'] as const;

/**
 * The home hero as a home block (twilight.json `home.uoctc-hero`). Each scene's photo, heading,
 * text, button and link come from the block; a field left empty keeps the centre's own (the
 * photos in the stylesheet, the words in the locale files, so an English page reads English).
 * The merchant also picks one still scene or two, and a stronger shade for light photos.
 */
export const HeroBlock = memo(function HeroBlock({ data }: { data: BlockData }) {
  const locale = useUoLocale();
  const copy = useCopy<HeroCopy>('uoctc.home.hero');
  const count = settingChoice(data.scenes, SCENES, 'two') === 'one' ? 1 : 2;

  const scenes = copy.scenes.slice(0, count).map((fallback, i): HeroSceneCopy => {
    const field = (name: string) => `scene${i + 1}_${name}`;
    const text = (name: string) => blockText(data, field(name), locale);
    // The heading's two lines go together: the merchant's own, or the centre's.
    const title: [string, string] = [text('title1'), text('title2')];
    return {
      title: title[0] || title[1] ? title : fallback.title,
      text: text('text') || fallback.text,
      cta: text('button') || fallback.cta,
      link: settingLink(data[field('link')], locale, data[field('link__type')]) ?? TO_NEEDS,
      num: fallback.num,
      image: settingImageUrl(data[field('image')]),
    };
  });

  return (
    <div className="uo">
      <div className="pagebody" data-site-page="home">
        <HeroScene
          scenes={scenes}
          scroll={blockText(data, 'scroll_text', locale) || copy.scroll}
          scrollLink={TO_NEEDS}
          strongShade={settingChoice(data.shade, SHADES, 'normal') === 'strong'}
          // A block lower on the page (past the first three) is not what the visitor sees first.
          preloadPhoto={data.priority !== false}
        />
      </div>
    </div>
  );
});
