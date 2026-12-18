import { createFileRoute } from '@tanstack/react-router';
import { BusinessPage } from '../components/uoctc/pages/BusinessPage';
import { uoTitle } from '../components/uoctc/i18n';

/** «حلول الأعمال». */
export const Route = createFileRoute('/{-$locale}/business')({
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.business.title') }],
  }),
  component: BusinessPage,
});
