import { createFileRoute } from '@tanstack/react-router';
import { ResourcesPage } from '../components/uoctc/pages/ResourcesPage';
import { uoTitle } from '../components/uoctc/i18n';

/** «المعرفة والموارد». */
export const Route = createFileRoute('/{-$locale}/resources')({
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.resources.page.title') }],
  }),
  component: ResourcesPage,
});
