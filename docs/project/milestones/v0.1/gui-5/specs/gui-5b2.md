# Spec GUI.5b2: the sample workspace and the Try it guide

- **Owning plan:** [GUI.5b in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5b-first-run-and-sample-onboarding).
- **Branch:** `feat/gui-5b2-sample-workspace`, from `feat/gui-5b1-identity-and-workspace` until [GUI.5b1](gui-5b1.md) merges, then rebased onto `main`.
- **Decisions approved:** 2026-12-01, by the project owner: D444 to D463 ([Appendix E](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-e-2026-12-01-decisions-for-gui5b)).
- **Lane:** normal.

## Goal

A new user can build the sample workspace (offered with the first-run screen, on Getting started and in Settings), see its progress, open it, follow the Try it guide, go back to their own workspace, and rebuild or remove the sample. It closes IAD #36.

## Decisions

D447 (this is the second part), D448 to D450 (first run and the sample choice), D457 (switching), D458 (the build screen and the states), D459 (Getting started and Try it), D460 and D461 (no single-database or data source assumption), D462 (tests), D463 (the live check, below). D336 to D338 in the v0.1 implementation plan define the Settings controls, the failed-build message and the guide. The spec makes no decision of its own.

## Out of scope

- The `pnpm sandbox` change of D340: its setup stages and tests are built around its own refresh stage, so it is its own follow-up pull request, [GUI.5b3](gui-5b3.md). The project owner was asked on 2026-12-01.
- Pinning the engine to `0.2.0a2` (GUI.5b1's last commit, D445) and any change to the engine's repository, Cargo files, Tauri capabilities or dependencies.
- A cancel for a running build (the engine has none, SW5), a progress screen shared with refreshes, and saved tick marks in the guide.

## Allowed files

- `src/api/sample.ts` (new), `src/api/workspace.ts` (open), `src/api/engine.ts`, `src/api/engineState.ts` (the sample's failure codes shown as the API words them)
- `src/components/LeaveSampleButton.vue`, `OpenSampleButton.vue`, `SampleSettings.vue` (new); `WorkspaceBanner.vue`, `FirstRun.vue`
- `src/views/SampleBuildView.vue`, `TryItView.vue` (new); `SettingsView.vue`, `GettingStartedView.vue`
- `src/App.vue` (the Try it sidebar item and the first-run destination), `src/router.ts`, `src/locales/en.json`
- `tests/fixtures/locales/ar-XB.json`, `tests/fixtures/api/data.ts` (the failure term of the sample's codes)
- `tests/browser/engine-world.ts` (new), `tests/browser/identity-and-workspace.spec.ts`, new `tests/browser/sample-workspace.spec.ts`
- `tests/browser/engine/sample.spec.ts` (new), `tests/browser/engine/README.md`
- `tests/unit/sample.test.ts` (new)
- `README.md` (the "Try it" section only)
- `docs/project/milestones/v0.1/gui-5/specs/gui-5b2.md` (this file) and the slice plan's GUI.5b detail

## Steps

1. The API layer: `sample.ts` reads and follows the build, `workspace.ts` opens and leaves, the sample's failures are shown as the API words them. Check: `pnpm test` (`tests/unit/sample.test.ts`).
2. The screens (D335 to D338, D457 to D459): the first-run choice and its destination, the build screen, the controls in Settings, Getting started's block, the guide and its sidebar item (only while the sample is open). Strings go through `en.json` and the pseudo-locale. Check: `pnpm gate:slice`.
3. Tests (D462): the mock engine keeps the sample (`engine-world.ts`); new browser tests for every state and control; the real-engine test, which needs the providers and an SEC identity and is skipped without them. Check: `pnpm test`, `pnpm test:browser`, `pnpm test:engine`.
4. README and the real-engine README. Check: `pnpm docs:check` and `pnpm format:check`.
5. Push the branch and let CI run.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. In particular: the application never builds, copies or deletes a database (D332); no data source, company or number in the guide or any string (D459, D461); no new dependency; no attribution in commits or pull-request text.

## Acceptance checks

- `pnpm gate:slice` and the CI checks pass.
- First run: after saving an identity the sample choice is checked; Continue starts the build and shows its progress. Skipping offers no sample.
- Settings: build (needs an identity), rebuild, open (asks, fresh copy), back to my workspace, remove (asks, refused while open). Failed and outdated states show what they are.
- Getting started offers the right next step in each state; while the sample is open the Try it item and guide show, six steps each linking its screen.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files (plus GUI.5b1's until it merges).

## Report

The commit, the diff stat, the last slice-check result, each acceptance result, every escalation with its table row, the `pnpm test:engine` summary (the sample test is skipped where the providers cannot be reached, and the report says so), and what was not verified: the live build against the providers, which is the project owner's check (D463).

## Handoff

The live check of D463 is the owner's: run a build with the `0.2.0a2` engine, enter a real identity on the first-run screen, build the sample with live data, walk the six Try it steps, refresh inside the sample, go back and confirm the own workspace is unchanged and the identity still shows in Settings. The next unit is GUI.5d (needs IAN API.25), then GUI.5e; the `pnpm sandbox` follow-up (D340) can go any time after 5b2. Issues filed: none.

## PR text

Title: `feat(sample): build, open and try the sample workspace (GUI.5b2)`

## Change log

- 2026-12-01: first commit.
