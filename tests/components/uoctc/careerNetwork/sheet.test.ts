import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

/** A linked tab's title in the live sheet, where it sits beside the flat tabs. */
const v6 = (title: string) => `${title} (v6)`;

vi.mock('@salla.sa/twilight-theme-engine/api/category', () => ({ category: { queries: {} } }));
vi.mock('@salla.sa/twilight-theme-engine/api/product', () => ({
  product: { list: vi.fn() },
  parseNextPageToken: () => ({}),
}));
vi.mock('@salla.sa/twilight-theme-engine/tanstack', () => ({ getTwilightContext: vi.fn() }));
vi.mock('@salla.sa/twilight-theme-engine/hooks/useTheme', () => ({ useTheme: () => ({ settings: {} }) }));

const {
  csvUrl,
  DEFAULT_SHEET_ID,
  fetchCareerNetwork,
  fetchLinkedTables,
  fetchNetworkTables,
  SheetReadError,
  sheetIdFrom,
} = await import('../../../../app/components/uoctc/careerNetwork/sheet');
const { careerNetworkQuery } = await import('../../../../app/components/uoctc/careerNetwork/useCareerNetwork');
type CareerNetwork = import('../../../../app/components/uoctc/careerNetwork/model').CareerNetwork;

const ID = DEFAULT_SHEET_ID;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sheetIdFrom', () => {
  it('takes the id from the address the merchant pastes, or the id itself', () => {
    expect(sheetIdFrom(`https://docs.google.com/spreadsheets/d/${ID}/edit?gid=108#gid=108`)).toBe(ID);
    expect(sheetIdFrom(`  ${ID}  `)).toBe(ID);
  });

  it('refuses anything else', () => {
    expect(sheetIdFrom('')).toBeUndefined();
    expect(sheetIdFrom('ملف الشبكة')).toBeUndefined();
    expect(sheetIdFrom(undefined)).toBeUndefined();
    expect(sheetIdFrom(42)).toBeUndefined();
  });
});

describe('fetchNetworkTables', () => {
  const reply = (body: string, type = 'text/csv') =>
    new Response(body, { status: 200, headers: { 'content-type': type } });

  it('reads each tab by its fixed id, without cookies', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      reply(`h\r\n${new URL(url).searchParams.get('gid')}\r\n`)
    );
    vi.stubGlobal('fetch', fetchMock);
    const tables = await fetchNetworkTables(ID);
    expect(tables.recommendations).toEqual([['h'], ['108']]);
    expect(tables.points).toEqual([['h'], ['109']]);
    expect(tables.evidence).toEqual([['h'], ['111']]);
    expect(fetchMock).toHaveBeenCalledTimes(10);
    expect(fetchMock).toHaveBeenCalledWith(csvUrl(ID, 101), expect.objectContaining({ credentials: 'omit' }));
  });

  it('leaves out a tab that fails and keeps the others', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        url.endsWith('gid=107') ? new Response('', { status: 404 }) : reply('h\r\nv\r\n')
      )
    );
    const tables = await fetchNetworkTables(ID);
    expect(tables.certificates).toBeUndefined();
    expect(tables.skills).toEqual([['h'], ['v']]);
  });

  it("says the file is not shared when Google answers with a sign-in page", async () => {
    vi.stubGlobal('fetch', vi.fn(async () => reply('<!DOCTYPE html><html></html>', 'text/html')));
    await expect(fetchNetworkTables(ID)).rejects.toMatchObject({ kind: 'not-shared' });
  });

  it('says the file cannot be reached when every request fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch');
      })
    );
    const error = await fetchNetworkTables(ID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SheetReadError);
    expect(error).toMatchObject({ kind: 'unreachable' });
  });
});

describe('fetchCareerNetwork: the sheet in either form', () => {
  // The CSV Google sends for a tab, from the fixtures of both forms.
  const fixture = (gid: number) => {
    const dir = gid > 200 ? 'career-network-linked' : 'career-network';
    return readFileSync(resolve(process.cwd(), `tests/fixtures/${dir}/${gid}.csv`), 'utf8');
  };
  const csv = (gid: number) => new Response(fixture(gid), { status: 200, headers: { 'content-type': 'text/csv' } });
  // What Google answers for a tab id the file does not have (a browser can read it).
  const noSuchTab = () => new Response('<html></html>', { status: 400, headers: { 'content-type': 'text/html' } });
  const gidOf = (url: string) => Number(new URL(url).searchParams.get('gid'));

  it('reads the linked tabs, and only them, when the sheet has them', async () => {
    const fetchMock = vi.fn(async (url: string) => (gidOf(url) > 200 ? csv(gidOf(url)) : noSuchTab()));
    vi.stubGlobal('fetch', fetchMock);
    const network = await fetchCareerNetwork(ID);
    expect(network.recommendations).toHaveLength(282);
    expect(network.recommendations.reduce((n, r) => n + r.points.length, 0)).toBe(1068);
    expect(fetchMock.mock.calls.map(([url]) => gidOf(url)).sort()).toEqual([
      201, 202, 203, 204, 205, 206, 207, 208, 209, 210, 211, 212, 213, 214,
    ]);
  });

  it('reads the first form when every linked tab answers that the file has no such tab', async () => {
    const fetchMock = vi.fn(async (url: string) => (gidOf(url) > 200 ? noSuchTab() : csv(gidOf(url))));
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchLinkedTables(ID)).toBeUndefined();
    fetchMock.mockClear();
    const network = await fetchCareerNetwork(ID);
    expect(network.recommendations.reduce((n, r) => n + r.points.length, 0)).toBe(1063);
    expect(network.problems).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(24);
  });

  // A linked sheet whose «ربط الوظائف بالمهارات» (gid 207) is gone.
  const linkedWithout207 = () =>
    vi.fn(async (url: string) => (gidOf(url) > 200 && gidOf(url) !== 207 ? csv(gidOf(url)) : noSuchTab()));
  // A sheet in the first form whose «الشهادات» (gid 107) cannot be read.
  const firstFormWithout107 = () =>
    vi.fn(async (url: string) =>
      gidOf(url) > 200 ? noSuchTab() : gidOf(url) === 107 ? new Response('', { status: 503 }) : csv(gidOf(url))
    );

  it('refuses a linked sheet with a tab gone, naming it, rather than advise from the rest', async () => {
    const fetchMock = linkedWithout207();
    vi.stubGlobal('fetch', fetchMock);
    const error = await fetchCareerNetwork(ID).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SheetReadError);
    expect(error).toMatchObject({ kind: 'incomplete', tabs: [v6('ربط الوظائف بالمهارات')] });
    // Still the linked form: the first form is not tried.
    expect(fetchMock).toHaveBeenCalledTimes(14);
  });

  it('refuses a sheet in the first form with a tab unread', async () => {
    vi.stubGlobal('fetch', firstFormWithout107());
    await expect(fetchCareerNetwork(ID)).rejects.toMatchObject({ kind: 'incomplete', tabs: ['الشهادات'] });
  });

  it('builds from the tabs read for the preview, and says which is missing', async () => {
    vi.stubGlobal('fetch', linkedWithout207());
    const network = await fetchCareerNetwork(ID, { partial: true });
    expect(network.problems[0]).toEqual({
      level: 'error',
      tab: v6('ربط الوظائف بالمهارات'),
      message: 'لم تُقرأ ورقة «ربط الوظائف بالمهارات (v6)»، ولن يرى الزائر أي توصية حتى تُقرأ.',
    });
    expect(network.recommendations).toHaveLength(282);

    vi.stubGlobal('fetch', firstFormWithout107());
    const first = await fetchCareerNetwork(ID, { partial: true });
    expect(first.problems.map((p) => p.message)).toContain(
      'لم تُقرأ ورقة «الشهادات»، ولن يرى الزائر أي توصية حتى تُقرأ.'
    );
  });

  it("keeps the visitor's read and the preview's apart, the visitor's tried once more", async () => {
    vi.stubGlobal('fetch', linkedWithout207());
    const whole = careerNetworkQuery(ID);
    const partial = careerNetworkQuery(ID, { partial: true });
    expect(whole.queryKey).not.toEqual(partial.queryKey);
    expect(whole.retry).toBe(1);
    const run = (query: typeof whole) =>
      (query.queryFn as (context: { signal: AbortSignal }) => Promise<CareerNetwork>)({
        signal: new AbortController().signal,
      });
    await expect(run(whole)).rejects.toMatchObject({ kind: 'incomplete' });
    expect((await run(partial)).problems[0].tab).toBe(v6('ربط الوظائف بالمهارات'));
  });

  it('stops at an unshared or unreachable file instead of trying the first form', async () => {
    const fetchMock = vi.fn(async () => {
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);
    await expect(fetchCareerNetwork(ID)).rejects.toMatchObject({ kind: 'unreachable' });
    expect(fetchMock).toHaveBeenCalledTimes(14);

    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!DOCTYPE html><html></html>', { status: 200, headers: { 'content-type': 'text/html' } })));
    await expect(fetchCareerNetwork(ID)).rejects.toMatchObject({ kind: 'not-shared' });
  });
});
