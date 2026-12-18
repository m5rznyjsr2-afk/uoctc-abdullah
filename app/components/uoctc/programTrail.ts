import type { Page } from '@salla.sa/twilight-theme-engine/types';
import { isTrainingCategoryName } from './storeCatalog';

/**
 * A program's trail leads back to the training page. Salla puts one of the program's
 * categories there (PMP shows «القانون»), not the field the visitor chose. `trainingName` is
 * the menu's name for the training page in the page's language (`uoctc.nav.training`).
 */
export function programTrail(page: Page, trainingName: string): Page {
  const crumbs = page.breadcrumbs;
  if (crumbs?.length !== 3 || !isTrainingCategoryName(crumbs[1].name)) return page;
  return {
    ...page,
    breadcrumbs: [crumbs[0], { name: trainingName, url: '/training' }, crumbs[2]],
  };
}
