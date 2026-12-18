import { createFileRoute } from '@tanstack/react-router';
import { ProfessionalPage } from '../components/uoctc/pages/ProfessionalPage';
import { SERVICES_CATEGORY, prefetchCategory } from '../components/uoctc/storeCatalog';
import { uoTitle } from '../components/uoctc/i18n';

/** «الخدمات المهنية»: the store's career services for individuals. */
export const Route = createFileRoute('/{-$locale}/professional')({
  loader: () => prefetchCategory(SERVICES_CATEGORY),
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.professional.title') }],
  }),
  component: ProfessionalPage,
});
