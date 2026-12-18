import { createFileRoute } from '@tanstack/react-router';
import { AboutPage } from '../components/uoctc/pages/AboutPage';
import { uoTitle } from '../components/uoctc/i18n';

/** «تعرّف علينا». */
export const Route = createFileRoute('/{-$locale}/about')({
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.about.title') }],
  }),
  component: AboutPage,
});
