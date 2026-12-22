import { computed, ref, shallowRef } from 'vue';
import { useEngine } from '../api/engine.ts';
import {
  priceGroups,
  priceKey,
  priceRequests,
  readPrices,
  summaryStamp,
  type PriceItem,
} from '../api/prices.ts';
import type { WatchlistEntry } from '../api/watchlists.ts';

type PricedEntry = Pick<WatchlistEntry, 'ticker' | 'selection'>;

// What a table row shows in its price cell: a placeholder while its request is
// waiting or in flight, the engine's item once it arrived, and nothing for a
// request that failed (the screen shows that failure once).
export type PriceCellState =
  { kind: 'loading' } | { kind: 'item'; item: PriceItem } | null;

// The prices of a watchlist's entries (D654, D659, D660). The requests are sent
// one after another, the current prices first; each one fills its cells when it
// arrives. Nothing here asks on its own after the first call: the screen calls
// `load` when it opens and when the person asks to update.
export function useWatchlistPrices(entries: () => readonly PricedEntry[]) {
  const engine = useEngine();
  const items = shallowRef(new Map<string, PriceItem>());
  const waiting = shallowRef(new Set<string>());
  const failure = shallowRef<unknown>(null);
  const running = ref(false);
  let latest = 0;

  function keysOf(asOf: string | null, tickers: readonly string[]): string[] {
    return tickers.map((ticker) => priceKey(asOf, ticker));
  }

  function settle(keys: readonly string[]): void {
    const rest = new Set(waiting.value);
    for (const key of keys) rest.delete(key);
    waiting.value = rest;
  }

  // Asks for the prices of the entries now. `maxAgeSeconds` is the oldest a
  // current price reused from the engine's cache may be. With `keepShown`
  // (an update), each price on screen stays until the answer to its own
  // request replaces it, so the rows keep their size and the numbers stay
  // readable; a request that fails removes its prices.
  async function load(
    maxAgeSeconds?: number,
    keepShown = false,
  ): Promise<void> {
    const token = ++latest;
    const requests = priceRequests(priceGroups(entries()));
    if (!keepShown) items.value = new Map();
    failure.value = null;
    waiting.value = new Set(
      requests.flatMap((request) => keysOf(request.asOf, request.tickers)),
    );
    running.value = requests.length > 0;
    try {
      const client = await engine.client();
      for (const request of requests) {
        try {
          const document = await readPrices(client, request, maxAgeSeconds);
          if (token !== latest) return;
          const next = new Map(items.value);
          for (const ticker of request.tickers)
            next.delete(priceKey(request.asOf, ticker));
          for (const item of document.items)
            next.set(priceKey(request.asOf, item.ticker), item);
          items.value = next;
        } catch (error) {
          if (token !== latest) return;
          failure.value ??= error;
          const rest = new Map(items.value);
          for (const ticker of request.tickers)
            rest.delete(priceKey(request.asOf, ticker));
          items.value = rest;
        }
        settle(keysOf(request.asOf, request.tickers));
      }
    } catch (error) {
      if (token !== latest) return;
      failure.value ??= error;
      waiting.value = new Set();
      items.value = new Map();
    } finally {
      if (token === latest) running.value = false;
    }
  }

  // Forgets every price and drops the requests still to come.
  function reset(): void {
    latest += 1;
    items.value = new Map();
    waiting.value = new Set();
    failure.value = null;
    running.value = false;
  }

  function cell(entry: PricedEntry): PriceCellState {
    const key = priceKey(entry.selection.as_of ?? null, entry.ticker);
    const item = items.value.get(key);
    if (item !== undefined) return { kind: 'item', item };
    return waiting.value.has(key) ? { kind: 'loading' } : null;
  }

  // The summary line's time (D662): the oldest `retrieved_at` among the current
  // prices shown. An as-of price takes no part; its row says its own date.
  const stamp = computed(() => {
    const instants: string[] = [];
    for (const [key, item] of items.value)
      if (key.startsWith('current|') && item.retrieved_at !== null)
        instants.push(item.retrieved_at);
    return summaryStamp(instants, new Date());
  });

  return { items, failure, running, load, reset, cell, stamp };
}
