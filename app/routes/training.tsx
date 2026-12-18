import { createFileRoute } from '@tanstack/react-router';
import { TrainingPage, type TrainingSearch } from '../components/uoctc/pages/TrainingPage';
import { prefetchPrograms } from '../components/uoctc/storeCatalog';
import { uoTitle } from '../components/uoctc/i18n';

const text = (value: unknown) => (typeof value === 'string' && value ? value : undefined);
// A number keeps the address plain (`field=3`); the router would quote a string ("3").
const index = (value: unknown) => {
  const n = typeof value === 'string' && value !== '' ? Number(value) : value;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : undefined;
};

/** «التدريب والتطوير»: the career-path and specialty finders, and the store's programs by field. */
export const Route = createFileRoute('/{-$locale}/training')({
  validateSearch: (search: Record<string, unknown>): TrainingSearch => ({
    mode: text(search.mode),
    field: index(search.field),
    specialty: text(search.specialty),
  }),
  loader: () => prefetchPrograms(),
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.training.title') }],
  }),
  component: TrainingRoute,
});

function TrainingRoute() {
  const search = Route.useSearch();
  return <TrainingPage search={search} />;
}
