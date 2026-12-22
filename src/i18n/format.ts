// Pure formatting of raw API values by the active locale. Nothing here
// computes a financial value: each function only presents the value it is
// given, in the unit the API document names for it.
import type { components } from '../api/schema.ts';

// A list in the separator style of the given locale (D28, D44).
export function formatList(locale: string, items: string[]): string {
  return new Intl.ListFormat(locale, { type: 'unit' }).format(items);
}

export type CellUnit = components['schemas']['CellUnit'];

function fixed(locale: string, value: number, digits: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

// A whole count, such as an entry count.
export function formatCount(locale: string, value: number): string {
  return new Intl.NumberFormat(locale).format(value);
}

// A percent value is the percentage itself: 18.4 is 18.4%.
export function formatPercent(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatPoints(locale: string, value: number): string {
  return fixed(locale, value, 1);
}

// The number of a multiple; the catalog supplies the suffix.
export function formatMultiple(
  locale: string,
  value: number,
  withSuffix: (formatted: string) => string,
): string {
  return withSuffix(fixed(locale, value, 1));
}

// A per-share value: with its currency as an ISO 4217 code, otherwise a plain
// number with two decimal places.
export function formatPerShare(
  locale: string,
  value: number,
  currency: string | null,
): string {
  if (currency === null) return fixed(locale, value, 2);
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    currencyDisplay: 'code',
  }).format(value);
}

// A number cell by its unit and currency.
export function formatCellNumber(
  locale: string,
  value: number,
  unit: CellUnit,
  currency: string | null,
  withMultipleSuffix: (formatted: string) => string,
): string {
  switch (unit) {
    case 'percent':
      return formatPercent(locale, value);
    case 'points':
      return formatPoints(locale, value);
    case 'multiple':
      return formatMultiple(locale, value, withMultipleSuffix);
    case 'per_share':
      return formatPerShare(locale, value, currency);
  }
}

const instantFormat: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
};

// An instant, in the user's time zone: a medium date with a short time.
export function formatInstant(locale: string, instant: string): string {
  return new Intl.DateTimeFormat(locale, instantFormat).format(
    new Date(instant),
  );
}

// The calendar date of an instant, in the user's time zone.
export function formatInstantDate(locale: string, instant: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(
    new Date(instant),
  );
}

const dateOnly = /^\d{4}-\d{2}-\d{2}$/;

// A date with no time of day (a period end, an as-of date), formatted in UTC so
// the day never shifts with the user's time zone. The value is a bare date or
// an instant (the engine serves a period end as a midnight-UTC instant): the
// date shown is its calendar date in UTC.
export function formatDate(locale: string, value: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(dateOnly.test(value) ? `${value}T00:00:00Z` : value));
}

// A value that is a date or an instant, such as an entry's as-of. Null is the
// caller's catalog text.
export function formatDateOrInstant(locale: string, value: string): string {
  return dateOnly.test(value)
    ? formatDate(locale, value)
    : formatInstant(locale, value);
}

// First and last completion times: the last alone, unless they differ by a
// minute or more, when they are shown as a range. A refresh that stored no run
// has neither, so its start time stands in (D518); null when it has none.
export function formatCompletion(
  locale: string,
  first: string | null,
  last: string | null,
  startedAt: string | null = null,
): string | null {
  if (first === null || last === null)
    return startedAt === null ? null : formatInstant(locale, startedAt);
  const start = new Date(first);
  const end = new Date(last);
  if (Math.abs(end.getTime() - start.getTime()) < 60_000)
    return formatInstant(locale, last);
  return new Intl.DateTimeFormat(locale, instantFormat).formatRange(start, end);
}

export type CellValueParts = {
  kind: 'number' | 'text';
  value: number | string | null;
  unit: CellUnit | null;
  currency: string | null;
};

// A headline cell's value as text, by its unit (D85); null when the cell has
// no value, so the caller shows its dash and status.
export function formatCellValue(
  locale: string,
  cell: CellValueParts,
  withMultipleSuffix: (formatted: string) => string,
): string | null {
  if (cell.value === null) return null;
  if (typeof cell.value === 'number' && cell.unit !== null)
    return formatCellNumber(
      locale,
      cell.value,
      cell.unit,
      cell.currency,
      withMultipleSuffix,
    );
  return String(cell.value);
}

// A size in bytes for a person: kilobytes or megabytes, as the locale writes them.
export function formatSize(locale: string, bytes: number): string {
  const megabytes = bytes / (1024 * 1024);
  const [unit, value] =
    megabytes >= 1
      ? ['megabyte', megabytes]
      : ['kilobyte', Math.max(bytes / 1024, 1)];
  return new Intl.NumberFormat(locale, {
    style: 'unit',
    unit,
    unitDisplay: 'short',
    maximumFractionDigits: 1,
  }).format(value);
}

// A price's number, in the locale's separators with 2 to 4 decimal places. The
// currency is not part of it: the catalog writes the code after it as the
// engine gives it, because the currency style of `Intl.NumberFormat` reads a
// code such as `GBp` (pence) as `GBP` (pounds), which is 100 times larger.
export function formatPriceNumber(locale: string, value: number): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(value);
}

// The time of day of an instant, in the user's time zone.
export function formatInstantTime(locale: string, instant: string): string {
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(
    new Date(instant),
  );
}
