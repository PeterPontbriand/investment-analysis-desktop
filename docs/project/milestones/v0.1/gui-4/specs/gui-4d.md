# Spec GUI.4d: "About the company" in the ticker details panel

- **Owning plan:** [GUI.4 slice plan](../GUI_4_HELP_IN_PLACE_SLICE_PLAN.md), sequence row `GUI.4d`, a new section "GUI.4d" under Sub-slices and the records D416 to D418 at the end of Appendix A, all written by step 2 of this spec.
- **Branch:** `feat/gui-4d-company-about`, from `origin/main` at `91c9f14` (or the newer `origin/main` when the branch is made; the implementer reports which).
- **Decisions approved:** 2026-11-29, by the project owner: engine decisions AB1 to AB18 (AB12 and AB14 amended). The text of AB12 to AB14 is in the checkout at `.tmp/company-about-AB12-AB14.md` (untracked, never committed); step 2 copies it into D416 to D418 with their wording unchanged.
- **Lane:** normal.
- **Tracking issue:** [#67](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/67).
- **Engine side:** IAN API.27, merged as engine `main` commit `18240927a74785a6ce87589b9c67abd9024ea8b4` (engine #332, issue #331); record A.28 in the engine's API plan.

## Goal

The ticker details panel of a current ticker shows an "About the company" section: the description, website, country, employees, chief executive and industry the engine holds, with when they were checked and which source gave them, and a button to look them up or check again. IAD #67 closes.

## Decisions

- **D416 (AB12): layout.** Under the existing lines of the panel, a section with a heading, then the description (in full when it fits in ten lines; a longer one is cut at ten lines with "Show more" and "Show less", which appear only when text is actually cut), then labelled lines Website (an external link, D368), Country, Employees (written for the person's locale), Chief executive (name, and the title when there is one) and Industry; then the line "Checked (date) from (source)" and a note that the details are current and not part of any analysis, linking to its term. The hover preview is unchanged.
- **D417 (AB13): when it asks.** Opening the panel reads the stored details (`GET /v1/company-about/{ticker}`). With none stored the section offers one button, "Look up company details"; with some stored it offers "Check again". A lookup (`POST .../lookup`) runs only when the person presses the button and its result replaces the shown details and the cached copy. A lookup that finds nothing says so in investor words; a failure uses the existing failure display with Try again. Nothing is fetched by hovering, by a refresh or by an analysis.
- **D418 (AB14, desktop half): wording.** Strings go through the existing catalog and name no internal concept. No source name is written into any string: the source in "Checked (date) from (source)" is looked up from the document's `provider_id` in the engine's provider names, exactly as the existing "Checked" line does, falling back to the identifier.
- **Concrete readings within the approved text (the spec author's, U1):** (a) the section is shown only in a panel opened for a current ticker, never for a run's identity (AB1: a saved run never shows these details; it also avoids relabelling a past run with today's company); (b) it is shown whether or not the ticker has a stored instrument profile; (c) every field is optional, because real answers are partial (NTR.TO has no employees count, SPY only a description); (d) a lookup whose answer is 404 `provider_no_data` is not a failure screen: it shows the "none found" message; (e) the section heading and the industry label are term triggers for the engine's glossary entries `company-about` and `company-industry`; (f) the website is a link only when its address is https, because the opener allows https only (D368); other addresses are shown as text; (g) a lookup that finds nothing keeps the details already shown and adds the none-found message beneath them.

## Out of scope

- Company details in the hover preview, in a table or for a run's identity; SEC EDGAR facts; a founded year; sector, history, editing or removing details (removal of all data is IAD #59).
- Any engine change, any new dependency, `pnpm-lock.yaml` or Cargo change, anything under `src-tauri/`.
- GUI.5b and GUI.5c; the sidebar's other items.

## Allowed files

- `docs/project/milestones/v0.1/gui-4/specs/gui-4d.md` (this spec; changed only by the spec author's corrections and step 9's change-log line).
- `docs/project/milestones/v0.1/gui-4/GUI_4_HELP_IN_PLACE_SLICE_PLAN.md` (step 2's records and the row's status).
- `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src/api/schema.ts` (written by `pnpm vendor-ian` only).
- New `src/api/companyAbout.ts`; `src/api/engine.ts` (the new `companyAbout` member only).
- New `src/composables/useCompanyAbout.ts`; new `src/components/CompanyAboutSection.vue`, and a helper component only if the clamped description needs one (`ClampedText.vue`).
- `src/components/TickerDetailsBody.vue` (render the section for a current-ticker source only).
- `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`.
- New `tests/fixtures/api/companyAbout.ts`; `tests/fixtures/api/data.ts`, `tests/fixtures/api/help.ts` (the two glossary terms and the mock routes' data only); `tests/browser/engine-mock.ts`; `tests/browser/ticker-details.spec.ts` (the preview-asks-nothing check, and the panel-heading locators).
- `tests/browser/engine/ticker-details.spec.ts` (the panel-heading locator change only).
- New `tests/browser/company-about.spec.ts`, `tests/browser/engine/company-about.spec.ts`, `tests/unit/company-about.test.ts`; `tests/browser/engine/real-engine.ts` (only where a helper is needed); `tests/unit/fixture-formats.test.ts`.
- `src/i18n/format.ts` only if no existing function formats a whole count (`formatCount` exists and should be used).

A file the new types or the layout force a change in that is not listed is an escalation to the spec author, who may add it.

## Steps

1. **Spec and branch.** Commit this spec to the branch (the spec author puts it in the checkout). `pnpm docs:check` and `pnpm format:check`.
2. **Record the decisions.** In the GUI.4 plan: add the row `GUI.4d` (`Next`) to the sequence table, a section "GUI.4d — Company details in the ticker panel" under Sub-slices (problem, decision, scope, branch, detail linking this spec), and at the end of Appendix A a section "GUI.4d: company details" with D416 to D418 (AB12 to AB14 from `.tmp/company-about-AB12-AB14.md`, wording unchanged, with the amendments of 2026-11-29 shown as in that file) and one line saying the engine's decisions are in its API plan A.28. Check: `pnpm docs:check`.
3. **Re-vendor, as the first code change.** In the engine checkout, `git checkout 18240927a74785a6ce87589b9c67abd9024ea8b4` (it must be on that checkout's `origin/main`), then `pnpm vendor-ian 18240927a74785a6ce87589b9c67abd9024ea8b4`. Only `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md` and `src/api/schema.ts` change. Commit it alone, naming the commit. Check: `pnpm gate:slice`. A different commit is an escalation.
4. **The data layer.** `src/api/companyAbout.ts`: `read(ticker)` returns the stored document or "none" (404 `company_about_not_found`), `lookUp(ticker)` returns the document or "none found" (404 `provider_no_data`), both keyed by the engine's trimmed, upper-cased ticker, cached per ticker; a failed request is not cached; a lookup replaces the cached copy. Expose it as `engine.companyAbout`. Do not clear it on refreshes (nothing there changes it). `useCompanyAbout(source)` loads for a current-ticker source and reloads when the ticker changes, like `useTickerDetails`. Check: `pnpm typecheck`, `pnpm lint`.
5. **The section.** `CompanyAboutSection.vue` as D416 and D417 say, inside `TickerDetailsBody.vue` below the existing lines for `source.kind === 'currentProfile'` only. Heading level follows the panel's heading structure. The description text keeps its line breaks, carries no HTML, and is cut by CSS line clamping at ten lines; the buttons appear only when the text overflows (measure on mount and when the panel's width or text size changes). Website uses `ExternalLink` and shows the address as served. Employees uses `formatCount`. Missing fields have no line. If all six are missing the section shows the "none found" message. The Look-up button follows `TickerDetailsBody`'s existing busy and failure handling (`useAction`, `ActionFailure`). Logical CSS properties only; it must work in the right-to-left pseudo-locale and at the text zoom's largest size. All strings in `en.json` under `companyAbout.*` (heading, labels, buttons, none found, checked line, current-details note) and mirrored in `ar-XB.json`. Check: `pnpm gate:slice`.
6. **Glossary terms.** The heading and the Industry label are `TermTrigger`s (`term-id` `company-about` and `company-industry`); add the two terms to the mock help data. The note links to `company-about`.
7. **Tests.** Unit (`company-about.test.ts`): read and lookUp caching, 404 mapping, a failed request not cached, the lookup replacing the cache, fixture format. Browser (`company-about.spec.ts`, mock engine): a current-ticker panel with all fields; with only a description; with none stored (the button), then a lookup; "Check again" replacing details; a lookup that answers 404 `provider_no_data` (none-found message, not a failure screen); a lookup failure with Try again; a long description cut with Show more and Show less, a short one with neither; the panel opened for a run's identity shows no section and asks for no company details; hovering a ticker asks for none (in `ticker-details.spec.ts`); right-to-left; the source name taken from `provider_id`, with the fallback to the identifier. Real engine (`engine/company-about.spec.ts`): look up a known ticker through the panel, see the heading, a description and the checked line; skipped, with the reason, when no provider can be reached, as the other real-engine tests do. Check: `pnpm gate:slice`.
8. **Finish.** `pnpm gate:slice`, and `pnpm test:engine` against the engine checkout at the vendored commit. Push the branch and report. After the spec author's clean review, the implementer opens the pull request with the PR text.
9. **Change log.** One dated line for each correction made to this spec after its first commit.

## Norms and safeguards

- Escalate by [`AGENTS.md`](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit). No new dependency, no lockfile or Cargo change, nothing under `src-tauri/`, no attribution on GitHub.
- The re-vendor is the first code change and names one commit; a different commit is an escalation.
- No calculation or reading of the details in the GUI: the values are shown as the engine serves them. Only labels, buttons and messages are the application's own, in the catalog. No source name in any string (D418).
- The application never reads the engine's database and never contacts Yahoo.

## Acceptance checks

- `pnpm gate:slice` passes after steps 4 to 7; `pnpm test:engine` finishes and its summary, with every skip and its reason, is in the report.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files, and under `vendor/` only `openapi.json` and `SOURCE.md`; `grep -n "18240927a74785a6ce87589b9c67abd9024ea8b4" vendor/ian/SOURCE.md` finds the commit.
- `pnpm sandbox`: open the details panel of `KO`, press "Look up company details", and see the six details, the checked line and the note; open it for `NTR.TO` and see the details without an employees line; open a run's identity and see no section.

## Report

Commit hash, diff stat, last slice-check result, each acceptance check, the `pnpm test:engine` summary, the `pnpm vendor-ian` summary, every change in `src/` outside the new files and `TickerDetailsBody.vue` with the reason, and every escalation with its table row. It ends with "Try it": the three `pnpm sandbox` steps above.

## Handoff

Nothing in this unit changes the managed engine (GUI.5a2) or packaging. GUI.5c is next and needs a Mac. The engine's first pre-release (API.26) should be cut now that API.27 has merged, so the first installable engine already serves the company details. The panel's website link opens https addresses only (D368); an http address is shown as text. The engine's decisions are in its API plan record A.28.

## PR text

Title: `feat(gui-4d): show the company details in the ticker details panel (GUI.4d)`

Description:

```markdown
Closes #67

## What

The ticker details panel of a current ticker now has an "About the company" section: the description, website, country, employees, chief executive and industry, with when they were checked and which source gave them. Opening the panel reads what is stored; a button looks the details up or checks them again. Nothing is fetched by hovering, by a refresh or by an analysis, and a run's identity shows no section.

This is GUI.4d (spec in `docs/project/milestones/v0.1/gui-4/specs/gui-4d.md`). It re-vendors the engine's API description to engine `main` at `18240927a74785a6ce87589b9c67abd9024ea8b4` (engine #332, which adds the company details). The GUI.4 plan records D416 to D418.

## Checks

- `pnpm gate:slice` passes.
- `pnpm test:engine` against the engine at the vendored commit: see the implementer's report.
```

## Change log

- 2026-11-29: the two ticker-details browser specs are allowed for the panel-heading locator change (the new section adds a second heading); approved by the spec author (U1).
- 2026-11-29: readings (f) and (g) added after the spec author's review (an http website link would do nothing; a lookup that found nothing hid stored details); approved by the spec author (U1).
