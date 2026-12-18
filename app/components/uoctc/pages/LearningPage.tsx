import { useCopy } from '../i18n';
import { Reveal } from '../Reveal';
import { useLearningUrl } from '../siteLinks';
import { PageHero, UoPage } from '../UoPage';

interface LearningCopy {
  title: string;
  lead: string;
  kicker: string;
  heading: string;
  text: string;
  enter: string;
  art: string;
  content: string;
  row: string;
}

/**
 * «منصة التعلم»: the way in to the Coursebox platform, at the address of the merchant's
 * `learning_platform_url` setting; saved empty, the page has no button.
 */
export function LearningPage() {
  const c = useCopy<LearningCopy>('uoctc.learning');
  const learnUrl = useLearningUrl();
  return (
    <UoPage name="learning">
      <PageHero
        page="learning"
        title={c.title}
        lead={c.lead}
      />
      <section className="section learning-section">
        <Reveal>
          <div className="learning-scene">
            <div>
              <div className="kicker">{c.kicker}</div>
              <h2>{c.heading}</h2>
              <p>{c.text}</p>
              {learnUrl ? (
                <a className="btn gold" href={learnUrl} target="_blank" rel="noopener">
                  {c.enter}
                  <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
            <div className="learning-screen" role="img" aria-label={c.art}>
              <div className="screen-top">
                <span></span>
                <span></span>
                <span></span>
              </div>
              <div className="screen-body">
                <div className="play-symbol">▷</div>
                <div>
                  <strong>{c.content}</strong>
                  <div className="screen-line"></div>
                  <div className="screen-line short"></div>
                </div>
              </div>
              <div className="screen-row">{c.row}</div>
              <div className="screen-progress">
                <i></i>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </UoPage>
  );
}
