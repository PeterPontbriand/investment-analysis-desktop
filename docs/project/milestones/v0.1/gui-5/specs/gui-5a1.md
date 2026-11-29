# Spec GUI.5a1: re-vendor to the current engine and show its new content

- **Owning plan:** [GUI.5a in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5a-managed-engine-installation-and-lifecycle); decisions D396 to D407 in that plan's Appendix C, written by step 2 from the approved GUI.5a decision list.
- **Branch:** `feat/gui-5a1-revendor-api-23-24`, from `origin/main` at `dab700f` (or the newer `origin/main` when the branch is made; the implementer reports which).
- **Decisions approved:** 2026-11-28 (D396 to D407, by the project owner). D415, which amends D397's commit, is approved with this spec's first commit (see Decisions).
- **Lane:** normal.

## Goal

The desktop reads the engine at its current `main`: a ticker that SEC EDGAR's list lacks (NTR.TO) shows its new warning when added, the four Canadian venues show by their names, and a run with no number shows the engine's four-part explanation with term help. IAD issues #54, #61 and #62 close.

## Decisions

- D396: GUI.5a is split; this unit is GUI.5a1 and GUI.5a2 (the managed engine) is the next unit.
- D397: one re-vendor, and the issues' own "Expected" lists are this unit's scope; nothing more is added. #54 is the entry warning and the venue names; #61 is the explanation.
- D415 (new, amends D397's commit only): the re-vendor target is IAN `main` at `c8e44d38b0bd919715637c6d77b521937b797e8b` (2026-11-28, the merge of engine #329), not `5372723`. Reason: two engine changes merged after `5372723` that the desktop needs: the reworded glossary of #62 (engine #326) and the "result, not number" wording (engine #329, issue 328). Both `5372723` and the target contain API.23 (engine #308) and API.24 (`88b55813`). Compared with `9d44f35`, only two description strings of the OpenAPI document differ, so the generated types change only in comments.
- D406: IAD #24 is not in this unit; it moved to GUI.5c.

D396 to D407 and D415 are recorded verbatim in Appendix C of the GUI.5 plan by step 2. D398 to D405 and D407 belong to GUI.5a2 and are not implemented here.

## Out of scope

- Everything of GUI.5a2: the managed engine, `uv`, the setup screen, discovery order, the engine pin, checksums, repair, and any Rust or `src-tauri/` change.
- Issue #24 (macOS quit).
- Showing a run's `reason` text: the application does not show it today (the engine's text tabs and the JSON tab do), and this unit adds only the explanation (D397). The explanation shows under the headline, where a run with no number reads.
- Explanations on the compare screen, the refresh screens or anywhere other than the run detail screen.
- The warning's `message` and `arguments`: the entry-warning line stays the ticker plus the warning's term name, as D282 and the two existing codes show it.
- Any new dependency, `pnpm-lock.yaml` or Cargo change, and any change to `vendor/` other than the three files the re-vendor tool writes.
- Reading the help bundle's wording: the application fetches it from the engine, so #62 changes no file beyond the commit that `SOURCE.md` names.

## Allowed files

- `docs/project/milestones/v0.1/gui-5/specs/gui-5a1.md` (this spec; changed only by the spec author's corrections and by step 8's change-log line)
- `docs/project/milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md` (step 2's patch, and the GUI.5a1 row's status in step 8)
- `docs/project/milestones/v0.1/IMPLEMENTATION_PLAN.md` (the GUI.5 section's status and branch lines only, if they name the GUI.5a branch)
- `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src/api/schema.ts` (written by `pnpm vendor-ian` only)
- `src/views/RunDetailView.vue`
- `src/components/RunExplanation.vue` (new)
- `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`
- `tests/fixtures/api/` (every file in the folder, for the regenerated types and the new fixtures)
- `tests/browser/engine-mock.ts`, `tests/browser/add-entries-warnings.spec.ts`, `tests/browser/compare-detail.spec.ts`, `tests/browser/ticker-details.spec.ts`
- `tests/browser/run-explanation.spec.ts` (new)
- `tests/browser/engine/ticker-details.spec.ts`, `tests/browser/engine/run-explanation.spec.ts` (new), `tests/browser/engine/real-engine.ts` (only where a helper is needed)
- `tests/unit/terms.test.ts`, `tests/unit/fixture-formats.test.ts`, `tests/unit/run-explanation.test.ts` (new)
- `src/composables/useEntryWarnings.ts`, `src/api/terms.ts` (only where the regenerated types require a change)

A file the regenerated types force a change in that is not listed is an escalation to the spec author, who may add it (D408).

## Steps

1. **Spec and branch.** Commit this spec to the branch (the spec author sends it when it is saved to the repository). `pnpm docs:check` and `pnpm format:check`.
2. **Record the decisions.** In the GUI.5 slice plan: replace the GUI.5a row with two rows, GUI.5a1 (`Next`) and GUI.5a2 (`Planned`), keeping the table's one-Next rule; give the GUI.5a section two labeled parts, 5a1 with branch `feat/gui-5a1-revendor-api-23-24` and 5a2 with branch `feat/gui-5a2-managed-engine`, each linking its spec (5a2's does not exist yet: say "No spec yet."); add a GUI.5c scope sentence naming #24 (D406). Add "Appendix C: 2026-11-28 decisions for GUI.5a" whose text is the file `gui-5a-records.md`, which the spec author sends with this spec (it holds D396 to D407 verbatim from the approved decision list, and D415); append it after Appendix B, and never reword it. D415 reads: "Re-vendor to IAN `main` at `c8e44d38b0bd919715637c6d77b521937b797e8b`, not `5372723` (D397), because the reworded glossary of #62 (engine #326) and the \"result, not number\" wording (engine #329) merged after `5372723`. Compared with `9d44f35`, only two description strings of the OpenAPI document differ." Check: `pnpm docs:check`, `pnpm format:check`.
3. **Re-vendor, as the first code change.** `pnpm vendor-ian c8e44d38b0bd919715637c6d77b521937b797e8b` (the engine checkout needs that commit on its `origin/main`). Only `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md` and `src/api/schema.ts` change. Commit it alone, naming the commit in the message. Check: `pnpm gate:slice` is expected to fail on type errors in fixtures until step 4, so this step's check is the tool's printed summary and `git --no-pager diff --stat`. The summary must list, as added: `ticker_not_in_sec_list`; venue codes `tsx`, `tsxv`, `cboe_canada`, `cse`; schema `ExplanationPart`; and `explanation` on the five strategy documents. If it lists anything else (a path, a removed value, a status code), escalate.
4. **Make the types compile.** Fix what the regenerated types require, only in allowed files: every strategy-document fixture (`tests/fixtures/api/`, notably `documentOf` in `compare.ts` and the document in `server.ts`) gains `explanation: null`; `schema_version` values follow the vendored description (Momentum 15, Graham Number 16, Graham Growth 16, FCF Growth 16, Piotroski 7) where a fixture states a strategy document's version. Check: `pnpm gate:slice`.
5. **The entry warning and the venues (#54).** No new screen and no new component. Add the three terms to the mock help data in `tests/fixtures/api/data.ts`: `EntryWarningCode.ticker_not_in_sec_list` → `entry-warning-ticker-not-in-sec-list`, and `ListingVenue` `tsx`, `tsxv`, `cboe_canada`, `cse` → `listing-venue-tsx`, `listing-venue-tsxv`, `listing-venue-cboe-canada`, `listing-venue-cse`, each with a name and definition modeled on the engine's entries (the engine's glossary in the vendored commit is the model; copy no wording the application shows from the fixture into `src/`). Add a typed fixture `notInSecList(ticker)` beside `notRecognized` and `notChecked` in `tests/fixtures/api/actions.ts` (code `ticker_not_in_sec_list`, `arguments` `ticker` and `strategies`, `message` the filled template as the engine serves it). The existing code paths already show a warning by `TermName code-set="EntryWarningCode"` and a venue by `VenueName`; make a change in `src/` only if a test shows one is needed, and then say which in the report. Check: `pnpm gate:slice`.
6. **The explanation (#61).** Create `src/components/RunExplanation.vue`, taking the run document's `explanation` (the part object or null). With null it renders nothing. Otherwise it renders a section whose heading is a `TermTrigger` (`kind` text) with `term-id` from `explanation.term` and the name `runDetail.explanation.heading` ("No result for this run"), then one `dl` row for each non-null part, in this order, each label from the catalog (`runDetail.explanation.needs`: "What the analysis needs"; `.found`: "What was found"; `.whyNoNumber`: "Why there is no result"; `.youCan`: "What you can do"). The values are the engine's strings, shown as served with `lang` set from the document's content language, as the warnings list does. A part that is null is left out, with its label. In `RunDetailView.vue`, show the component after the headline block and before the warnings section, only when the full document loaded (`state.data.document.ok`); when it did not, show nothing, as for warnings. The term id comes from the served document, so `labelTerms.ts` does not change. Add the strings to `en.json` and the pseudo-locale `ar-XB.json`. Check: `pnpm gate:slice`.
7. **Tests.** Unit: `run-explanation.test.ts` covers null (nothing), all four parts in order, one null part left out with its label, and the term id taken from `explanation.term`; `terms.test.ts` covers the new warning code and one Canadian venue code (`tsx`) resolving to their term ids, and an unknown venue still resolving to no term. Browser (mocked): `add-entries-warnings.spec.ts` adds a case for `ticker_not_in_sec_list` (term name and `data-term-id="entry-warning-ticker-not-in-sec-list"`, like the two existing cases); `ticker-details.spec.ts` shows a `tsx` listing as the term's name, with the term's panel opening; `run-explanation.spec.ts` shows a run with all four parts, a run with a null part, and a run with `explanation: null` showing no section, and that the heading opens the term's help. Expected text is read from the catalog and the fixtures, never typed literally. Real engine: `engine/ticker-details.spec.ts` adds `NTR.TO` with Graham Number and expects the warning line with the term name the engine serves for `entry-warning-ticker-not-in-sec-list` (skipped with the existing no-providers reason when the engine could not check the ticker); `engine/run-explanation.spec.ts` analyzes `NTR.TO` with Graham Number, saved, and compares each part shown on the run detail screen with the same part in `GET /v1/runs/{id}`, and the heading's term with its `term`. Neither test hard-codes provider data. Check: `pnpm gate:slice`, then `pnpm test:engine` to completion.
8. **Finish.** Run `pnpm gate:slice`, and `pnpm test:engine` against an engine checkout at the vendored commit; leave the GUI.5a1 row `Next`; the merge ends the unit. Push the branch and report. After the spec author's clean review, the implementer opens the pull request with the PR text.

## Norms and safeguards

- Escalate by [`AGENTS.md`](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit). No new dependency, no lockfile or Cargo change, nothing under `src-tauri/`, no attribution on GitHub.
- The re-vendor is this unit's first code change and names one commit (D415); a different commit is an escalation.
- No financial calculation or label in the GUI: the explanation's words and the warning's term come from the engine; only the four part labels and the heading are the application's own, in the message catalog.
- User-facing strings only in the catalog; tests read expected text from it with the locale pinned.
- Do not document the new engine content anywhere the application's own help covers: the engine owns those explanations.

## Acceptance checks

- `pnpm gate:slice` passes after steps 4 to 7.
- `pnpm test:engine` finishes; its summary is in the report, with every skip and its reason. NTR.TO tests skip only for the no-providers reason.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files, and under `vendor/` only `openapi.json` and `SOURCE.md`.
- `grep -n "c8e44d38b0bd919715637c6d77b521937b797e8b" vendor/ian/SOURCE.md` finds the commit line.
- `pnpm sandbox`: the Add entries flow with `NTR.TO` and a Graham Number run of it show the warning and the explanation (the Try it section says where).

## Report

Commit hash, diff stat, the last slice-check result, the result of each acceptance check, the `pnpm test:engine` summary, the `pnpm vendor-ian` summary, every change made in `src/` outside the new component and `RunDetailView.vue` with the reason, and every escalation with its table row. The report ends with "Try it": add `NTR.TO` to a watchlist under Graham Number and look at the warning line; open that run and read "No result for this run"; open a ticker's details for a Canadian-listed ticker and look at its venue.

## Handoff

Filled by the spec author before the pull request opens.

## PR text

Title: `feat(gui-5a1): re-vendor to the current engine and show its new content (GUI.5a1)`

Description:

```markdown
## What

Re-vendors the engine's API description to IAN `main` at `c8e44d38b0bd919715637c6d77b521937b797e8b` (the merge of engine #329), which contains API.23 and API.24, and shows the new content:

- Adding a ticker that SEC EDGAR's list lacks (such as NTR.TO) shows the new warning through the existing entry-warning line, with its term help.
- Ticker details and runs name the four Canadian venues by their terms.
- A run with no number shows "No result for this run" under its headline: what the analysis needs, what was found, why there is no result and what you can do, with the term's help.

This is GUI.5a1 of the GUI.5 slice plan (spec in `docs/project/milestones/v0.1/gui-5/specs/gui-5a1.md`). The managed engine is GUI.5a2. The plan now records D396 to D407 and D415, which sets the re-vendor commit to the one that includes the reworded glossary and the engine's "result" wording.

## Checks

- `pnpm gate:slice` passes.
- `pnpm test:engine` against the engine at the vendored commit: see the implementer's report.

Closes #54, #61, #62
```

## Change log

- 2026-11-28: the heading and one label read "result", not "number" (project owner, option 3): "No result for this run" and "Why there is no result". The engine's own wording is raised with IAN, and the merge waits for it.
- 2026-11-28: the re-vendor target moved to `c8e44d38b0bd919715637c6d77b521937b797e8b`, with the project owner's approval on 2026-11-28 (D415 amended).
- 2026-11-28: the unit's new real-engine test saves a run beside the fixture's, so the existing tests in `engine/ticker-details.spec.ts` pick their saved-run row by ticker, not the first row; found by the project owner's run on 2026-11-28.
