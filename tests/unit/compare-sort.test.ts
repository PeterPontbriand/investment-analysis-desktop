import { describe, expect, it } from 'vitest';
import { nextSort } from '../../src/views/tableSort.ts';
import {
  sameSortKey,
  sortedRows,
  type CompareRow,
  type SortKey,
} from '../../src/views/compareModel.ts';

const rsi: SortKey = { kind: 'column', group: 0, key: 'rsi' };
const ticker: SortKey = { kind: 'ticker' };

function row(name: string, value: number | null, outcome = 'completed') {
  return {
    ticker: name,
    entries: [
      {
        run: {
          outcome,
          headline:
            value === null
              ? null
              : { cells: [{ key: 'rsi', kind: 'number', value }] },
        },
      },
    ],
  } as unknown as CompareRow;
}

const rows = [row('B', 40), row('A', null, 'unavailable'), row('C', 9)];
const order = ['completed', 'unavailable'];
const text = (a: string, b: string) => a.localeCompare(b);
const names = (sorted: CompareRow[]) => sorted.map((r) => r.ticker);

describe('sorting the refresh comparison', () => {
  it('keeps the engine order when no sort is set', () => {
    expect(names(sortedRows(rows, null, order, text))).toEqual(['B', 'A', 'C']);
  });

  it('orders numbers by value, not as text, with missing values last', () => {
    const up = { key: rsi, direction: 'ascending' as const };
    expect(names(sortedRows(rows, up, order, text))).toEqual(['C', 'B', 'A']);
    const down = { key: rsi, direction: 'descending' as const };
    expect(names(sortedRows(rows, down, order, text))).toEqual(['B', 'C', 'A']);
  });

  it('orders by ticker and by the engine order of outcomes', () => {
    const byTicker = { key: ticker, direction: 'descending' as const };
    expect(names(sortedRows(rows, byTicker, order, text))).toEqual([
      'C',
      'B',
      'A',
    ]);
    const byOutcome = {
      key: { kind: 'outcome', group: 0 } as SortKey,
      direction: 'descending' as const,
    };
    expect(names(sortedRows(rows, byOutcome, order, text))[0]).toBe('A');
  });

  it('reverses the direction on a repeated activation and never returns to the engine order', () => {
    const first = nextSort(null, rsi, sameSortKey);
    expect(first?.direction).toBe('ascending');
    const second = nextSort(first, rsi, sameSortKey);
    expect(second?.direction).toBe('descending');
    expect(nextSort(second, rsi, sameSortKey)?.direction).toBe('ascending');
    expect(nextSort(second, ticker, sameSortKey)?.direction).toBe('ascending');
  });
});
