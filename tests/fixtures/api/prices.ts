// Typed price documents for the tests. Every number here is synthetic: no value
// is a real price from any data source (the project rule on provider data).
import type { components } from '../../../src/api/schema.ts';
import { ok, type Reply } from './server.ts';

type Schemas = components['schemas'];

// The engine information of an engine that answers price requests.
export const infoWithPrices: Schemas['InfoDocument'] = {
  api_versions: ['v1'],
  database_id: '44444444-4444-4444-8444-444444444444',
  engine_version: '4.5.6',
  features: ['prices', 'users', 'workspaces'],
  locales: [{ tag: 'en', name: 'English' }],
  providers: [
    { id: 'yahoo', name: 'Yahoo Finance' },
    { id: 'sec_edgar', name: 'SEC EDGAR' },
  ],
  schema_version: 8,
  sec_identity_configured: false,
};

// A moment a few minutes ago, so a summary line shows no date.
export const minutesAgo = (minutes: number): string =>
  new Date(Date.now() - minutes * 60_000).toISOString();

// A price item that holds a synthetic price. Pass `fields` to change it.
export function priceItem(
  ticker: string,
  price: number | null,
  fields: Partial<Schemas['PriceItemDocument']> = {},
): Schemas['PriceItemDocument'] {
  return {
    license_classes: {
      document: price === null ? [] : ['personal_use_only'],
      parts: {},
    },
    listing_venue: null,
    observed_at: null,
    outcome: price === null ? 'unavailable' : 'ok',
    price,
    price_date: price === null ? null : '2026-12-22',
    provider_id: 'yahoo',
    quote_currency: price === null ? null : 'USD',
    quote_freshness: price === null ? null : 'recent_retrieval',
    reason: null,
    reason_code: null,
    retrieval_age_seconds: price === null ? null : 30,
    retrieved_at: price === null ? null : minutesAgo(5),
    source: price === null ? null : 'provider',
    ticker,
    ...fields,
  };
}

// The document of one price request.
export function pricesDocument(
  items: Schemas['PriceItemDocument'][],
  asOf: string | null = null,
): Schemas['PricesDocument'] {
  return {
    schema_version: 1,
    as_of: asOf,
    evaluated_at: minutesAgo(0),
    items,
    max_retrieval_age_seconds: 300,
    price_kind: asOf === null ? 'current' : 'as_of',
  };
}

export const pricesReply = (
  items: Schemas['PriceItemDocument'][],
  asOf: string | null = null,
): Reply => ok(pricesDocument(items, asOf));
