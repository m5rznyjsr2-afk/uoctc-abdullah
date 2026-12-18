import { useMemo, useState } from 'react';
import { Link } from '@salla.sa/twilight-theme-engine/common';
import type { Product } from '@salla.sa/twilight-theme-engine/types';
import { taxonomy, type Field } from '../data/site';
import { fill, forwardArrow, useCopy, useTaxonomyNames, useUoLocale } from '../i18n';
import {
  LANGUAGE_TAGS,
  TYPE_TAGS,
  categorySources,
  fieldRestSources,
  programSources,
  restOfField,
  tagFrom,
  usePrograms,
  useStoreCatalogMap,
} from '../storeCatalog';

export interface CatalogFilters {
  /** Taxonomy index as a string, or '' for every field. */
  field: string;
  specialty: string;
  language: string;
  type: string;
}

export const EMPTY_FILTERS: CatalogFilters = { field: '', specialty: '', language: '', type: '' };

/** Programs shown at first, and added by «عرض المزيد». */
const PAGE_SIZE = 20;

/**
 * The catalog's own words. Program names come from the store and are shown as the store has
 * them; the names of fields, specialties and tags are the theme's, in the page's language.
 */
interface CatalogCopy {
  field: string;
  chooseField: string;
  specialty: string;
  allSpecialties: string;
  language: string;
  allLanguages: string;
  type: string;
  allPrograms: string;
  reset: string;
  /** With `{{field}}`, filled through `fill`. */
  fieldPrograms: string;
  /** With `{{field}}`. */
  otherPrograms: string;
  more: string;
  loading: string;
  failed: string;
  /** The store has no «الدورات التدريبية» category: nothing to list, and nothing failed. */
  unavailable: string;
  details: string;
  none: string;
  /** The names of LANGUAGE_TAGS, in their order. */
  languageTags: string[];
  /** The names of TYPE_TAGS, in their order. */
  typeTags: string[];
}

/** What the program list shows. */
export type CatalogState = 'loading' | 'error' | 'unavailable' | 'ready';

/**
 * The program list's state. A store without the «الدورات التدريبية» category has no programs to
 * list: it gets a calm message, and the failure text stays for a request that failed.
 */
export function catalogState(status: {
  loading: boolean;
  failed: boolean;
  /** The store has the «الدورات التدريبية» category. */
  listed: boolean;
}): CatalogState {
  if (status.loading) return 'loading';
  if (status.failed) return 'error';
  return status.listed ? 'ready' : 'unavailable';
}

/** A specialty's name in the page's language, from its store name; '' when none is chosen. */
function specialtyShown(names: Field[], field: number | null, specialty: string): string {
  if (field === null || !specialty) return specialty;
  const at = taxonomy[field]?.specialties.indexOf(specialty) ?? -1;
  return names[field]?.specialties[at] ?? specialty;
}

interface ProgramCatalogProps {
  filters: CatalogFilters;
  onChange: (filters: CatalogFilters) => void;
  /**
   * «جميع البرامج» lists courses only: without a field, the programs of the store's
   * «الشهادات الاحترافية» are left out. A field or specialty lists both.
   */
  coursesOnly?: boolean;
}

/**
 * The program list of «التدريب والتطوير»: the store's programs, filtered by field and specialty
 * (Salla categories) and, once the products carry the tags, by language and program type.
 */
export function ProgramCatalog({
  filters,
  onChange,
  coursesOnly = false,
}: ProgramCatalogProps) {
  const { map, isPending: mapPending, isError: mapError } = useStoreCatalogMap();
  const fieldIndex = filters.field === '' ? null : Number(filters.field);
  const sources = map ? programSources(map, fieldIndex, filters.specialty) : null;
  const programs = usePrograms(sources);
  // After a specialty's own programs, the rest of its field.
  const restSources = map ? fieldRestSources(map, fieldIndex, filters.specialty) : null;
  const fieldPrograms = usePrograms(restSources);
  // The language and type boxes appear once at least one program carries such a tag.
  const allPrograms = usePrograms(map ? programSources(map, null, '') : null);
  const showLanguage = allPrograms.items.some((p) => tagFrom(p, LANGUAGE_TAGS));
  const showType = allPrograms.items.some((p) => tagFrom(p, TYPE_TAGS));

  // Without a field, the certificates stay out of «جميع البرامج».
  const leaveOutId = coursesOnly && fieldIndex === null ? map?.certificates : undefined;
  const leaveOut = useMemo(() => categorySources(leaveOutId), [leaveOutId]);
  const certificates = usePrograms(leaveOut);
  const certificateIds = useMemo(
    () => new Set(leaveOut ? certificates.items.map((p) => String(p.id)) : []),
    [leaveOut, certificates.items]
  );

  const matches = (p: Product) =>
    !certificateIds.has(String(p.id)) &&
    (!filters.language || tagFrom(p, LANGUAGE_TAGS) === filters.language) &&
    (!filters.type || tagFrom(p, TYPE_TAGS) === filters.type);
  const shown = programs.items.filter(matches);
  const others = fieldPrograms.isError
    ? []
    : restOfField(programs.items, fieldPrograms.items).filter(matches);
  // The filters keep the store's Arabic names; the boxes and lines show the page's language.
  const names = useTaxonomyNames();
  const fieldName = fieldIndex === null ? '' : (names[fieldIndex]?.name ?? '');
  const specialtyName = specialtyShown(names, fieldIndex, filters.specialty);
  const set = (patch: Partial<CatalogFilters>) => onChange({ ...filters, ...patch });
  const c = useCopy<CatalogCopy>('uoctc.catalog');

  // «عرض المزيد» adds programs; a new choice of filters starts again from the first ones.
  const filterKey = [filters.field, filters.specialty, filters.language, filters.type].join('|');
  const [more, setMore] = useState({ key: filterKey, limit: PAGE_SIZE });
  const limit = more.key === filterKey ? more.limit : PAGE_SIZE;

  const noMatch = sources !== null && sources.ids.length === 0;
  // A failed certificates list only means they are not left out.
  const loading =
    (!noMatch && (mapPending || programs.isPending)) ||
    (restSources !== null && fieldPrograms.isPending) ||
    (leaveOut !== null && certificates.isPending);
  const state = catalogState({
    loading,
    failed: mapError || programs.isError,
    listed: Boolean(map),
  });
  // One «عرض المزيد» for both lists: the specialty's programs first, then the field's.
  const listed = [...shown, ...others];
  const visible = listed.slice(0, limit);
  const visibleOwn = visible.slice(0, shown.length);
  const visibleRest = visible.slice(visibleOwn.length);
  const onlyRest = state === 'ready' && !visibleOwn.length && visibleRest.length > 0;

  return (
    <div className="catalog-area">
      <div className={`program-tools${showLanguage || showType ? '' : ' uo-program-tools--two'}`}>
        {/* Field and specialty names are long: on phones each box takes the whole row. */}
        <label className="uo-program-tools__wide">
          {c.field}
          <select
            value={filters.field}
            onChange={(e) => set({ field: e.target.value, specialty: '' })}
          >
            <option value="">{c.chooseField}</option>
            {taxonomy.map((f, i) => (
              <option key={f.name} value={String(i)}>
                {names[i]?.name ?? f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="uo-program-tools__wide">
          {c.specialty}
          <select
            value={filters.specialty}
            disabled={fieldIndex === null}
            onChange={(e) => set({ specialty: e.target.value })}
          >
            <option value="">{c.allSpecialties}</option>
            {fieldIndex !== null &&
              taxonomy[fieldIndex]?.specialties.map((s, j) => (
                <option key={s} value={s}>
                  {names[fieldIndex]?.specialties[j] ?? s}
                </option>
              ))}
          </select>
        </label>
        {showLanguage && (
          <label>
            {c.language}
            <select value={filters.language} onChange={(e) => set({ language: e.target.value })}>
              <option value="">{c.allLanguages}</option>
              {LANGUAGE_TAGS.map((l, i) => (
                <option key={l} value={l}>
                  {c.languageTags[i] ?? l}
                </option>
              ))}
            </select>
          </label>
        )}
        {showType && (
          <label>
            {c.type}
            <select value={filters.type} onChange={(e) => set({ type: e.target.value })}>
              <option value="">{c.allPrograms}</option>
              {TYPE_TAGS.map((t, i) => (
                <option key={t} value={t}>
                  {c.typeTags[i] ?? t}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="catalog-meta">
        <span aria-live="polite">{specialtyName || fieldName || c.allPrograms}</span>
        <button type="button" className="catalog-reset" onClick={() => onChange(EMPTY_FILTERS)}>
          {c.reset}
        </button>
      </div>
      {!onlyRest && (
        <ProgramList programs={visibleOwn} state={state} />
      )}
      {state === 'ready' && visibleRest.length > 0 && (
        <>
          <h3 className="catalog-subhead">
            {fill(onlyRest ? c.fieldPrograms : c.otherPrograms, { field: fieldName })}
          </h3>
          <ProgramList programs={visibleRest} state="ready" />
        </>
      )}
      {state === 'ready' && listed.length > limit && (
        <div className="catalog-more">
          <button
            type="button"
            className="btn light"
            onClick={() => setMore({ key: filterKey, limit: limit + PAGE_SIZE })}
          >
            {c.more}
          </button>
        </div>
      )}
    </div>
  );
}

interface ProgramListProps {
  programs: Product[];
  state: CatalogState;
}

function programNote(p: Product): string {
  return [tagFrom(p, LANGUAGE_TAGS), tagFrom(p, TYPE_TAGS)].filter(Boolean).join(' ');
}

function ProgramList({ programs, state }: ProgramListProps) {
  const c = useCopy<CatalogCopy>('uoctc.catalog');
  const arrow = forwardArrow(useUoLocale());
  return (
    <div className="catalog-list" aria-live="polite" aria-busy={state === 'loading'}>
      {state === 'loading' ? (
        <div className="catalog-state">
          <p>{c.loading}</p>
        </div>
      ) : state === 'error' ? (
        <div className="catalog-state">
          <p>{c.failed}</p>
        </div>
      ) : state === 'unavailable' ? (
        <div className="catalog-state">
          <p>{c.unavailable}</p>
        </div>
      ) : programs.length ? (
        programs.map((p) => {
          const note = programNote(p);
          return (
            <article className="program-row" key={p.id}>
              <div>
                <h3>{p.name}</h3>
                {note && <p className="note">{note}</p>}
              </div>
              <Link to={p.url} className="btn">
                {`${c.details} ${arrow}`}
              </Link>
            </article>
          );
        })
      ) : (
        <div className="catalog-state">
          <p>{c.none}</p>
        </div>
      )}
    </div>
  );
}
