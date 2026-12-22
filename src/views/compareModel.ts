import type { components } from '../api/schema.ts';
import {
  mergeLicenseClasses,
  mergeProviderIds,
  type LicenseClass,
} from '../composables/dataTerms.ts';
import { sortItems, type TableSort } from './tableSort.ts';

type Schemas = components['schemas'];
export type CompareDocument = Schemas['RunsCompareDocument'];
export type CompareRun = Schemas['CompareRunDocument'];
export type CompareRow = CompareDocument['rows'][number];
export type CompareCell = Schemas['CompareCellDocument'];

// A column the cells of a strategy group share.
export type GroupColumn = {
  key: string;
  label: string;
  term: string;
  // True when the column's cells are numbers, so its values and its header
  // align at the end of the cell.
  numeric: boolean;
};

// One strategy's group of columns (D160). The columns are the cells the group's
// runs carry, in order of first appearance; the group shows an outcome column
// only when one of its runs did not complete (D91).
export type Group = {
  index: number;
  methodId: string;
  columns: GroupColumn[];
  outcomeColumn: boolean;
  // The columns the group's value cells take (at least one, so a group whose
  // runs have no cells still has a place for its message).
  valueSpan: number;
  // All the columns the group takes, the outcome column included.
  span: number;
};

export function groupsOf(document: CompareDocument): Group[] {
  return document.strategies.map((strategy, index) => {
    const runs = document.rows.map((row) => row.entries[index]?.run ?? null);
    const seen = new Map<string, GroupColumn>();
    for (const run of runs)
      for (const cell of run?.headline?.cells ?? [])
        if (!seen.has(cell.key))
          seen.set(cell.key, {
            key: cell.key,
            label: cell.label,
            term: cell.term,
            numeric: cell.kind === 'number',
          });
    const outcomeColumn = runs.some(
      (run) => run !== null && run.outcome !== 'completed',
    );
    const valueSpan = Math.max(1, seen.size);
    return {
      index,
      methodId: strategy.method_id,
      columns: [...seen.values()],
      outcomeColumn,
      valueSpan,
      span: valueSpan + (outcomeColumn ? 1 : 0),
    };
  });
}

// The cell of a run under a column, when the run has one.
export function cellOf(run: CompareRun, key: string): CompareCell | undefined {
  return run.headline?.cells.find((cell) => cell.key === key);
}

// The outcomes with a nonzero count, in the order given (the engine's order
// of its outcome codes). Every count is the document's own.
export function outcomeCountsOf(
  document: CompareDocument,
  order: string[],
): { code: string; count: number }[] {
  const counts = document.outcome_counts as Record<string, number>;
  return order
    .filter((code) => (counts[code] ?? 0) > 0)
    .map((code) => ({ code, count: counts[code] ?? 0 }));
}

// What the comparison's rows are ordered by: the ticker, one value column of a
// strategy group, or a group's outcome column.
export type SortKey =
  | { kind: 'ticker' }
  | { kind: 'column'; group: number; key: string }
  | { kind: 'outcome'; group: number };

export type SortState = TableSort<SortKey>;

export function sameSortKey(a: SortKey, b: SortKey): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'column' && b.kind === 'column')
    return a.group === b.group && a.key === b.key;
  if (a.kind === 'outcome' && b.kind === 'outcome') return a.group === b.group;
  return true;
}

export function sortedRows(
  rows: CompareRow[],
  sort: SortState | null,
  outcomeOrder: string[],
  compareText: (a: string, b: string) => number,
): CompareRow[] {
  return sortItems(
    rows,
    sort,
    (row, key) => {
      if (key.kind === 'ticker') return row.ticker;
      const run = row.entries[key.group]?.run ?? null;
      if (run === null) return null;
      if (key.kind === 'outcome') {
        const position = outcomeOrder.indexOf(run.outcome);
        return position === -1 ? null : position;
      }
      return cellOf(run, key.key)?.value ?? null;
    },
    compareText,
  );
}

// The data terms of a comparison (D624, D628, D629): the classes of every cell
// on the screen, in the engine's order, and the providers its runs used.
export function compareDataTerms(document: CompareDocument): {
  classes: LicenseClass[];
  providers: string[];
} {
  const runs = document.rows.flatMap((row) =>
    row.entries.flatMap((entry) => (entry.run === null ? [] : [entry.run])),
  );
  return {
    classes: mergeLicenseClasses(
      ...runs.flatMap((run) =>
        (run.headline?.cells ?? []).map((cell) => cell.license_classes),
      ),
    ),
    providers: mergeProviderIds(...runs.map((run) => run.providers)),
  };
}

// Whether the runs of a comparison answer for more than one calendar day
// (D636). The engine gives each run's effective date as a date or an instant,
// so the first ten characters name the day. A run with no effective date takes
// no part, and one day or none gives no note.
export function mixesDataDates(document: CompareDocument): boolean {
  const days = new Set<string>();
  for (const row of document.rows)
    for (const entry of row.entries) {
      const effective = entry.run?.effective_as_of ?? null;
      if (effective !== null) days.add(effective.slice(0, 10));
    }
  return days.size > 1;
}
