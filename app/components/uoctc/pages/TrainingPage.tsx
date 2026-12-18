import { useEffect, useRef, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { NetworkAnswer } from '../careerNetwork/NetworkResult';
import type { Answers } from '../careerNetwork/match';
import { pick } from '../careerNetwork/model';
import { finderOptions, findOption, type FinderOption } from '../careerNetwork/options';
import { useCareerNetwork } from '../careerNetwork/useCareerNetwork';
import { taxonomy } from '../data/site';
import { forwardArrow, useCopy, useUoLocale } from '../i18n';
import { Reveal } from '../Reveal';
import { PageHero, UoPage } from '../UoPage';
import { EMPTY_FILTERS, ProgramCatalog, type CatalogFilters } from './ProgramCatalog';

export interface TrainingSearch {
  /** `career` opens «ابحث حسب مسارك المهني», `specialty` opens «ابحث حسب تخصصك». */
  mode?: string;
  /** Taxonomy index of a field, with `specialty`: the site search's specialty results. */
  field?: number;
  specialty?: string;
}

interface TrainingCopy {
  title: string;
  lead: string;
  programs: string;
  ways: string;
  careerTab: string;
  specialtyTab: string;
  steps: string[];
  stage: string;
  qualification: string;
  field: string;
  specialty: string;
  experience: string;
  chooseField: string;
  chooseSpecialty: string;
  optional: string;
  fieldFirst: string;
  back: string;
  next: string;
  recommend: string;
  needGoal: string;
  needGoalNote: string;
  showResult: string;
}

/** The stored choice, or the first option when it is not (or no longer) one of them. */
function chosen(options: FinderOption[], value: string): FinderOption | undefined {
  return findOption(options, value) ?? options[0];
}

/** «التدريب والتطوير»: the two finders of the career guidance network, then the store's programs. */
export function TrainingPage({ search }: { search: TrainingSearch }) {
  const hash = useRouterState({ select: (s) => s.location.hash });
  const [tab, setTab] = useState(-1);
  const [filters, setFilters] = useState<CatalogFilters>(EMPTY_FILTERS);
  const c = useCopy<TrainingCopy>('uoctc.training');
  const locale = useUoLocale();
  const arrow = forwardArrow(locale);
  // The network is read once a finder is opened; until then the questions keep their own options.
  const { network, isError } = useCareerNetwork({ enabled: tab !== -1 });
  // Each finder offers only the fields and specialties it has advice for.
  const options = finderOptions(network, 'career');
  const specialtyFields = finderOptions(network, 'specialty').fields;
  const say = (o: FinderOption) => pick(o.label, locale);

  // «ابحث حسب مسارك المهني»
  const [step, setStep] = useState(0);
  const [stage, setStage] = useState('');
  const [qualification, setQualification] = useState('');
  const [navField, setNavField] = useState('');
  const [navSpecialty, setNavSpecialty] = useState('');
  const [experience, setExperience] = useState('');
  const [goals, setGoals] = useState<string[]>([]);
  const [needGoal, setNeedGoal] = useState(false);
  const [careerAnswers, setCareerAnswers] = useState<Answers | null>(null);
  const navFieldRef = useRef<HTMLSelectElement>(null);
  const careerResultRef = useRef<HTMLDivElement>(null);

  // «ابحث حسب تخصصك»
  const [field, setField] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [specialtyAnswers, setSpecialtyAnswers] = useState<Answers | null>(null);
  const fieldRef = useRef<HTMLSelectElement>(null);
  const specialtyResultRef = useRef<HTMLDivElement>(null);

  // Links from the site search and other pages open the matching panel.
  const { mode, field: searchField, specialty: searchSpecialty } = search;
  useEffect(() => {
    if (mode === 'specialty') {
      setTab(1);
      const preset = searchField === undefined ? undefined : taxonomy[searchField];
      if (preset) {
        setField(preset.name);
        const known = preset.specialties.includes(searchSpecialty ?? '');
        setSpecialty(known ? (searchSpecialty ?? '') : '');
      }
    } else if (mode === 'career' || hash === 'navigator') {
      setTab(0);
    }
  }, [mode, searchField, searchSpecialty, hash]);

  // A new result comes into view.
  useEffect(() => {
    if (careerAnswers)
      careerResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [careerAnswers]);
  useEffect(() => {
    if (specialtyAnswers)
      specialtyResultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [specialtyAnswers]);

  const toggleTab = (i: number) => setTab((current) => (current === i ? -1 : i));

  const stageOption = chosen(options.stage, stage);
  const qualificationOption = chosen(options.qualification, qualification);
  const experienceOption = chosen(options.experience, experience);
  const askExperience = !stageOption?.noExperience;
  const navFieldOption = findOption(options.fields, navField);
  const navSpecialtyOption = navFieldOption && findOption(navFieldOption.specialties, navSpecialty);
  const fieldOption = findOption(specialtyFields, field);
  const specialtyOption = fieldOption && findOption(fieldOption.specialties, specialty);
  const goalOptions = options.goal.filter((g) => goals.some((x) => findOption([g], x)));

  const goTo = (next: number) => {
    setStep(next);
    setNeedGoal(false);
    setCareerAnswers(null);
  };

  const onNext = () => {
    if (step === 1 && !navFieldOption) {
      navFieldRef.current?.focus();
      return;
    }
    if (step < 2) {
      goTo(step + 1);
      return;
    }
    if (!goalOptions.length) {
      setNeedGoal(true);
      setCareerAnswers(null);
      return;
    }
    setNeedGoal(false);
    setCareerAnswers({
      stage: stageOption?.value,
      qualification: qualificationOption?.value,
      field: navFieldOption?.value,
      specialty: navSpecialtyOption?.value,
      // A student or a recent graduate is not asked, so no experience is assumed.
      experience: askExperience ? experienceOption?.value : undefined,
      goals: goalOptions.map((g) => g.value),
    });
  };

  const onShowResult = () => {
    if (!fieldOption) {
      fieldRef.current?.focus();
      return;
    }
    setSpecialtyAnswers({ field: fieldOption.value, specialty: specialtyOption?.value });
  };

  const fieldOptions = (fields: FinderOption[]) => (
    <>
      <option value="">{c.chooseField}</option>
      {fields.map((f) => (
        <option key={f.value} value={f.value}>
          {say(f)}
        </option>
      ))}
    </>
  );

  return (
    <UoPage name="training">
      <PageHero page="training" title={c.title} lead={c.lead} />
      <section className="section subsection" id="navigator">
        <Reveal>
          <div className="catalog-head">
            <div>
              <h2>{c.programs}</h2>
            </div>
          </div>
          <div className="tabbar" role="tablist" aria-label={c.ways}>
            <button
              type="button"
              id="careerTab"
              role="tab"
              aria-selected={tab === 0}
              aria-controls="careerPanel"
              onClick={() => toggleTab(0)}
            >
              {c.careerTab}
            </button>
            <button
              type="button"
              id="specialtyTab"
              role="tab"
              aria-selected={tab === 1}
              aria-controls="specialtyPanel"
              onClick={() => toggleTab(1)}
            >
              {c.specialtyTab}
            </button>
          </div>

          <div
            className="discovery-panel"
            id="careerPanel"
            role="tabpanel"
            aria-labelledby="careerTab"
            hidden={tab !== 0}
          >
            <div className="formbox">
              <div className="step-label">{c.steps[step]}</div>
              <div hidden={step !== 0}>
                <div className="formgrid">
                  <label>
                    {c.stage}
                    <select
                      value={stageOption?.value ?? ''}
                      onChange={(e) => setStage(e.target.value)}
                    >
                      {options.stage.map((x) => (
                        <option key={x.value} value={x.value}>
                          {say(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {c.qualification}
                    <select
                      value={qualificationOption?.value ?? ''}
                      onChange={(e) => setQualification(e.target.value)}
                    >
                      {options.qualification.map((x) => (
                        <option key={x.value} value={x.value}>
                          {say(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div hidden={step !== 1}>
                <div className="formgrid">
                  <label>
                    {c.field}
                    <select
                      ref={navFieldRef}
                      value={navFieldOption?.value ?? ''}
                      onChange={(e) => {
                        setNavField(e.target.value);
                        setNavSpecialty('');
                      }}
                    >
                      {fieldOptions(options.fields)}
                    </select>
                  </label>
                  <label>
                    {c.specialty}
                    <select
                      value={navSpecialtyOption?.value ?? ''}
                      disabled={!navFieldOption}
                      onChange={(e) => setNavSpecialty(e.target.value)}
                    >
                      <option value="">{navFieldOption ? c.chooseSpecialty : c.optional}</option>
                      {navFieldOption?.specialties.map((s) => (
                        <option key={s.value} value={s.value}>
                          {say(s)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label hidden={!askExperience}>
                    {c.experience}
                    <select
                      value={experienceOption?.value ?? ''}
                      onChange={(e) => setExperience(e.target.value)}
                    >
                      {options.experience.map((x) => (
                        <option key={x.value} value={x.value}>
                          {say(x)}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <div hidden={step !== 2}>
                <div className="goals">
                  {options.goal.map((g) => (
                    <label key={g.value}>
                      <input
                        type="checkbox"
                        name="goal"
                        value={g.value}
                        checked={goalOptions.includes(g)}
                        onChange={(e) =>
                          setGoals((prev) =>
                            e.target.checked
                              ? [...prev, g.value]
                              : prev.filter((x) => !findOption([g], x))
                          )
                        }
                      />
                      {say(g)}
                    </label>
                  ))}
                </div>
              </div>
              <div className="step-buttons">
                <button
                  type="button"
                  className="btn light"
                  hidden={step === 0}
                  onClick={() => goTo(Math.max(0, step - 1))}
                >
                  {c.back}
                </button>
                <button type="button" className="btn" onClick={onNext}>
                  {`${step === 2 ? c.recommend : c.next} ${arrow}`}
                </button>
              </div>
              <div className="result" aria-live="polite" ref={careerResultRef}>
                {needGoal && (
                  <>
                    <h3>{c.needGoal}</h3>
                    <p className="note">{c.needGoalNote}</p>
                  </>
                )}
                <NetworkAnswer
                  engine="career"
                  answers={careerAnswers}
                  network={network}
                  isError={isError}
                />
              </div>
            </div>
          </div>

          <div
            className="discovery-panel"
            id="specialtyPanel"
            role="tabpanel"
            aria-labelledby="specialtyTab"
            hidden={tab !== 1}
          >
            <div className="formbox">
              <div className="formgrid">
                <label>
                  {c.field}
                  <select
                    ref={fieldRef}
                    value={fieldOption?.value ?? ''}
                    onChange={(e) => {
                      setField(e.target.value);
                      setSpecialty('');
                      setSpecialtyAnswers(null);
                    }}
                  >
                    {fieldOptions(specialtyFields)}
                  </select>
                </label>
                <label>
                  {c.specialty}
                  <select
                    value={specialtyOption?.value ?? ''}
                    disabled={!fieldOption}
                    onChange={(e) => {
                      setSpecialty(e.target.value);
                      setSpecialtyAnswers(null);
                    }}
                  >
                    <option value="">{fieldOption ? c.chooseSpecialty : c.fieldFirst}</option>
                    {fieldOption?.specialties.map((s) => (
                      <option key={s.value} value={s.value}>
                        {say(s)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <button
                type="button"
                className="btn"
                style={{ marginTop: '22px' }}
                onClick={onShowResult}
              >
                {`${c.showResult} ${arrow}`}
              </button>
              <div className="result" aria-live="polite" ref={specialtyResultRef}>
                <NetworkAnswer
                  engine="specialty"
                  answers={specialtyAnswers}
                  network={network}
                  isError={isError}
                />
              </div>
            </div>
          </div>

          <div id="programs">
            <ProgramCatalog filters={filters} onChange={setFilters} coursesOnly />
          </div>
        </Reveal>
      </section>
    </UoPage>
  );
}
