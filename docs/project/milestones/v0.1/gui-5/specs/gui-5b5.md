# Spec GUI.5b5: the prebuilt sample

- **Owning plan:** [GUI.5b in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5b-first-run-and-sample-onboarding).
- **Branch:** `feat/prebuilt-sample-desktop`, from `main`.
- **Decisions approved:** 2026-12-02, by the project owner: D464 to D472 ([Appendix F](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-f-2026-12-03-decisions-for-the-prebuilt-sample)), with the engine's PS1 to PS12.
- **Lane:** normal.

## Goal

The sample workspace opens at once, offline, from the sample the engine ships. The application no longer builds, rebuilds or removes a sample. It closes IAD #77.

## Decisions

D464 to D472. The spec makes no decision of its own. Concrete points inside them:

- `src/api/sample.ts` is deleted. The workspace document (`GET /v1/workspace`, `schema_version` 2) carries `sample: { available, built_on, definition_version }`; the application reads only `available` and `built_on`.
- Settings' Sample workspace section shows Open sample workspace (disabled with a plain line when `available` is false, answered as `sample_unavailable`) and Back to my workspace while open. Getting started shows the same open action.
- An engine whose workspace document is `schema_version` 1 gets the "needs updating" line instead of the section (D468).
- Try it shows the snapshot line from `built_on` and, when no identity is set, the existing identity notice above the steps; its two live steps read "Add a Momentum entry" and "Refresh the sample watchlist".
- `pnpm sandbox` loses its sample stages and keeps the two watchlists of its own (D469).

## Out of scope

The engine, its release, any dependency, Cargo files and Tauri capabilities. The first-run screen's identity part, Settings' identity part, the banner and the window title are unchanged.

## Allowed files

- `src/api/sample.ts` (deleted), `src/api/workspace.ts`, `src/api/engine.ts`, `src/api/engineState.ts`, `src/api/info.ts`, `src/api/schema.ts`
- `src/components/SampleSettings.vue`, `OpenSampleButton.vue`, `FirstRun.vue`, `LeaveSampleButton.vue`; `src/views/SampleBuildView.vue` (deleted), `TryItView.vue`, `GettingStartedView.vue`, `SettingsView.vue`
- `src/App.vue`, `src/router.ts`, `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`
- `vendor/ian/*`, `src-tauri/engine-pin.json`
- `tests/browser/engine-world.ts`, `engine-mock.ts`, `identity-and-workspace.spec.ts`, `sample-workspace.spec.ts`, `getting-started.spec.ts`; `tests/browser/engine/sample.spec.ts`, `identity.spec.ts`, `README.md`
- `tests/unit/sample.test.ts` (deleted), `identity-and-workspace.test.ts`; `tests/fixtures/api/data.ts`, `server.ts`
- `tools/sandbox/commands.ts`, `setup.ts`, `sandbox.ts`; `tests/tools/sandbox.test.ts`, `sandbox-fixtures.ts`, `sandbox-engine.test.ts`
- `README.md` (the "Try it" section), `docs/project/SMOKE_TESTING.md`, `docs/project/CHARTER.md` (the Settings line), the v0.1 implementation plan (D335, D337 rows), the GUI.5 slice plan and this file

## Steps

1. Re-vendor at engine commit `f15f8a0` (tag `v0.2.0a4`) and pin `0.2.0a4` with the release's checksums. Check: `pnpm vendor-ian`, `pnpm gate:slice`.
2. The API layer and screens (D464 to D467). Check: `pnpm test`, `pnpm gate:slice`.
3. Tests (D470) and the sandbox (D469). Check: `pnpm test`, `pnpm exec vitest run tests/tools`, `pnpm test:browser`.
4. Docs (D471). Check: `pnpm docs:check`, `pnpm format:check`.
5. Push the branch and let CI run.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. No data source, company or number in any string (D461); the application never builds, copies or deletes a database (D332); no new dependency; no attribution in commits or pull-request text.

## Acceptance checks

- `pnpm gate:slice` and the CI checks pass on all three systems.
- Opening the sample needs no build and no identity; no Build, Rebuild or Remove control exists; Try it shows the snapshot date.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the last slice-check result, each acceptance result, and what was not verified: the live Momentum add and refresh on a real engine, which is the owner's check (D463).

## Handoff

The owner restarts the application so it installs or finds `0.2.0a4` (Repair if it shows another version), opens the sample from Getting started or Settings, walks Try it steps one to four offline, adds a Momentum entry and refreshes it with an identity saved, goes back and confirms the own workspace is unchanged. Issues: closes #77.

## PR text

Title: `feat(sample): open the engine's prebuilt sample and drop the sample build (GUI.5b5)`

## Change log

- 2026-12-03: first commit.
- 2026-12-03: implemented; sandbox reduced to its two empty watchlists (D469); README and smoke-testing notes updated; closes IAD #77.
