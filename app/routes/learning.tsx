import { createFileRoute } from '@tanstack/react-router';
import { LearningPage } from '../components/uoctc/pages/LearningPage';
import { uoTitle } from '../components/uoctc/i18n';

/** «منصة التعلم». */
export const Route = createFileRoute('/{-$locale}/learning')({
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.learning.title') }],
  }),
  component: LearningPage,
});
