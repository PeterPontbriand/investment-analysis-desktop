# Spec GUI.5d: database care

- **Owning plan:** [GUI.5d in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5d-database-care).
- **Branch:** `feat/gui-5d-database-care`, from `main` at `c98feed`.
- **Decisions approved:** 2026-12-03, by the project owner: D473 to D488 ([Appendix G](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-g-2026-12-03-decisions-for-gui5d)), with the engine's DC1 to DC20.
- **Lane:** normal.

## Goal

When the saved data needs its one-time update, the application says so and makes it, after the engine has made a backup, instead of stopping at a failure. Settings has a Your data section to make, list, delete and restore backups and to remove all data. It closes IAD #59.

## Decisions

D473 to D488. The spec makes no decision of its own. Concrete points inside them:

- `src/api/database.ts` holds the one copy of `GET /v1/database` and the operations `backups`, `upgrade`, `restore` and `erase`. A 404 or 405 for `/v1/database` means an engine without them: `supported` is false (D474). After an upgrade, a restore or an erase it drops what the screens cached, reads the information, the workspace and the identity again, and looks for a running refresh again (D457, D481).
- The status is read alone, straight after the information and before the workspace, the identity or any screen: the engine can answer concurrent requests badly while the data needs its update (found against a real 0.2.0a1 database). Screens wait for that first answer (`checked`). A request that fails with `database_upgrade_required` reads the status again (D475).
- `DataUpgrade.vue` is shown in place of every screen while `upgradeNeeded`, until the person continues. After a failed update it offers restoring the newest `before_upgrade` backup (D476).
- `DataSettings.vue` is the Your data section: backups newest first with a kind in words, size and time, no id or path (D480); Restore and Delete confirmations (D481); Remove all my data behind a ticked box (D482), after which the first-run preference is cleared and the first-run screen shows again (D483).
- Failure messages are chosen by code from the catalog (D484); the launch messages for a database that cannot start are reworded in investor words (D477, D484).
- The pin moves to 0.2.0a5 (wheel `94688417d6a35815b8486af252f1eb5cf6269d1256af49bac9b79e80192062e6`, requirements unchanged) and the API description to engine commit `354d7e1` (D474).

## Out of scope

The signed updater and the update confirmation (GUI.5f, D473); in-app recovery for a database newer than the application (D477); a diagnostic report (D487); the engine and any dependency; Cargo files and Tauri capabilities; the sandbox.

## Allowed files

- `src/api/database.ts` (new), `client.ts`, `engine.ts`, `engineState.ts`, `schema.ts`; `src/i18n/format.ts`, `src/preferences.ts`
- `src/components/DataUpgrade.vue` and `DataSettings.vue` (new), `ConfirmDialog.vue`; `src/views/SettingsView.vue`; `src/App.vue`; `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`
- `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src-tauri/engine-pin.json`
- `tests/unit/database.test.ts` (new), `engine-state.test.ts`, `preferences.test.ts`; `tests/fixtures/api/data.ts`, `server.ts`
- `tests/browser/data-care.spec.ts` (new), `engine-mock.ts`, `engine-world.ts`, `identity-and-workspace.spec.ts`; `tests/browser/engine/database.spec.ts` (new), `README.md`
- `README.md` (the Your data section), `docs/project/RELEASE_SIGNING.md` (one sentence), the GUI.5 slice plan and this file

## Steps

1. Re-vendor at engine commit `354d7e1` (tag `v0.2.0a5`), regenerate the types and pin `0.2.0a5` with the release's checksums. Check: `pnpm gate:slice`.
2. The database cache, the update screen and the Your data section (D475 to D483), their catalog strings, and the wording of D484. Check: `pnpm test`, `pnpm typecheck`.
3. Tests (D488): unit, mocked browser, real-engine. Check: `pnpm test`, `pnpm test:browser`, `pnpm test:engine`.
4. Docs (the plan, README, this file). Check: `pnpm docs:check`, `pnpm format:check`.
5. Push the branch and let CI run.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. The application never reads, copies, backs up or deletes a database (D332); no database path, backup id, data source name or internal concept in any string (D485); no new dependency; no attribution in commits or pull-request text.

## Acceptance checks

- `pnpm gate:slice` and the CI checks pass on Linux for the pull request and on all three systems after the merge.
- Against a real 0.2.0a5 engine whose database is older, the update screen shows, makes the update with a backup first, and continues; Settings' Your data lists, makes, deletes and restores backups; Remove all my data leaves the engine's status `missing` and the first-run screen showing.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the last slice-check result, each acceptance result, and what was not verified: Windows and macOS runs, WebKit locally, and the owner's check of a copy of a real older database (D488).

## Handoff

The owner restarts the application so it installs 0.2.0a5 (Repair if it shows another version); with a copy of a real older database, the update screen appears and its backup is listed in Settings. Removing all data is tried only on a throwaway data folder. Open for the engine: concurrent requests against a database that needs its update can fail with `database_io_error` or `execution_error` (the application avoids them by reading the status first); and an incompatible database stops the engine from starting, so the application cannot offer restoring an older backup. Issues: closes #59. Next unit: GUI.5f (app updates) after GUI.5e.

## PR text

Title: `feat(data): update, back up, restore and remove the user's data (GUI.5d)`

## Change log

- 2026-12-03: first commit.
- 2026-12-03: after the merge of #80, a follow-up branch adds Settings panels and D489 (Current details beside a saved run's identity). Files: `src/views/SettingsView.vue`, `src/components/DataSettings.vue`, `CurrentDetails.vue`, `TickerDetailsBody.vue`, `src/locales/en.json`, the ticker-details and company-about browser tests, `tests/fixtures/api/compare.ts`, this plan.
