import { describe, expect, it, vi } from 'vitest';
import type { ApiClient } from '../../src/api/client.ts';
import {
  largestPage,
  readAllPages,
  readWatchlist,
  readWatchlists,
} from '../../src/api/watchlists.ts';
import {
  coreId,
  entriesPage,
  summaryOf,
  watchlistDocuments,
  watchlists,
} from '../fixtures/api/data.ts';

type Get = (path: string, options: unknown) => Promise<{ data: unknown }>;

// A client whose GET answers from `answer`, recording each call.
function clientWith(answer: (path: string, query: URLSearchParams) => unknown) {
  const get = vi.fn<Get>(async (path, options) => {
    const { query } = options as { query: Record<string, number> };
    const parameters = new URLSearchParams(
      Object.entries(query).map(([key, value]) => [key, String(value)]),
    );
    return { data: answer(path, parameters) };
  });
  return { client: { get } as unknown as ApiClient, get };
}

describe('reading paged lists', () => {
  it('reads pages until the engine has no more, from the count it holds', async () => {
    const offsets: number[] = [];
    const items = await readAllPages(async (offset) => {
      offsets.push(offset);
      return offset < 4
        ? { items: [offset, offset + 1], has_more: true }
        : { items: [offset], has_more: false };
    });
    expect(items).toEqual([0, 1, 2, 3, 4]);
    expect(offsets).toEqual([0, 2, 4]);
  });

  it('stops at an empty page even when it says there are more', async () => {
    const items = await readAllPages(async () => ({
      items: [],
      has_more: true,
    }));
    expect(items).toEqual([]);
  });

  it('asks for the largest page of watchlists', async () => {
    const { client, get } = clientWith(() => watchlists);
    expect(await readWatchlists(client)).toEqual(watchlists.items);
    expect(get).toHaveBeenCalledWith('/v1/watchlists', {
      query: { limit: largestPage, offset: 0 },
    });
  });
});

describe('reading a watchlist', () => {
  const core = watchlistDocuments[coreId]!;

  it('joins every page of entries to the document of the last page', async () => {
    const { client, get } = clientWith((_path, query) => {
      const page = entriesPage(
        core,
        new URLSearchParams({
          limit: '2',
          offset: query.get('offset') ?? '0',
        }),
      );
      return query.get('offset') === '0'
        ? page
        : { ...page, watchlist: { ...page.watchlist, display_name: 'Later' } };
    });
    const read = await readWatchlist(client, coreId);
    expect(read.entries).toEqual(core.entries);
    expect(read).toEqual({
      ...summaryOf(core),
      display_name: 'Later',
      entries: core.entries,
    });
    expect(get.mock.calls.map((call) => call[1])).toEqual([
      {
        path: { watchlist_id: coreId },
        query: { limit: largestPage, offset: 0 },
      },
      {
        path: { watchlist_id: coreId },
        query: { limit: largestPage, offset: 2 },
      },
    ]);
  });

  it('fails as the page that holds an unreadable entry fails', async () => {
    const failure = new Error('stored_selection_unreadable');
    const client = {
      get: vi.fn().mockRejectedValue(failure),
    } as unknown as ApiClient;
    await expect(readWatchlist(client, coreId)).rejects.toBe(failure);
  });
});
