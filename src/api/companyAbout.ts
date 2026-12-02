import { ApiError, type ApiClient } from './client.ts';
import type { components } from './schema.ts';

export type CompanyAbout = components['schemas']['CompanyAboutDocument'];

// What the engine holds for a ticker: the stored details, or none.
export type StoredCompanyAbout =
  { kind: 'stored'; about: CompanyAbout } | { kind: 'none' };

// What a lookup came back with: the details, or that the data source has none
// for the ticker.
export type CompanyAboutLookup =
  { kind: 'found'; about: CompanyAbout } | { kind: 'none_found' };

export type CompanyAboutCache = {
  // The stored details, with no data source asked (D417). Cached per ticker.
  read(ticker: string): Promise<StoredCompanyAbout>;
  // Asks for the details, live when the stored ones are not fresh, and
  // replaces the cached copy. Only ever called when the user asks (D417).
  lookUp(ticker: string): Promise<CompanyAboutLookup>;
  // Forgets every document: another workspace has its own (D457).
  clear(): void;
};

// The engine trims and upper-cases a ticker, so one document has one key.
const keyOf = (ticker: string): string => ticker.trim().toUpperCase();

const isFailure = (error: unknown, reasonCode: string): boolean =>
  error instanceof ApiError &&
  error.status === 404 &&
  error.reasonCode === reasonCode;

// The cache behind the company details of the ticker details panel. A failed
// request is not kept, so the next use asks again. Nothing else changes the
// details, so a refresh does not clear it.
export function createCompanyAbout(
  client: () => Promise<ApiClient>,
): CompanyAboutCache {
  const held = new Map<string, Promise<StoredCompanyAbout>>();
  return {
    clear: () => held.clear(),
    read(ticker) {
      const key = keyOf(ticker);
      const cached = held.get(key);
      if (cached) return cached;
      const attempt = client()
        .then((api) =>
          api.get('/v1/company-about/{ticker}', { path: { ticker: key } }),
        )
        .then(
          (result): StoredCompanyAbout => ({
            kind: 'stored',
            about: result.data,
          }),
          (error: unknown): StoredCompanyAbout => {
            if (isFailure(error, 'company_about_not_found'))
              return { kind: 'none' };
            throw error;
          },
        );
      held.set(key, attempt);
      attempt.catch(() => {
        if (held.get(key) === attempt) held.delete(key);
      });
      return attempt;
    },
    async lookUp(ticker) {
      const key = keyOf(ticker);
      try {
        const api = await client();
        const result = await api.post('/v1/company-about/{ticker}/lookup', {
          path: { ticker: key },
        });
        held.set(key, Promise.resolve({ kind: 'stored', about: result.data }));
        return { kind: 'found', about: result.data };
      } catch (error) {
        if (isFailure(error, 'provider_no_data')) return { kind: 'none_found' };
        throw error;
      }
    },
  };
}
