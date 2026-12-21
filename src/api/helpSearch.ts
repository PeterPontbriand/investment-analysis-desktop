// Search over Help (D613, D614): the glossary's term names and definitions and
// the guides' titles, headings and text. It is plain functions over text the
// application already holds, so it makes no request of its own.

export type SearchTerm = { id: string; name: string; definition: string };

export type SearchGuide = {
  // The id of an engine guide, or null for the Desktop app's own guide.
  id: string | null;
  title: string;
  introduction: string;
  sections: { id: string; heading: string; markdown: string }[];
};

export type GuideHit = {
  guideId: string | null;
  guideTitle: string;
  // The section to open, or null for the guide's start.
  sectionId: string | null;
  // The section's heading, or the guide's title.
  heading: string;
  extract: string;
  rank: number;
};

export type TermHit = {
  termId: string;
  name: string;
  extract: string;
  rank: number;
};

export type SearchResults = {
  guides: GuideHit[];
  terms: TermHit[];
  // How many matches there are, and how many of them are not listed.
  total: number;
  hidden: number;
};

// The most results listed (D614).
export const maxResults = 30;

const extractLength = 140;

// The words of a text, lower case, split at anything that is not a letter or digit.
export function wordsOf(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

// Every query word starts a word of the text (D614).
function matches(queryWords: string[], textWords: string[]): boolean {
  return queryWords.every((word) =>
    textWords.some((candidate) => candidate.startsWith(word)),
  );
}

// Markdown without its marks, on one line, for an extract.
function plain(markdown: string): string {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>|]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// A short run of the text that starts near the first query word.
function extractOf(text: string, queryWords: string[]): string {
  const flat = plain(text);
  const lower = flat.toLowerCase();
  const at = queryWords
    .map((word) =>
      lower.search(new RegExp(`(?<![\\p{L}\\p{N}])${escape(word)}`, 'u')),
    )
    .filter((index) => index >= 0)
    .sort((a, b) => a - b)[0];
  const start = Math.max(0, (at ?? 0) - 30);
  const cut = flat.slice(start, start + extractLength).trim();
  return `${start > 0 ? '…' : ''}${cut}${start + extractLength < flat.length ? '…' : ''}`;
}

function escape(word: string): string {
  return word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function searchHelp(
  query: string,
  terms: SearchTerm[],
  guides: SearchGuide[],
): SearchResults {
  const queryWords = wordsOf(query);
  if (queryWords.length === 0)
    return { guides: [], terms: [], total: 0, hidden: 0 };

  const guideHits: GuideHit[] = [];
  for (const guide of guides) {
    // 0: the guide's title; 1: a heading; 2: the text under a heading.
    if (matches(queryWords, wordsOf(guide.title)))
      guideHits.push({
        guideId: guide.id,
        guideTitle: guide.title,
        sectionId: null,
        heading: guide.title,
        extract: extractOf(guide.introduction, []),
        rank: 0,
      });
    for (const section of guide.sections) {
      const inHeading = matches(queryWords, wordsOf(section.heading));
      const inText =
        inHeading ||
        matches(queryWords, [
          ...wordsOf(section.heading),
          ...wordsOf(section.markdown),
        ]);
      if (inText)
        guideHits.push({
          guideId: guide.id,
          guideTitle: guide.title,
          sectionId: section.id,
          heading: section.heading,
          extract: extractOf(section.markdown, queryWords),
          rank: inHeading ? 1 : 2,
        });
    }
  }

  const termHits: TermHit[] = [];
  for (const term of terms) {
    const inName = matches(queryWords, wordsOf(term.name));
    if (
      inName ||
      matches(queryWords, [...wordsOf(term.name), ...wordsOf(term.definition)])
    )
      termHits.push({
        termId: term.id,
        name: term.name,
        extract: extractOf(term.definition, queryWords),
        rank: inName ? 0 : 1,
      });
  }

  // Array.prototype.sort is stable, so equal ranks keep the order served.
  guideHits.sort((a, b) => a.rank - b.rank);
  termHits.sort((a, b) => a.rank - b.rank);
  const total = guideHits.length + termHits.length;
  const shownGuides = guideHits.slice(0, maxResults);
  const shownTerms = termHits.slice(0, maxResults - shownGuides.length);
  return {
    guides: shownGuides,
    terms: shownTerms,
    total,
    hidden: total - shownGuides.length - shownTerms.length,
  };
}
