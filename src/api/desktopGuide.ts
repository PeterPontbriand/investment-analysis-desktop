import guideMarkdown from '../../docs/user/USING_THE_DESKTOP_APP.md?raw';
import { parseDesktopGuide, type DesktopGuide } from './desktopGuideParser.ts';

// The Desktop app's own guide (D607, D608), as the build bundles it.
export const desktopGuide: DesktopGuide = parseDesktopGuide(guideMarkdown);
