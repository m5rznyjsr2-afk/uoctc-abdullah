import { HeroBlock } from './HeroBlock';
import { KnowledgeBlock, NeedsBlock } from './LinkRowsBlock';

/** No field filled: every block keeps the centre's own words, photos and links. */
const DEFAULTS = {};
/** The hero is the top of the page: its photo is asked for with the page. */
const AT_THE_TOP = { priority: true };

/**
 * The prototype's home page: the hero scenes, «كيف يمكننا مساعدتك؟» and «اتخذ قرارك المهني
 * بمعرفة», as the three home blocks with their defaults. The home route draws it while the
 * merchant has placed none of them (`placesUoctcHome`). Each block sits in the wrapper the
 * engine gives a placed block, so both look the same; these carry no `data-live-block`, so the
 * theme editor's bar leaves them alone, as it does the engine's own fallback block.
 */
export function UoHome() {
  return (
    <>
      <section className="s-block s-block--uoctc-hero">
        <HeroBlock data={AT_THE_TOP} />
      </section>
      <section className="s-block s-block--uoctc-needs">
        <NeedsBlock data={DEFAULTS} />
      </section>
      <section className="s-block s-block--uoctc-knowledge">
        <KnowledgeBlock data={DEFAULTS} />
      </section>
    </>
  );
}
