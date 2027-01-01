import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { desktopGuide } from '../../src/api/desktopGuide.ts';
import {
  parseDesktopGuide,
  sectionIdOf,
} from '../../src/api/desktopGuideParser.ts';
import { classifyHelpLink } from '../../src/api/helpLinks.ts';
import { learnMoreTargets } from '../../src/api/learnMore.ts';
import en from '../../src/locales/en.json';

const source = readFileSync('docs/user/USING_THE_DESKTOP_APP.md', 'utf8');

function stringsOf(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (typeof node === 'object' && node !== null)
    return Object.values(node).flatMap(stringsOf);
  return [];
}

describe('the Desktop app guide', () => {
  it('splits into a title, an introduction and the nine sections of D607', () => {
    expect(desktopGuide.title).toBe('Using the Desktop app');
    expect(desktopGuide.introduction).not.toBe('');
    expect(desktopGuide.sections.map((section) => section.id)).toEqual([
      'getting-started',
      'watchlists',
      'analysis',
      'refreshes',
      'overview',
      'saved-runs-and-comparisons',
      'your-data-and-backups',
      'settings',
      'the-sample-and-the-sample-tour',
    ]);
    for (const section of desktopGuide.sections)
      expect(section.markdown).not.toBe('');
  });

  it('makes an id from a heading', () => {
    expect(sectionIdOf('Analyze a ticker')).toBe('analyze-a-ticker');
    expect(sectionIdOf(' The sample, and Try it! ')).toBe(
      'the-sample-and-try-it',
    );
  });

  it('does not read a heading inside a code block as a section', () => {
    const guide = parseDesktopGuide(
      '# Title\n\nIntro.\n\n## One\n\n```\n## not a heading\n```\n\n## Two\n\nText.',
    );
    expect(guide.sections.map((section) => section.heading)).toEqual([
      'One',
      'Two',
    ]);
    expect(guide.sections[0]?.markdown).toContain('## not a heading');
  });

  it('links only to forms the application follows, and to sections that exist (D611)', () => {
    const ids = new Set(desktopGuide.sections.map((section) => section.id));
    const hrefs = [...source.matchAll(/\]\(([^)]*)\)/g)].map(
      (match) => match[1] ?? '',
    );
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const link = classifyHelpLink(href);
      expect(link.kind, href).not.toBe('text');
      if (link.kind === 'guide' && link.sectionId !== null)
        expect(ids.has(link.sectionId), href).toBe(true);
    }
  });

  it('points every Learn more link at a section that exists (D611)', () => {
    const ids = new Set(desktopGuide.sections.map((section) => section.id));
    for (const [route, target] of Object.entries(learnMoreTargets))
      expect(ids.has(target.section), route).toBe(true);
  });

  it('names a route for each Learn more link that the router has', () => {
    const router = readFileSync('src/router.ts', 'utf8');
    for (const route of Object.keys(learnMoreTargets))
      expect(router, route).toContain(`name: '${route}'`);
  });

  it('quotes only names that the application shows (D621)', () => {
    const shown = new Set(stringsOf(en));
    const quoted = [...source.matchAll(/\*\*([^*]+)\*\*/g)].map(
      (match) => match[1] ?? '',
    );
    expect(quoted.length).toBeGreaterThan(20);
    for (const name of quoted) expect(shown.has(name), name).toBe(true);
  });
});
