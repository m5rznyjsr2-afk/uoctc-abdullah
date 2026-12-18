import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { preload } from 'react-dom';
import imgHeroFirst from '../../../assets/uoctc/hero-scene-1.webp';
import { forwardArrow, useUoLocale } from '../i18n';
import { cssUrl, type SettingLink } from '../themeSettings';
import { UoLink } from '../UoLink';

/** One scene of the hero: its words, its button and, when the merchant chose one, its photo. */
export interface HeroSceneCopy {
  /** The heading's two lines; the second may be empty. */
  title: [string, string];
  text: string;
  cta: string;
  /** Where the button leads. */
  link: SettingLink;
  /** «01 / 02»: which scene is shown. */
  num: string;
  /** The merchant's photo (an address from `settingImageUrl`), or '' for the centre's photo. */
  image: string;
}

export interface HeroSceneProps {
  /** One scene that stays, or two: the second takes over past the middle of the scroll. */
  scenes: HeroSceneCopy[];
  /** The hint under the scenes, and where it leads. */
  scroll: string;
  scrollLink: SettingLink;
  /** A stronger shade over the photo, for light photos. */
  strongShade?: boolean;
  /** Ask for the first photo with the page: the hero is at the top of the page. */
  preloadPhoto?: boolean;
}

/**
 * The home hero from the prototype: a tall track whose sticky hero zooms its photo as the
 * visitor scrolls (`--p`, 0 to 1), then swaps to the second photo and words. With one scene the
 * hero stands still. Motion is off for visitors who ask for reduced motion, as in the prototype.
 */
export function HeroScene({ scenes, scroll, scrollLink, strongShade, preloadPhoto }: HeroSceneProps) {
  const trackRef = useRef<HTMLElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const arrow = forwardArrow(useUoLocale());
  const [first, second] = scenes;
  // The first photo is the largest thing a visitor sees first. The stylesheet (or the style
  // below) names it, so the browser would find it only once that is read; the page asks for it
  // at once.
  if (preloadPhoto) preload(first.image || imgHeroFirst, { as: 'image', fetchPriority: 'high' });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const update = () => {
      frame = 0;
      const track = trackRef.current;
      const hero = heroRef.current;
      if (!track || !hero) return;
      const range = track.offsetHeight - hero.offsetHeight;
      const p =
        reduce.matches || range <= 0
          ? 0
          : Math.max(0, Math.min(1, -track.getBoundingClientRect().top / range));
      setProgress(p);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    reduce.addEventListener('change', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      reduce.removeEventListener('change', schedule);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const scene = second && progress > 0.48 ? 1 : 0;
  const copy = scenes[scene];
  const heroStyle = {
    '--p': progress,
    ...(second?.image ? { '--second-image': cssUrl(second.image) } : {}),
  } as CSSProperties;

  return (
    <section className={`hero-track${second ? '' : ' uo-hero-one'}`} ref={trackRef}>
      <div
        className={`hero${scene ? ' scene-two' : ''}${strongShade ? ' uo-shade-strong' : ''}`}
        ref={heroRef}
        style={heroStyle}
      >
        <div
          className="hero-img first"
          style={first.image ? { backgroundImage: cssUrl(first.image) } : undefined}
        ></div>
        {second && <div className="hero-img second"></div>}
        <div className="wrap hero-inner">
          {/* Remounted per scene, so the words fade up again as in the prototype. */}
          <div className="hero-copy uo-scene-in" key={scene}>
            <div className="goldline"></div>
            <h1>
              {copy.title[0]}
              {copy.title[0] && copy.title[1] && <br />}
              {copy.title[1]}
            </h1>
            <p>{copy.text}</p>
            <div className="hero-actions">
              <UoLink className="btn gold" {...copy.link}>
                {copy.cta}
                <span aria-hidden="true">{arrow}</span>
              </UoLink>
            </div>
          </div>
          <div className="hero-bottom">
            <UoLink {...scrollLink} className="scrollhint">
              <span aria-hidden="true">↓</span> {scroll}
            </UoLink>
            {second && (
              <>
                <div className="progress">
                  <b></b>
                </div>
                <span className="scene-num" dir="ltr">
                  {copy.num}
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
