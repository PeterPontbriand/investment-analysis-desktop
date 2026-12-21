import { describe, expect, it } from 'vitest';
import {
  maxResults,
  searchHelp,
  wordsOf,
  type SearchGuide,
  type SearchTerm,
} from '../../src/api/helpSearch.ts';

const terms: SearchTerm[] = [
  { id: 'a', name: 'Free Cash Flow', definition: 'Cash left after spending.' },
  { id: 'b', name: 'Momentum', definition: 'How a price moved over time.' },
  { id: 'c', name: 'Watchlist', definition: 'A list of entries to analyze.' },
];

const guides: SearchGuide[] = [
  {
    id: null,
    title: 'Using the Desktop app',
    introduction: 'Intro text.',
    sections: [
      {
        id: 'watchlists',
        heading: 'Watchlists',
        markdown: 'A **watchlist** holds entries. Select **Refresh now**.',
      },
      {
        id: 'refreshes',
        heading: 'Refreshes',
        markdown: 'A refresh runs every entry again.',
      },
    ],
  },
  {
    id: 'finance-math',
    title: 'Finance Math',
    introduction: '',
    sections: [
      { id: 'momentum', heading: 'Momentum', markdown: 'The price moved.' },
    ],
  },
];

describe('help search', () => {
  it('splits words at anything that is not a letter or a digit', () => {
    expect(wordsOf('Free-cash, Flow 2')).toEqual(['free', 'cash', 'flow', '2']);
  });

  it('finds nothing for an empty query', () => {
    expect(searchHelp('  ', terms, guides)).toEqual({
      guides: [],
      terms: [],
      total: 0,
      hidden: 0,
    });
  });

  it('matches the start of a word, ignoring case, and needs every word', () => {
    expect(
      searchHelp('FREE flo', terms, guides).terms.map((t) => t.termId),
    ).toEqual(['a']);
    expect(searchHelp('free momentum', terms, guides).total).toBe(0);
    expect(searchHelp('ash', terms, guides).terms).toEqual([]);
  });

  it('finds a term by a word of its definition, after the name matches', () => {
    const found = searchHelp('price', terms, guides);
    expect(found.terms.map((t) => t.termId)).toEqual(['b']);
    const named = searchHelp('momentum', terms, guides).terms;
    expect(named.map((t) => [t.termId, t.rank])).toEqual([['b', 0]]);
  });

  it('finds a guide by its title, a heading or a word of its text, in that order', () => {
    const title = searchHelp('desktop', terms, guides).guides;
    expect(title[0]).toMatchObject({ guideId: null, sectionId: null, rank: 0 });
    const text = searchHelp('entry', terms, guides).guides;
    expect(text.map((hit) => [hit.sectionId, hit.rank])).toEqual([
      ['refreshes', 2],
    ]);
    const mixed = searchHelp('momentum', terms, guides).guides;
    expect(mixed).toHaveLength(1);
    expect(mixed[0]).toMatchObject({ guideId: 'finance-math', rank: 1 });
  });

  it('shows an extract without Markdown marks', () => {
    const [hit] = searchHelp('holds', terms, guides).guides;
    expect(hit?.extract).toBe('A watchlist holds entries. Select Refresh now.');
  });

  it('lists at most 30 results and says how many are left out', () => {
    const many: SearchTerm[] = Array.from({ length: 45 }, (_, index) => ({
      id: `t${index}`,
      name: `Term ${index}`,
      definition: 'Shared word.',
    }));
    const found = searchHelp('shared', many, []);
    expect(found.terms).toHaveLength(maxResults);
    expect(found.total).toBe(45);
    expect(found.hidden).toBe(15);
  });
});
