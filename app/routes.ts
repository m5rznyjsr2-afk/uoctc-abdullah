import { route, type VirtualRouteNode } from '@tanstack/virtual-file-routes';

// Add or replace routes here, e.g. `route('/faq', 'faq.tsx')` from '@tanstack/virtual-file-routes'.
// The UOCTC pages from the approved prototype.
export const routes: VirtualRouteNode[] = [
  route('/about', 'about.tsx'),
  route('/training', 'training.tsx'),
  route('/certifications', 'certifications.tsx'),
  route('/professional', 'professional.tsx'),
  route('/business', 'business.tsx'),
  route('/resources', 'resources.tsx'),
  route('/learning', 'learning.tsx'),
  // «شبكة الإرشاد المهني»: the merchant's preview, not linked from the site.
  route('/career-network-preview', 'career-network-preview.tsx'),
];
