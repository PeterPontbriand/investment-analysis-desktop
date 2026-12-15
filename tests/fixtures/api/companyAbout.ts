// Typed company details, shared by Vitest and Playwright (D416, D417). The
// types come from the vendored API description. The text is made up.
import type { components } from '../../../src/api/schema.ts';
import { failure, ok, type Reply } from './server.ts';

type Schemas = components['schemas'];

export const aboutDocument = (
  ticker: string,
  fields: Partial<Schemas['CompanyAboutDocument']> = {},
): Schemas['CompanyAboutDocument'] => ({
  schema_version: 2,
  ticker,
  refreshed_at: '2026-11-25T15:00:00+00:00',
  provider_id: 'yahoo',
  description: null,
  website: null,
  country: null,
  employees: null,
  chief_executive: null,
  industry: null,
  license_classes: { document: [], parts: {} },
  ...fields,
});

// A description that fills far more than ten lines, with a line break in it.
export const longDescription = [
  'Zedco Group makes things that other companies need.',
  ...Array.from(
    { length: 60 },
    (_, index) =>
      `Sentence number ${index + 1} describes one more part of what the company does for its customers.`,
  ),
].join('\n');

export const shortDescription =
  'Acme Corp makes anvils and other heavy goods.\nIt sells them worldwide.';

// The stored details. ACME has all six; ZED only a description, far longer than ten
// lines (a partial answer is normal). Every other
// ticker has none stored.
export const aboutDocuments: Record<string, Schemas['CompanyAboutDocument']> = {
  ACME: aboutDocument('ACME', {
    description: shortDescription,
    website: 'https://www.example.com/acme',
    country: 'Utopia',
    employees: 12345,
    chief_executive: {
      name: 'Wile E. Coyote',
      title: 'Chief Executive Officer',
    },
    industry: 'Heavy Goods',
  }),
  ZED: aboutDocument('ZED', { description: longDescription }),
};

// What a lookup answers for a ticker with none stored.
export const lookedUpAbout = (ticker: string) =>
  aboutDocument(ticker, {
    refreshed_at: '2026-11-29T15:00:00+00:00',
    description: 'Bolt Industries builds fasteners.',
    website: 'https://www.example.com/bolt',
    country: 'Freedonia',
    employees: 987654,
    chief_executive: { name: 'Ada Bolt', title: null },
    industry: 'Fasteners',
  });

// The fixture engine's answer to the two company details requests, or
// undefined for any other path.
export function companyAboutReply(
  path: string,
  method: string,
): Reply | undefined {
  const match = /^\/v1\/company-about\/([^/]+)(\/lookup)?$/.exec(path);
  if (!match) return undefined;
  const ticker = decodeURIComponent(match[1] ?? '');
  const stored = aboutDocuments[ticker];
  if (match[2] === undefined)
    return method === 'GET'
      ? stored
        ? ok(stored)
        : failure(404, 'company_about_not_found', 'No details are stored.')
      : failure(405, 'endpoint_not_found', 'No such endpoint.');
  return method === 'POST'
    ? ok(stored ?? lookedUpAbout(ticker))
    : failure(405, 'endpoint_not_found', 'No such endpoint.');
}
