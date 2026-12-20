import type { ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type WatchlistSummary =
  components['schemas']['WatchlistSummaryDocument'];
export type WatchlistEntry = components['schemas']['WatchlistEntryDocument'];
export type WatchlistDocument = components['schemas']['WatchlistDocument'];
// A watchlist's document with all of its entries, in their stored order.
export type WatchlistWithEntries = WatchlistDocument & {
  entries: WatchlistEntry[];
};

// The largest page the engine serves for watchlists, entries and schedules.
export const largestPage = 500;

// Every item of a paged engine list, read one largest page after another.
export async function readAllPages<Item>(
  fetchPage: (
    offset: number,
  ) => Promise<{ items: readonly Item[]; has_more: boolean }>,
): Promise<Item[]> {
  const items: Item[] = [];
  for (;;) {
    const page = await fetchPage(items.length);
    items.push(...page.items);
    if (!page.has_more || page.items.length === 0) return items;
  }
}

// Every watchlist of the workspace in use.
export async function readWatchlists(
  client: ApiClient,
): Promise<WatchlistSummary[]> {
  return readAllPages(
    async (offset) =>
      (
        await client.get('/v1/watchlists', {
          query: { limit: largestPage, offset },
        })
      ).data,
  );
}

// A watchlist with all of its entries. The entries endpoint answers the
// watchlist's document beside each page, so the document of the last page is
// kept. An entry the engine cannot read fails the page that holds it (409
// stored_selection_unreadable), and that failure is the failure of the read.
export async function readWatchlist(
  client: ApiClient,
  watchlistId: string,
): Promise<WatchlistWithEntries> {
  let watchlist: WatchlistDocument | null = null;
  const entries = await readAllPages(async (offset) => {
    const page = (
      await client.get('/v1/watchlists/{watchlist_id}/entries', {
        path: { watchlist_id: watchlistId },
        query: { limit: largestPage, offset },
      })
    ).data;
    watchlist = page.watchlist;
    return page;
  });
  // readAllPages reads at least one page, which sets the document.
  return { ...(watchlist as unknown as WatchlistDocument), entries };
}
