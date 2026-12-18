import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseCsv } from '../../../../app/components/uoctc/careerNetwork/csv';
import { LINKED_TABS, type LinkedTabKey } from '../../../../app/components/uoctc/careerNetwork/linkedSheet';

/*
 * The network's sheet in its linked form, as the site reads it: one CSV per tab
 * (tests/fixtures/career-network-linked/<gid>.csv), written from the fifth linked workbook
 * («v5»), with its second row of column names for programs. The editor's name is left out of
 * the notes columns, which the site does not read.
 */

// Tests run from the theme's root.
const dir = resolve(process.cwd(), 'tests/fixtures/career-network-linked');

export type LinkedTables = Record<LinkedTabKey, string[][]>;

/** The linked tabs, each a fresh copy: the titles first, then the names for programs. */
export function linkedTables(): LinkedTables {
  const tables = {} as LinkedTables;
  for (const [key, { gid }] of Object.entries(LINKED_TABS) as [LinkedTabKey, { gid: number }][])
    tables[key] = parseCsv(readFileSync(resolve(dir, `${gid}.csv`), 'utf8'));
  return tables;
}

/** The index of a column in a linked tab, by its name for programs (the second row). */
export function columnOf(tables: LinkedTables, tab: LinkedTabKey, name: string): number {
  const index = tables[tab][1].indexOf(name);
  if (index < 0) throw new Error(`no column ${name} in ${tab}`);
  return index;
}

/** The data rows of a linked tab whose column has this value, with their sheet row. */
export function rowsWhere(tables: LinkedTables, tab: LinkedTabKey, name: string, value: string) {
  const index = columnOf(tables, tab, name);
  return tables[tab]
    .map((cells, i) => ({ cells, row: i + 1 }))
    .filter(({ cells, row }) => row > 2 && cells[index] === value);
}
