import { createFileRoute } from '@tanstack/react-router';
import { CertificationsPage } from '../components/uoctc/pages/CertificationsPage';
import { CERTIFICATES_CATEGORY, prefetchCategory } from '../components/uoctc/storeCatalog';
import { uoTitle } from '../components/uoctc/i18n';

/** «الشهادات الاحترافية»: the store's certificate preparation programs. */
export const Route = createFileRoute('/{-$locale}/certifications')({
  loader: () => prefetchCategory(CERTIFICATES_CATEGORY),
  head: ({ params }) => ({
    meta: [{ title: uoTitle(params.locale, 'uoctc.certifications.page.title') }],
  }),
  component: CertificationsPage,
});
