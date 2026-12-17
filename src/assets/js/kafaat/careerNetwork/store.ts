import {
  categoryIds, choiceCategories, mapStoreCatalog, NO_HIDDEN, loadCategories, loadPrograms,
  type StoreChoice, type Category, type Product
} from '../storeCatalog';
import { safeUrl } from './dom';

export function showableProduct(p: Product | undefined): p is Product {
  return !!p && safeUrl(p.url) && p.is_available !== false && p.status !== 'hidden';
}

interface ChoicePrograms {
  level: 'specialty' | 'field';
  category?: Category;
  programs: Product[];
}

/**
 * A recommendation lists at most three additional programs for its specialty. Fall back
 * to the field only for an empty specialty; in case of a load failure retain its category link.
 */
export async function choicePrograms(
  choice: StoreChoice, shown: readonly number[]
): Promise<ChoicePrograms | undefined> {
  const tree = await loadCategories();
  const found = choiceCategories(tree, choice);
  const hidden = mapStoreCatalog(tree)?.hidden ?? NO_HIDDEN;
  for (const level of ['specialty', 'field'] as const) {
    const categories = found[level];
    if (!categories.length) continue;
    const category = categories.find(c => safeUrl(c.url));
    try {
      const programs = (await loadPrograms({ ids: categoryIds(categories), hidden })).filter(showableProduct);
      if (programs.length) return {
        level, category,
        programs: programs.filter(p => !shown.includes(Number(p.id))).slice(0, 3)
      };
    } catch {
      return { level, category, programs: [] };
    }
  }
}
