import { describe, expect, it } from 'vitest';
import {
  calendarDay,
  priceGroups,
  priceKey,
  priceRequests,
  summaryStamp,
} from '../../src/api/prices.ts';
import { formatInstantTime, formatPriceNumber } from '../../src/i18n/format.ts';

type Entries = Parameters<typeof priceGroups>[0];

// The groups read only the ticker and the As of value of an entry.
const entry = (ticker: string, asOf: string | null) =>
  ({
    ticker,
    selection: { method_id: 'sma_crossover', as_of: asOf, use_cache: true },
  }) as unknown as Entries[number];

describe('the price number (D655)', () => {
  it('shows 2 to 4 decimal places in the locale separators', () => {
    expect(formatPriceNumber('en', 48.1)).toBe('48.10');
    expect(formatPriceNumber('en', 48.12345)).toBe('48.1235');
    expect(formatPriceNumber('en', 1234.5)).toBe('1,234.50');
    expect(formatPriceNumber('de', 1234.5)).toBe('1.234,50');
  });
});

describe('the calendar day of a stored As of value (D654)', () => {
  it('keeps the first ten characters of a date or an instant', () => {
    expect(calendarDay('2026-10-30')).toBe('2026-10-30');
    expect(calendarDay('2026-10-30T18:02:00+00:00')).toBe('2026-10-30');
    expect(priceKey('2026-10-30T18:02:00+00:00', 'ZED')).toBe('2026-10-30|ZED');
    expect(priceKey(null, 'ZED')).toBe('current|ZED');
  });
});

describe('the request groups (D660)', () => {
  it('makes one current group and one group for each distinct day', () => {
    const groups = priceGroups([
      entry('ACME', '2025-12-31'),
      entry('ZED', null),
      entry('ACME', null),
      entry('ZED', '2026-10-30T18:02:00+00:00'),
      entry('DIVI', '2025-12-31'),
      entry('ZED', null),
    ]);
    expect(groups).toEqual([
      { asOf: null, tickers: ['ZED', 'ACME'] },
      { asOf: '2025-12-31', tickers: ['ACME', 'DIVI'] },
      { asOf: '2026-10-30', tickers: ['ZED'] },
    ]);
  });

  it('sends the distinct tickers of 120 entries in 3 requests of at most 50', () => {
    const entries = Array.from({ length: 120 }, (_unused, index) =>
      entry(`T${index}`, null),
    );
    const requests = priceRequests(priceGroups(entries));
    expect(requests.map((request) => request.tickers.length)).toEqual([
      50, 50, 20,
    ]);
    expect(requests.flatMap((request) => request.tickers)).toEqual(
      entries.map((item) => item.ticker),
    );
  });

  it('splits each group on its own', () => {
    const entries = [
      ...Array.from({ length: 51 }, (_unused, index) =>
        entry(`T${index}`, '2026-01-02'),
      ),
      entry('ONE', null),
    ];
    expect(
      priceRequests(priceGroups(entries)).map((request) => [
        request.asOf,
        request.tickers.length,
      ]),
    ).toEqual([
      [null, 1],
      ['2026-01-02', 50],
      ['2026-01-02', 1],
    ]);
  });

  it('has no request for no entries', () => {
    expect(priceRequests(priceGroups([]))).toEqual([]);
  });
});

describe('the summary time (D662)', () => {
  const now = new Date(2026, 11, 22, 16, 0);
  const local = (day: number, hours: number, minutes: number) =>
    new Date(2026, 11, day, hours, minutes).toISOString();

  it('is the oldest retrieval time, with no date on the same day', () => {
    const stamp = summaryStamp(
      [local(22, 10, 45), local(22, 10, 42), local(22, 11, 0)],
      now,
    );
    expect(stamp).toEqual({ instant: local(22, 10, 42), withDate: false });
    expect(formatInstantTime('en', stamp?.instant ?? '')).toMatch(/10:42/);
  });

  it('adds the date when a price is from another day', () => {
    expect(summaryStamp([local(22, 10, 45), local(21, 22, 5)], now)).toEqual({
      instant: local(21, 22, 5),
      withDate: true,
    });
  });

  it('has no line for no prices', () => {
    expect(summaryStamp([], now)).toBeNull();
  });
});
