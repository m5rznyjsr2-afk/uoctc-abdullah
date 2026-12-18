import { useMemo } from 'react';
import { queryOptions, useQuery } from '@tanstack/react-query';
import { category } from '@salla.sa/twilight-theme-engine/api/category';
import { product } from '@salla.sa/twilight-theme-engine/api/product';
import { useTheme } from '@salla.sa/twilight-theme-engine/hooks/useTheme';
import type { Category, Product } from '@salla.sa/twilight-theme-engine/types';
import {
  categoryIds,
  choiceCategories,
  mapStoreCatalog,
  NO_HIDDEN,
  usePrograms,
  type ProgramSources,
  type StoreChoice,
} from '../storeCatalog';
import { DEFAULT_SHEET_ID, fetchCareerNetwork, sheetIdFrom } from './sheet';

/** The sheet's id: the theme setting «career_network_sheet», or the merchant's sheet. */
export function useNetworkSheetId(): string {
  const { settings } = useTheme();
  // The engine types the starter's settings only; this one is the theme's own (twilight.json).
  const values = (settings ?? {}) as unknown as Record<string, unknown>;
  return sheetIdFrom(values.career_network_sheet) ?? DEFAULT_SHEET_ID;
}

/**
 * The network's query. A whole read (the default) fails when any tab cannot be read, and is tried
 * once more; a `partial` read (the merchant's preview) keeps what it could read. Each is cached on
 * its own, so a visitor is never shown a network read in part.
 */
export function careerNetworkQuery(sheetId: string, { partial = false }: { partial?: boolean } = {}) {
  return queryOptions({
    queryKey: ['uoctc', 'career-network', sheetId, partial ? 'partial' : 'whole'],
    queryFn: ({ signal }) => fetchCareerNetwork(sheetId, { signal, partial }),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });
}

/**
 * The network, read in the browser once `enabled` (the training page waits until a finder is
 * opened). The server page does not wait for Google. `partial` is for the merchant's preview only.
 */
export function useCareerNetwork({
  enabled = true,
  partial = false,
}: { enabled?: boolean; partial?: boolean } = {}) {
  const sheetId = useNetworkSheetId();
  const query = useQuery({
    ...careerNetworkQuery(sheetId, { partial }),
    enabled: enabled && typeof window !== 'undefined',
  });
  return { ...query, network: query.data, sheetId };
}

const PER_REQUEST = 50;

async function listSelected(ids: number[], signal?: AbortSignal): Promise<Map<number, Product>> {
  const found = new Map<number, Product>();
  for (let i = 0; i < ids.length; i += PER_REQUEST) {
    const chunk = ids.slice(i, i + PER_REQUEST);
    const result = await product.list({
      source: 'selected',
      sourceValue: chunk,
      perPage: chunk.length,
      signal,
    });
    // List responses send the id as a numeric string.
    for (const p of result.items) found.set(Number(p.id), p);
  }
  return found;
}

/**
 * The store's products for these numbers. Salla leaves out a number it does not show (hidden,
 * deleted, or a mistake), so a missing entry means no button.
 */
export function useNetworkProducts(ids: number[]) {
  const sorted = useMemo(() => [...new Set(ids)].sort((a, b) => a - b), [ids]);
  return useQuery({
    queryKey: ['uoctc', 'network-products', sorted],
    queryFn: ({ signal }) => listSelected(sorted, signal),
    enabled: sorted.length > 0,
    staleTime: 5 * 60 * 1000,
  });
}

/** A product's button is shown only when Salla returned it, available, with its address. */
export function showableProduct(p: Product | undefined): p is Product {
  return !!p && !!p.url && p.is_available !== false && p.status !== 'hidden';
}

/** How many of a choice's store programs a result lists; its category's page shows them all. */
export const CHOICE_PROGRAMS = 3;

export interface ChoicePrograms {
  /** Whose programs these are: the specialty's own, or its field's when the specialty lists none. */
  level: 'specialty' | 'field';
  /** The store category to browse for the rest. */
  category?: Category;
  /** At most `CHOICE_PROGRAMS`, in the store's order, none the result shows already. */
  programs: Product[];
}

/**
 * The store's programs for a finder's choice, from its Salla categories: the specialty's own when
 * its category lists any, else its field's. A program the merchant files under a specialty's
 * category in Salla is listed in that specialty's results; the sheet needs no product number.
 * `shown`: the products the result shows already (its points' own and the consultation).
 *
 * Null until the store answers, and when neither category lists a program. When a list cannot be
 * read, the category is still linked, without programs.
 */
export function useChoicePrograms(
  choice: StoreChoice | null,
  shown: readonly number[]
): ChoicePrograms | null {
  const tree = useQuery({ ...category.queries.list(), enabled: choice !== null });
  const found = useMemo(
    () => (choice && tree.data ? choiceCategories(tree.data, choice) : null),
    [choice, tree.data]
  );
  const hidden = useMemo(
    () => (tree.data ? (mapStoreCatalog(tree.data)?.hidden ?? NO_HIDDEN) : NO_HIDDEN),
    [tree.data]
  );
  const ownSources = useMemo<ProgramSources | null>(
    () => (found?.specialty.length ? { ids: categoryIds(found.specialty), hidden } : null),
    [found, hidden]
  );
  const own = usePrograms(ownSources);
  // The field's programs are asked for only once the specialty's category has none to list.
  const ownEmpty =
    !ownSources || (!own.isPending && !own.isError && !own.items.some(showableProduct));
  const fieldSources = useMemo<ProgramSources | null>(
    () => (ownEmpty && found?.field.length ? { ids: categoryIds(found.field), hidden } : null),
    [ownEmpty, found, hidden]
  );
  const rest = usePrograms(fieldSources);

  return useMemo<ChoicePrograms | null>(() => {
    if (!found) return null;
    const skip = new Set(shown);
    const pick = (list: Product[]) =>
      list.filter((p) => !skip.has(Number(p.id))).slice(0, CHOICE_PROGRAMS);
    const linkOf = (list: Category[]) => list.find((c) => !!c.url);
    const ownListed = own.items.filter(showableProduct);
    if (ownSources && (ownListed.length || own.isError))
      return { level: 'specialty', category: linkOf(found.specialty), programs: pick(ownListed) };
    const restListed = rest.items.filter(showableProduct);
    if (fieldSources && (restListed.length || rest.isError))
      return { level: 'field', category: linkOf(found.field), programs: pick(restListed) };
    return null;
  }, [found, shown, ownSources, own.items, own.isError, fieldSources, rest.items, rest.isError]);
}
