import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';
import type { WatchlistEntry } from './watchlists.ts';

export type PricesDocument = components['schemas']['PricesDocument'];
export type PriceItem = components['schemas']['PriceItemDocument'];

// The most tickers the engine answers in one price request.
export const largestPriceRequest = 50;

// "Update prices" accepts a price reused from the engine's cache only when it
// is at most this many seconds old. A longer age than the engine's own freshness
// limit changes nothing; a button that always asked the data source (an age of
// 0) would send one request for each ticker at every click.
export const updateMaxAgeSeconds = 60;

// The tickers of one price request group: the current prices (no date), or the
// prices on or before one calendar day.
export type PriceGroup = {
  // The calendar day as YYYY-MM-DD; null for the current prices.
  asOf: string | null;
  // The distinct tickers, in the order of the entries.
  tickers: string[];
};

// The calendar day of a stored As of value: its first ten characters, as the
// engine writes it (a bare date, or an instant that starts with its date).
export function calendarDay(asOf: string): string {
  return asOf.slice(0, 10);
}

// The key of a price in the answers: its day, or `current`, and its ticker.
export function priceKey(asOf: string | null, ticker: string): string {
  return `${asOf === null ? 'current' : calendarDay(asOf)}|${ticker}`;
}

// The request groups of the entries: the current prices first, then one group
// for each distinct As of day, in the order the entries first name it.
export function priceGroups(
  entries: readonly Pick<WatchlistEntry, 'ticker' | 'selection'>[],
): PriceGroup[] {
  const groups = new Map<string, PriceGroup>();
  for (const entry of entries) {
    const asOf = entry.selection.as_of ?? null;
    const day = asOf === null ? null : calendarDay(asOf);
    const key = day ?? 'current';
    let group = groups.get(key);
    if (group === undefined) {
      group = { asOf: day, tickers: [] };
      groups.set(key, group);
    }
    if (!group.tickers.includes(entry.ticker)) group.tickers.push(entry.ticker);
  }
  return [...groups.values()].sort(
    (a, b) => Number(a.asOf !== null) - Number(b.asOf !== null),
  );
}

// One request of a group: at most 50 tickers.
export type PriceRequest = {
  asOf: string | null;
  tickers: string[];
};

// The requests of the groups, in the order they are sent: each group split in
// requests of at most 50 tickers.
export function priceRequests(groups: readonly PriceGroup[]): PriceRequest[] {
  return groups.flatMap((group) => {
    const requests: PriceRequest[] = [];
    for (let at = 0; at < group.tickers.length; at += largestPriceRequest)
      requests.push({
        asOf: group.asOf,
        tickers: group.tickers.slice(at, at + largestPriceRequest),
      });
    return requests;
  });
}

// One price request. `maxAgeSeconds` applies to current prices only.
export async function readPrices(
  client: ApiClient,
  request: PriceRequest,
  maxAgeSeconds?: number,
): Promise<PricesDocument> {
  return (
    await client.get('/v1/prices', {
      query: {
        tickers: request.tickers.join(','),
        ...(request.asOf === null ? {} : { as_of: request.asOf }),
        ...(request.asOf === null && maxAgeSeconds !== undefined
          ? { max_age_seconds: maxAgeSeconds }
          : {}),
      },
    })
  ).data;
}

// The time the summary line gives: the oldest `retrieved_at` of the prices
// shown, and whether the line gives its date too, which it does when a price
// is not from the day of `now` in the user's time zone.
export function summaryStamp(
  instants: readonly string[],
  now: Date,
): { instant: string; withDate: boolean } | null {
  if (instants.length === 0) return null;
  const oldest = instants.reduce((a, b) =>
    new Date(b).getTime() < new Date(a).getTime() ? b : a,
  );
  const day = (value: Date) =>
    `${value.getFullYear()}-${value.getMonth()}-${value.getDate()}`;
  const today = day(now);
  return {
    instant: oldest,
    withDate: instants.some((instant) => day(new Date(instant)) !== today),
  };
}
