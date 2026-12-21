// Reads the Desktop app's guide (D607): one Markdown file that the build imports as
// text, so it works offline and always matches the installed app. A section is
// each "## " heading with the text under it; the text before the first one is
// the introduction. This file has no import of the file itself, so Playwright's
// loader can read it.
export type GuideSection = {
  id: string;
  heading: string;
  markdown: string;
};

export type DesktopGuide = {
  title: string;
  introduction: string;
  sections: GuideSection[];
};

// The id a heading gets: lower case, each run of other characters one hyphen.
export function sectionIdOf(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function parseDesktopGuide(markdown: string): DesktopGuide {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let title = '';
  const introduction: string[] = [];
  const sections: { heading: string; lines: string[] }[] = [];
  let fenced = false;
  for (const line of lines) {
    if (/^(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^(#{1,2}) +(.+?) *$/.exec(line);
    if (heading?.[1] === '#' && title === '') title = heading[2] ?? '';
    else if (heading?.[1] === '##')
      sections.push({ heading: heading[2] ?? '', lines: [] });
    else (sections.at(-1)?.lines ?? introduction).push(line);
  }
  return {
    title,
    introduction: introduction.join('\n').trim(),
    sections: sections.map((section) => ({
      id: sectionIdOf(section.heading),
      heading: section.heading,
      markdown: section.lines.join('\n').trim(),
    })),
  };
}
