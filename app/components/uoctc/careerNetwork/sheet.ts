import { parseCsv } from './csv';
import { buildLinkedNetwork, LINKED_TABS, type LinkedTabKey } from './linkedSheet';
import { buildNetwork, NETWORK_TABS, type CareerNetwork, type TabKey } from './model';

/*
 * The network's sheet is read straight from Google: each tab's CSV export, which Google serves
 * to any site when the file is shared as «أي شخص لديه الرابط: عارض». The site keeps nothing of
 * it; a visitor's browser reads the current version.
 */

/** «قاعدة بيانات شبكة الإرشاد المهني» in the merchant's Drive. */
export const DEFAULT_SHEET_ID = '1qY4S73PyiZK4OaxUoE-CcSfLjZulpxH9wlk4SCK1jEU';

/** The sheet's id from the theme setting: the id itself or the sheet's address. */
export function sheetIdFrom(setting: unknown): string | undefined {
  if (typeof setting !== 'string') return undefined;
  const text = setting.trim();
  const fromUrl = /\/spreadsheets\/d\/([A-Za-z0-9_-]{20,})/.exec(text)?.[1];
  if (fromUrl) return fromUrl;
  return /^[A-Za-z0-9_-]{20,}$/.test(text) ? text : undefined;
}

export function csvUrl(sheetId: string, gid: number): string {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;
}

/**
 * The sheet could not be read: not shared by link, removed, or no connection; or, for a visitor,
 * some of its tabs could not be read (`incomplete`, with their titles in `tabs`).
 */
export class SheetReadError extends Error {
  constructor(
    readonly kind: 'unreachable' | 'not-shared' | 'http' | 'incomplete',
    readonly status?: number,
    readonly tabs: string[] = []
  ) {
    super(`career network sheet: ${kind}${status ? ` ${status}` : ''}${tabs.length ? ` (${tabs.join(', ')})` : ''}`);
    this.name = 'SheetReadError';
  }
}

async function fetchTab(sheetId: string, gid: number, signal?: AbortSignal): Promise<string[][]> {
  let response: Response;
  try {
    response = await fetch(csvUrl(sheetId, gid), { signal, credentials: 'omit', cache: 'no-store' });
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw error;
    // A file that is not shared answers with Google's sign-in page, which the browser blocks.
    throw new SheetReadError('unreachable');
  }
  if (!response.ok) throw new SheetReadError('http', response.status);
  const text = await response.text();
  const type = response.headers.get('content-type') ?? '';
  if (type.includes('text/html') || /^\s*<(!doctype|html)/i.test(text))
    throw new SheetReadError('not-shared');
  return parseCsv(text);
}

/** Every tab of a list, read at once; a tab that fails is left out. */
async function fetchTabs<K extends string>(
  sheetId: string,
  tabs: Record<K, { gid: number }>,
  signal?: AbortSignal
) {
  const keys = Object.keys(tabs) as K[];
  const results = await Promise.allSettled(keys.map((key) => fetchTab(sheetId, tabs[key].gid, signal)));
  const tables: Partial<Record<K, string[][]>> = {};
  const failures: unknown[] = [];
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') tables[keys[i]] = r.value;
    else failures.push(r.reason);
  });
  return { tables, failures, read: results.length - failures.length };
}

/**
 * Every tab of the network in its first form (`NETWORK_TABS`). A tab that fails is left out (the
 * model lists it as a problem); when none can be read, the error is thrown.
 */
export async function fetchNetworkTables(
  sheetId: string,
  signal?: AbortSignal
): Promise<Partial<Record<TabKey, string[][]>>> {
  const { tables, failures, read } = await fetchTabs(sheetId, NETWORK_TABS, signal);
  if (!read) throw failures[0];
  return tables;
}

/** Google's answer to a tab id the file does not have. */
const isMissingTab = (error: unknown) =>
  error instanceof SheetReadError && error.kind === 'http' && error.status === 400;

/**
 * Every tab of the network in its linked form (`LINKED_TABS`), or `undefined` when the sheet has
 * none of them: Google's export answers a tab id the file lacks with 400, which a browser can read,
 * so a sheet whose every linked id answers so is still in its first form. A tab that fails is left
 * out; when none can be read for another reason, the error is thrown.
 */
export async function fetchLinkedTables(
  sheetId: string,
  signal?: AbortSignal
): Promise<Partial<Record<LinkedTabKey, string[][]>> | undefined> {
  const { tables, failures, read } = await fetchTabs(sheetId, LINKED_TABS, signal);
  if (read) return tables;
  if (failures.every(isMissingTab)) return undefined;
  throw failures[0];
}

export interface ReadOptions {
  signal?: AbortSignal;
  /**
   * Build the network from the tabs that could be read and list the others as problems: the
   * merchant's preview, which must show what is wrong. Otherwise (the visitor's finders) a tab
   * that cannot be read fails the whole read, so no advice is ever built from part of the sheet:
   * a missing link tab would drop every certificate of a recommendation without a word.
   */
  partial?: boolean;
}

/** Fails unless every tab of the list was read. */
function requireEveryTab<K extends string>(
  tabs: Record<K, { title: string }>,
  tables: Partial<Record<K, string[][]>>
): void {
  const unread = (Object.keys(tabs) as K[]).filter((key) => !tables[key]).map((key) => tabs[key].title);
  if (unread.length) throw new SheetReadError('incomplete', undefined, unread);
}

/** The network from the sheet, in whichever form it is: linked tabs first, the first form else. */
export async function fetchCareerNetwork(
  sheetId: string,
  { signal, partial = false }: ReadOptions = {}
): Promise<CareerNetwork> {
  const linked = await fetchLinkedTables(sheetId, signal);
  if (linked) {
    if (!partial) requireEveryTab(LINKED_TABS, linked);
    return buildLinkedNetwork(linked);
  }
  const tables = await fetchNetworkTables(sheetId, signal);
  if (!partial) requireEveryTab(NETWORK_TABS, tables);
  return buildNetwork(tables);
}
