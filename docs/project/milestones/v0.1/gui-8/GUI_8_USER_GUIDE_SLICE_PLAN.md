# GUI.8 — User guide, Help search and Learn more links slice plan

## At a glance

- **What this plan covers:** the guide "Using the Desktop app", the search box on the Help screen, and one "Learn more" link on each main screen.
- **What this plan excludes:** the engine's concept guides ([engine unit DOC.1a](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/IMPLEMENTATION_PLAN.md#appendix-o-user-documentation-access-decisions)), the documentation website (DOC.1c) and languages other than English.
- **Rules:** [AGENTS.md](../../../../../AGENTS.md) and the [v0.1 implementation plan](../IMPLEMENTATION_PLAN.md) govern this work. The approved decisions D606 to D623 are in [Appendix A](#appendix-a-2026-12-21-decisions), and the changes after the check on a PC, D639 to D648, are in [Appendix B](#appendix-b-2026-12-21-changes-after-the-check-on-a-pc).

## Sequence and status

| Unit | Scope | Status | Completed |
| :--- | :--- | :--- | :--- |
| GUI.8 | [The guide, Help search and Learn more links](#gui8-the-guide-help-search-and-learn-more-links) | Complete | 2026-12-21 |

## Units of work

### GUI.8: The guide, Help search and Learn more links

- **Problem:** No guide explains the application. The Help screen has no search, and a screen does not link to the guide that explains it.
- **Decision:** The guide is one Markdown file that the build bundles (D607, D608). The Help screen lists it first and searches the terms and the guides (D609, D613, D614). Each main screen has one Learn more link (D615 to D617).
- **Scope:** `docs/user/USING_THE_DESKTOP_APP.md`, the guide screen and its route, the Help search, the Learn more link and its map, the README text that moved into the guide, and their tests (D622).
- **Branch:** `feat/gui-8-user-guide`, then `fix/gui-8-guide-check`.
- **Detail:** this plan.

## Scope limits and acceptance criteria

- The Help screen lists the Desktop app guide first, and it opens with no engine request.
- Search finds a term by a word of its definition and a guide by a word of its text.
- Each main screen in D615 has one Learn more link that opens the right section. The Learn more link sits in one place, above the screen's heading, and not below it (D616 as built): the shell draws it for every screen, so one component serves all of them.
- The README no longer holds the first-start, sample and data text.
- The tests of D611 and D621 pass in the gate.
- The Settings section of the guide follows the Desktop and Engine groups of the Settings screen, and Settings has a Learn more link (D618, built after the Engine panel unit merged). A browser test compares the guide with the screens (D644).

## Appendix A: 2026-12-21 decisions

The project owner approved D606 to D623 on 2026-12-21, every item as recommended. They carry DA3, DA6 and DA7 of the engine's [Appendix O](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/IMPLEMENTATION_PLAN.md#appendix-o-user-documentation-access-decisions).

#### D606. Where does the unit's plan live?

- **Recommended and approved:** A slice plan, `docs/project/milestones/v0.1/gui-8/GUI_8_USER_GUIDE_SLICE_PLAN.md`, in the structure of the reference plan, with these decisions as its Appendix. Branch `feat/gui-8-user-guide`. One pull request that sets the GUI.8 row to Complete, links the Engine plan's Appendix O, and says "Closes #N". The project owner files the tracking issue (text supplied with the build).
- **Why:** `AGENTS.md` asks for one unit and one pull request, with no second pull request for docs or sequencing.

#### D607. Which sections does the guide have?

- **Recommended and approved:** Nine, in this order: Getting started; Watchlists; Analyze a ticker; Refreshes; Overview; Saved runs and comparisons; Your data and backups; Settings; The sample and Try it. Each section answers "what can I do here, and what does the screen show". The guide names no company, number or data source.
- **Why:** These are the screens a user meets, in the order a new user meets them.

#### D608. Where is the guide's source, and how does the app get it?

- **Recommended and approved:** One Markdown file, `docs/user/USING_THE_DESKTOP_APP.md`. The build imports it as raw text (Vite `?raw`) and the app renders it with the existing `HelpMarkdown`. No engine request. No generated copy is committed.
- **Why:** One source (DA2). The guide works offline and always matches the installed app.

#### D609. How does the app show it?

- **Recommended and approved:** A new route `/help/desktop-guide` with its own small view, which shares `HelpMarkdown`. The Help screen lists "Using the Desktop app" first, above the engine's guides. The trail reads Help, then the guide.
- **Why:** The engine's guide view fetches by id from the engine. Forcing a local guide through it mixes two sources.

#### D610. How do links inside the guide work?

- **Recommended and approved:** Section links are `#anchor` links inside the guide (heading ids from the headings). A link to an engine term uses `help:terms/<id>` and to an engine guide `help:documents/<id>`, as the engine's own Markdown does. Terms in the guide's plain text use these links, so each term opens its popup.
- **Why:** The link classifier and its tests already exist (`helpLinks.ts`).

#### D611. How do tests protect the links?

- **Recommended and approved:** A unit test reads the guide and fails when a `#anchor` names no heading, a link has an unknown form, or a screen's Learn more target (D615) names no heading. A browser test opens the guide and one Learn more link. A term id that the engine does not serve shows the existing not-found text, and the unit does not test it, because the Desktop has no copy of the engine's help bundle.
- **Why:** A broken link then fails the gate, not a user.

#### D612. Does the README move into the guide?

- **Recommended and approved:** Yes (DA3). The "Try it" and "Your data" README sections shrink to two sentences each and link to the guide. The README keeps Platforms, Development setup and License.
- **Why:** The text exists once.

#### D613. What does the Help search box search?

- **Recommended and approved:** Term names and definitions (from the cached help index, no request) and the guides' headings and text. A guide's text loads, once, when the user first types, for every guide in the index and for the Desktop guide, and the app caches it. A guide that fails to load shows a one-line note under the results, and the term results still show.
- **Why:** The index already carries the term text. Loading guide text on first use costs about ten requests and nothing before then.

#### D614. How does the search behave?

- **Recommended and approved:** Case-insensitive, whole-word and prefix match on each typed word, all words required. Results group as Guides (title, heading, a short extract) and Terms (name, first sentence of the definition). A guide result links to its section. A term result opens its popup. At most 30 results show, with a line that says how many more exist. No fuzzy match and no ranking beyond: title match, then heading match, then text. An empty box shows the screen as today. The box is a search field with a label, "Search Help".
- **Why:** Simple, predictable and testable. A user who needs more reads the list.

#### D615. Which screens get a Learn more link, and where does it point?

- **Recommended and approved:** One link on each main screen: Overview, Getting started, Analyze, Watchlists, a watchlist, Refreshes, a refresh (comparison and progress share one), Saved runs, a saved run, and Settings. Each points to one section of the Desktop guide. The map is a typed table in `src/api/learnMore.ts`. Help, About and Try it get no link.
- **Why:** Matches DA7. The screen where the question arises holds the answer.

#### D616. What does the link look like, and where does it sit?

- **Recommended and approved:** A shared component, `LearnMoreLink.vue`: the words "Learn more" and a book icon, below the screen heading. It opens the guide in the app, in the same window, and the trail returns to the screen. The screen reader name is "Learn more about <screen name>".
- **Why:** One look on every screen, and the link works without the network.

#### D617. How does the link work in the sample and with no engine?

- **Recommended and approved:** The same. The guide needs no engine, so the link also shows when the engine is stopped or not set up.
- **Why:** The guide helps most when something is not working.

#### D618. What happens with pull request 123's Desktop and Engine groups in Settings?

- **Recommended and approved:** The guide's Settings section has two parts that follow D605: "Desktop settings" and "Engine settings". The Settings Learn more link points to the section that opens it. This unit builds after pull request 123 merges, and it rebases onto it.
- **Why:** The guide describes what the screen shows, so it must follow the screen.

#### D619. Which engine concept guides does the Desktop guide link to?

- **Recommended and approved:** Those of DOC.1a ("Your data and backups" and "Watchlists, runs and refreshes") once DOC.1a has merged. If DOC.1b is ready first, it links no engine concept guide, and DOC.1a's unit adds the two link lines to this guide. Both units list the file as an allowed file.
- **Why:** The units run in parallel (DA13). A link to a guide that does not exist yet fails D611.

#### D620. Wording and language?

- **Recommended and approved:** The guide follows the Writing style section and the interface-text rules of `AGENTS.md`: sentences that read naturally, active voice, one term for one concept, the short suite-app names ("the Desktop app", "the Engine") and button names exactly as the screens show them. English only. The text goes through the STE audit rules before review.
- **Why:** These are the project's own rules, and the guide is interface text for a non-technical reader.

#### D621. How is the guide kept true?

- **Recommended and approved:** A test lists every button and heading name the guide quotes (in a list at the top of the test file) and checks each against the app's locale catalog. A renamed button then fails the gate. Screenshots are not used.
- **Why:** Screens change often, and screenshots go stale without a test to catch them.

#### D622. Which files may the unit change?

- **Recommended and approved:** `docs/user/USING_THE_DESKTOP_APP.md` (new), `README.md`, `src/router.ts`, `src/views/HelpView.vue`, a new `src/views/DesktopGuideView.vue`, new `src/components/LearnMoreLink.vue`, `src/api/learnMore.ts`, `src/api/helpSearch.ts`, one line in each main screen view for the link, `src/locales/en.json`, the matching unit and browser tests, `docs/project/milestones/v0.1/IMPLEMENTATION_PLAN.md` and the new slice plan. No change to `package.json`, `pnpm-lock.yaml`, `src-tauri/` or the vendored engine files.
- **Why:** The approved edit boundary (§4). A change outside it stops the work and goes to the project owner.

#### D623. What are the acceptance criteria?

- **Recommended and approved:** (1) The Help screen lists the Desktop guide first and it opens offline. (2) Search finds a term by a word of its definition and a guide by a word of its text. (3) Each main screen has one Learn more link that opens the right section. (4) The README no longer holds the first-start, sample and data text. (5) The tests of D611 and D621 pass in the gate. (6) The project owner reads the guide on a PC with the sample open, and finds every described button.
- **Why:** Each criterion is a check that someone can run.

## Appendix B: 2026-12-21 changes after the check on a PC

The project owner checked the merged unit on a Windows PC and reported these problems. Each item states the change that answers one. The project owner reviews the choices in the pull request.

#### D639. A way back inside a guide

- A link from one section of a guide to another adds the section left to the trail, for example "Using the Desktop app · Getting started". The crumb goes back to that section. A crumb for a guide keeps the section its address names. This applies to the Desktop's guide and to the Engine's guides, and it extends D380 and D381.

#### D640. The search keeps its words

- The words of the Help search are in the screen's address. A result adds the crumb "Search results for “words”", which comes back to the same results. Help in the sidebar starts with an empty box.

#### D641. One label for the search

- The box has one label, "Search the guides and the glossary", and no second line. This replaces the label of D614.

#### D642. Headings stop below the bar at the top

- The bar with the sample's banner and the trail grows when a trail appears. A screen now measures the bar before it scrolls to a heading, so the bar never covers the heading (D384).

#### D643. The Try it steps stay open

- A link in a step opens its screen with the steps in a pane between the sidebar and the screen. In a narrow window the pane is below the screen. The pane stays through every navigation until the person selects "Close steps" or leaves the sample. A term's details open on the other side, so both are readable.

#### D644. The guide's text is checked against the screens

- A browser test opens the screens that each section describes and fails when a name in bold is not on them. This strengthens D621, which finds a name anywhere in the application. The first run found wrong names and places, and the guide's text is corrected. This replaces the comparison by hand in D623, criterion 6.

#### D645. The Engine's two concept guides

- "Your data and backups" and "Watchlists, runs and refreshes" are not in Engine `0.2.0a15`. The Help screen lists them without a change here when an Engine release that has them is installed. The links of D619 are added when the Desktop requires that release. They were added on 2026-12-22, when the Desktop pinned Engine `0.2.0a17`, which has both guides.

The project owner checked the build of these changes and reported three more points, which D646 to D648 answer.

#### D646. Every screen opens at its top

- A screen opens at its top, wherever the screen before it was scrolled to. A link to a section of a guide shows the section's panel from its top edge, just below the bar. The last section has room below it, so that it can reach the top too. This applies with and without the sample's banner, and it replaces the rule of D642.

#### D647. The trail says what it is for

- The trail starts with an arrow and "Back to:", and "›" separates its links. This says that the links return, also when there is only one. This amends D380.

#### D648. The scroll bars in a narrow window

- With the Try it steps below it, the screen ends where the steps start and scrolls by itself. The scroll bar of the screen is above that of the steps, not beside it.
