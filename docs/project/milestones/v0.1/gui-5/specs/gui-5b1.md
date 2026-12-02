# Spec GUI.5b1: the SEC identity, first run and the workspace banner

- **Owning plan:** [GUI.5b in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5b-first-run-and-sample-onboarding).
- **Branch:** `feat/gui-5b1-identity-and-workspace`, from `origin/main` at `e8cb663`.
- **Decisions approved:** 2026-12-01, by the project owner: D444 to D463 ([Appendix E](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-e-2026-12-01-decisions-for-gui5b)), with D456's banner wording as he gave it.
- **Lane:** normal.

## Goal

A new user is asked once for the SEC identity, which the engine keeps and the application shows back as stored. Settings shows, replaces and removes it. A banner on every screen says when the sample workspace is in use and offers the way back. The application works against the engine that has these operations (IAN API.20 and API.21).

## Decisions

D444 and D445 (the engine release and the pin, finished before the PR is ready), D446 (compatibility), D447 (this is the first of two parts), D448 to D454 (first run, the identity, Settings, the notice), D455 to D457 (workspace state, banner and title, the switch back), D460 and D461 (no single-database or data source assumption), D462 (tests), D463 (the live check, finished in 5b2). The spec makes no decision of its own; its notes are in Appendix E's "Spec notes".

## Out of scope

- Building, opening, rebuilding or removing the sample, the first-run sample choice, Getting started's sample offer and the Try it guide (GUI.5b2: D458, D459, D463, `pnpm sandbox`).
- Pinning the engine to `0.2.0a2` and re-vendoring to its release commit (D445): done as the last commit once IAN's release exists, not before.
- Any change to the engine's repository, to Tauri capabilities, to Cargo files or to dependencies.

## Allowed files

- `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src/api/schema.ts` (the re-vendor to `a31f5b1`, first change after the spec and plan commits; the last commit re-vendors again to the release's commit)
- `src/api/client.ts`, `engine.ts`, `info.ts`, `companyAbout.ts`; new `src/api/secIdentity.ts`, `src/api/workspace.ts`
- `src/App.vue`, `src/router.ts`, `src/preferences.ts`, `src/locales/en.json`
- `src/components/SecIdentityNotice.vue`; new `src/components/IdentityForm.vue`, `FirstRun.vue`, `WorkspaceBanner.vue`; new `src/views/SettingsView.vue`
- `tests/fixtures/locales/ar-XB.json`, `tests/fixtures/api/data.ts`, `tests/fixtures/api/server.ts`
- `tests/browser/engine-mock.ts`, `fixtures.ts`, `analyze.spec.ts`, `refresh-progress.spec.ts`, `getting-started.spec.ts`, `screens.spec.ts`, `sidebar-fixed.spec.ts`; new `tests/browser/identity-and-workspace.spec.ts`
- `tests/browser/engine/real-engine.ts`, `tests/browser/engine/README.md`; new `tests/browser/engine/identity.spec.ts`
- `tests/unit/screens.test.ts`; new `tests/unit/identity-and-workspace.test.ts`, `tests/unit/setup.ts`; `vitest.config.ts` (the setup file only)
- `src-tauri/engine-pin.json` (the last commit, D445)
- `docs/project/milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md` (sequence row, GUI.5b detail, Appendix E), `docs/project/milestones/v0.1/gui-5/specs/gui-5b1.md` (this file)

## Steps

1. Commit the spec and the plan's Appendix E. Check: `pnpm docs:check` and `pnpm format:check`.
2. Re-vendor with `pnpm vendor-ian a31f5b1d9b1b8a963c9a30acf493c4e35af91e28`, as its own commit. Check: `pnpm gate:slice`.
3. The API layer (D455, D451, D457): the client sends PUT and reports the `IAN-Workspace` header of every response; `secIdentity.ts` and `workspace.ts` keep the engine's answers in memory only; `engine.ts` loads both once the information says the engine has workspaces, and a switch clears the profile and company caches. Check: unit tests in `tests/unit/identity-and-workspace.test.ts`.
4. The screens (D448 to D454, D456, D457): `FirstRun`, `IdentityForm`, `SettingsView` and the sidebar item (last, so Help stays just above About), `WorkspaceBanner` in the sticky bar, the window title, the focus read, the notice that clears without a restart, the preference that remembers the first-run screen was left (`iad.firstRunDismissed`, the only thing stored locally). Strings go through `en.json` and the pseudo-locale. Check: `pnpm gate:slice`.
5. Tests (D462): the mock engine keeps the identity and the workspace; existing screen tests start with the first-run screen already left; new browser tests; the real-engine tests of `identity.spec.ts`. Check: `pnpm test`, `pnpm test:browser`, and `pnpm test:engine` against an engine at the vendored commit, with and without an SEC identity set up outside the application.
6. Push the branch and let CI run. When IAN's release `0.2.0a2` exists: re-vendor to its commit, set `src-tauri/engine-pin.json` to its version and checksums (the file format is D424's), run `pnpm gate:slice` and `cargo test --lib`, and push.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. In particular: the SEC identity is never stored, logged or put in a URL, title or report (D452); no data source name in any string (D461); no financial calculation or engine term created in the application; no new dependency; no attribution in commits or pull-request text; a re-vendor only where this spec names it.

## Acceptance checks

- `pnpm gate:slice` and the CI checks pass.
- First run: with no identity, the screen shows; saving shows the engine's stored (trimmed) value, then Getting started opens; "Skip for now" opens Getting started without a request; neither shows again. With an identity in use from any source it does not show.
- Settings shows the stored identity, saves and removes it after asking, says an outside identity is not shown, and the missing-identity notice clears with no restart.
- With the sample active (a mock or an engine with one) the banner shows on every screen with the owner's wording, the title ends "(Sample)", and "Back to my workspace" asks, switches, and lands on Watchlists.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the last slice-check result, each acceptance result, every escalation with its table row, the `pnpm test:engine` summary and what was not run (WebKit where it is not installed; the sample against live data, which is 5b2).

## Handoff

Next: GUI.5b2 (sample build, open, rebuild, remove, the first-run sample choice, Getting started's offer, the Try it guide, `pnpm sandbox`, the live-check checklist), in a fresh thread from this spec and Appendix E. It starts from the merged `main`. Issues filed: none.

## PR text

Title: `feat(settings): keep the SEC identity in the engine and show the sample banner (GUI.5b1)`

Description: see the thread's hand-over; it refers to #36 as "Refs #36" and has no attribution.

## Change log

- 2026-12-01: first commit.
