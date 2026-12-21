import { expect, type Page, type Route } from '@playwright/test';
import { companyAboutReply } from '../fixtures/api/companyAbout.ts';
import { entriesPage, summaryOf } from '../fixtures/api/data.ts';
import { failure, ok, respond, type Reply } from '../fixtures/api/server.ts';
import ar from '../fixtures/locales/ar-XB.json' with { type: 'json' };
import type { WatchlistWithEntries } from '../../src/api/watchlists.ts';
import en from '../../src/locales/en.json' with { type: 'json' };

export const engineOrigin = 'http://127.0.0.1:4999';
export const appOrigin = 'http://127.0.0.1:4173';
export const engineUrl = `/#engine=${engineOrigin}&token=test-token`;

// Whether a request reads a watchlist: its document or a page of its entries.
export const readsWatchlist = (url: URL, watchlistId: string): boolean =>
  url.pathname === `/v1/watchlists/${watchlistId}` ||
  url.pathname === `/v1/watchlists/${watchlistId}/entries`;

// The answer to a read of a watchlist, from one watchlist with all of its
// entries: the document alone, or a page of the entries (engine 0.2.0a15).
export function watchlistReply(
  url: URL,
  method: string,
  watchlist: WatchlistWithEntries,
): Reply | undefined {
  if (method !== 'GET' || !readsWatchlist(url, watchlist.watchlist_id))
    return undefined;
  return ok(
    url.pathname.endsWith('/entries')
      ? entriesPage(watchlist, url.searchParams)
      : summaryOf(watchlist),
  );
}

const corsHeaders = {
  'Access-Control-Allow-Origin': appOrigin,
  'Access-Control-Allow-Headers':
    'Authorization, Content-Type, Accept-Language, IAN-Workspace, IAN-Client',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
  'Access-Control-Expose-Headers':
    'WWW-Authenticate, IAN-Workspace, IAN-Workspace-Kind, IAN-Request-Id',
  Vary: 'Origin',
};

// The application opens on the Overview (D569). A test about another screen
// starts from Watchlists, reached through the sidebar, in either direction.
const literal = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function showWatchlists(page: Page): Promise<void> {
  const either = (a: string, b: string) =>
    new RegExp(`^(${literal(a)}|${literal(b)})$`);
  await page
    .getByRole('navigation', { name: either(en.nav.label, ar.nav.label) })
    .getByRole('link', { name: either(en.nav.watchlists, ar.nav.watchlists) })
    .click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    either(en.nav.watchlists, ar.nav.watchlists),
  );
}

export type RequestDetails = { method: string; body: unknown };

// A handler may answer later, so a test can hold a request open.
export type Handler = (
  url: URL,
  request: RequestDetails,
) => Reply | undefined | Promise<Reply | undefined>;

export type RecordedRequest = {
  url: URL;
  method: string;
  // The parsed JSON body; undefined when the request had none.
  body: unknown;
  headers: Record<string, string>;
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isLookup = (method: string, path: string) =>
  method === 'POST' &&
  /^\/v1\/(instrument-profiles|company-about)\/[^/]+\/lookup$/.test(path);

const hasOnly = (body: unknown, key: string, type: 'string' | 'array') =>
  isObject(body) &&
  Object.keys(body).length === 1 &&
  (type === 'string'
    ? typeof body[key] === 'string'
    : Array.isArray(body[key]) &&
      (body[key] as unknown[]).every((item) => typeof item === 'string'));

// The body each action request must carry, from the vendored API description;
// null when the request is well formed.
export function bodyProblem(
  method: string,
  path: string,
  body: unknown,
): string | null {
  if (method === 'GET') return null;
  if (method === 'DELETE')
    return body === undefined ? null : 'DELETE must have no body';
  // A lookup has no body (D291).
  if (isLookup(method, path))
    return body === undefined ? null : 'a lookup must have no body';
  if (path === '/v1/watchlists' && method === 'POST')
    return hasOnly(body, 'name', 'string') ? null : 'bad create body';
  if (/^\/v1\/watchlists\/[^/]+$/.test(path) && method === 'PATCH')
    return hasOnly(body, 'name', 'string') ? null : 'bad rename body';
  // Starting a refresh names only a watchlist (D197) or only entries (D272).
  if (path === '/v1/refreshes' && method === 'POST')
    return isObject(body) && 'entries' in body
      ? refreshEntriesProblem(body)
      : hasOnly(body, 'watchlist_id', 'string')
        ? null
        : 'bad refresh body';
  if (path === '/v1/users/me' && method === 'PUT')
    return isObject(body) &&
      Object.keys(body).length === 2 &&
      typeof body.name === 'string' &&
      typeof body.email === 'string'
      ? null
      : 'bad user body';
  // Stopping the engine names only whether to wait for no refresh (D556).
  if (path === '/v1/service/stop' && method === 'POST')
    return isObject(body) &&
      Object.keys(body).length === 1 &&
      typeof body.when_idle === 'boolean'
      ? null
      : 'bad stop body';
  // A change of permissions names only the permissions (D584).
  if (/^\/v1\/clients\/[^/]+$/.test(path) && method === 'PATCH')
    return hasOnly(body, 'scopes', 'array') ? null : 'bad scopes body';
  if (path === '/v1/workspaces' && method === 'POST')
    return isObject(body) &&
      Object.keys(body).length === 2 &&
      typeof body.name === 'string' &&
      body.kind === 'sample'
      ? null
      : 'bad workspace body';
  if (path === '/v1/database/restore' && method === 'POST')
    return hasOnly(body, 'backup_id', 'string') ? null : 'bad restore body';
  // The choice is always sent (D490).
  if (path === '/v1/database/erase' && method === 'POST')
    return isObject(body) &&
      Object.keys(body).length === 1 &&
      typeof body.delete_backups === 'boolean'
      ? null
      : 'bad erase body';
  if (
    path.startsWith('/v1/database/') &&
    method === 'POST' &&
    path !== '/v1/database/restore'
  )
    return body === undefined ? null : 'this database operation takes no body';
  // A schedule names its days, its time and its time zone, and nothing else
  // (D540).
  if (/^\/v1\/watchlists\/[^/]+\/schedule$/.test(path) && method === 'PUT')
    return isObject(body) &&
      Object.keys(body).length === 3 &&
      Array.isArray(body.days) &&
      (body.days as unknown[]).every((day) => typeof day === 'string') &&
      typeof body.local_time === 'string' &&
      /^\d{2}:\d{2}$/.test(body.local_time) &&
      typeof body.time_zone === 'string'
      ? null
      : 'bad schedule body';
  if (/\/remove-tickers$/.test(path))
    return hasOnly(body, 'tickers', 'array') ? null : 'bad remove-tickers body';
  if (/\/remove-method$/.test(path))
    return hasOnly(body, 'method_id', 'string')
      ? null
      : 'bad remove-method body';
  if (/^\/v1\/watchlists\/[^/]+\/entries$/.test(path) && method === 'POST')
    return addEntriesProblem(body);
  return null;
}

// The body of a refresh of entries (D272): only `entries`, each with a ticker,
// a method id and a selection.
function refreshEntriesProblem(body: Record<string, unknown>): string | null {
  if (Object.keys(body).length !== 1) return 'bad refresh-entries body';
  const entries = body.entries;
  if (!Array.isArray(entries) || entries.length === 0)
    return 'bad refresh-entries entries';
  for (const entry of entries as unknown[]) {
    if (!isObject(entry)) return 'bad refresh entry';
    if (Object.keys(entry).some((key) => !refreshEntryKeys.includes(key)))
      return 'bad refresh entry keys';
    if (typeof entry.ticker !== 'string' || entry.ticker === '')
      return 'bad refresh entry ticker';
    if (typeof entry.method_id !== 'string') return 'bad refresh entry method';
    if (entry.selection !== undefined && !isObject(entry.selection))
      return 'bad refresh entry selection';
  }
  return null;
}

const refreshEntryKeys = ['ticker', 'method_id', 'selection'];

// The body of adding entries (D193, D194): a strategy, the tickers as typed
// and the selection, which holds only what the strategy's form sends.
function addEntriesProblem(body: unknown): string | null {
  if (!isObject(body)) return 'bad add-entries body';
  const allowed = ['method_id', 'tickers', 'selection'];
  if (Object.keys(body).some((key) => !allowed.includes(key)))
    return 'bad add-entries body';
  if (typeof body.method_id !== 'string') return 'bad add-entries method_id';
  const tickers = body.tickers;
  if (
    !Array.isArray(tickers) ||
    tickers.length === 0 ||
    !tickers.every((item) => typeof item === 'string' && item !== '')
  )
    return 'bad add-entries tickers';
  if (body.selection !== undefined && !isObject(body.selection))
    return 'bad add-entries selection';
  return null;
}

// Stands in for the engine: handles CORS, sets Content-Language and answers
// each path from the fixtures, unless a handler answers it first. Every action
// request's body is checked; a bad one is answered with a 400 and listed in
// `rejected`, which tests expect to stay empty.
export async function mockEngine(
  page: Page,
  handler: Handler = () => undefined,
): Promise<{
  requests: RecordedRequest[];
  rejected: string[];
  paths: (path: string) => URL[];
  actions: (method: string, path: string) => RecordedRequest[];
  // The action requests, once at least `count` of them have been recorded: a
  // request is recorded only when the page sends it, after the action that
  // causes it.
  recordedActions: (
    method: string,
    path: string,
    count?: number,
  ) => Promise<RecordedRequest[]>;
}> {
  const requests: RecordedRequest[] = [];
  const rejected: string[] = [];
  await page.route(`${engineOrigin}/**`, async (route: Route) => {
    const request = route.request();
    if (request.method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders });
      return;
    }
    const url = new URL(request.url());
    const method = request.method();
    const text = request.postData();
    const body: unknown = text === null ? undefined : JSON.parse(text);
    requests.push({
      url,
      method,
      body,
      headers: await request.allHeaders(),
    });
    const problem = bodyProblem(method, url.pathname, body);
    if (problem !== null)
      rejected.push(`${method} ${url.pathname}: ${problem}`);
    const reply =
      problem !== null
        ? failure(400, 'invalid_parameter', problem)
        : ((await handler(url, { method, body })) ??
          companyAboutReply(url.pathname, method) ??
          (method === 'GET' || isLookup(method, url.pathname)
            ? respond(url, method)
            : failure(404, 'endpoint_not_found', 'No such endpoint.')));
    await route.fulfill({
      status: reply.status,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        ...(reply.language === null
          ? {}
          : { 'Content-Language': reply.language }),
      },
      body: JSON.stringify(reply.body),
    });
  });
  return {
    requests,
    rejected,
    paths: (path) =>
      requests.filter((r) => r.url.pathname === path).map((r) => r.url),
    actions: (method, path) =>
      requests.filter((r) => r.method === method && r.url.pathname === path),
    recordedActions: async (method, path, count = 1) => {
      const matching = () =>
        requests.filter((r) => r.method === method && r.url.pathname === path);
      await expect.poll(() => matching().length).toBeGreaterThanOrEqual(count);
      return matching();
    },
  };
}
