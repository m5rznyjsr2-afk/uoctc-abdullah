import { createFileRoute } from '@tanstack/react-router';
import { CareerNetworkPreviewPage } from '../components/uoctc/pages/CareerNetworkPreviewPage';
import { uoTitle } from '../components/uoctc/i18n';

/**
 * The merchant's preview of «شبكة الإرشاد المهني»: drafts, notes on the sheet, and any result in
 * both languages. Not linked from the site, and kept out of search engines.
 */
export const Route = createFileRoute('/{-$locale}/career-network-preview')({
  head: ({ params }) => ({
    meta: [
      { title: uoTitle(params.locale, 'uoctc.network.preview.title') },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: CareerNetworkPreviewPage,
});
