# Spec GUI.5g: Keep backups when removing data

- **Owning plan:** [GUI.5g](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5g-keep-backups-when-removing-data)
- **Branch:** `feat/keep-backups-on-removal`, from `main` at `f9c5619`.
- **Decisions approved:** 2026-12-04.
- **Lane:** normal.

## Goal

Once the pull request merges, Remove all my data in Settings keeps the person's backups unless they separately choose to delete them too, and a kept backup can be restored afterwards.

## Decisions

- D490, keep by default and always send the option explicitly: [Appendix H](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-h-2026-12-04-decisions-for-gui5g).
- D491 to D493, the dialog, the second explicit confirmation and the state afterwards: same appendix.
- D494, the re-vendor to `42f8d04` and the pin to 0.2.0a6: same appendix.
- D495 and D496, wording and verification: same appendix.
- D497, leaving the first-run screen from the sidebar and the kept-backups note on it: same appendix.
- D498, no current sidebar item under a screen of its own: same appendix.

## Out of scope

The signed updater (GUI.5f), any change to restore or to the backup list beyond re-reading it after removal, and in-app recovery for an incompatible database.

## Allowed files

- `docs/project/milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md`: the table, the GUI.5g section and Appendix H.
- `docs/project/milestones/v0.1/gui-5/specs/gui-5g.md`
- `vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src/api/schema.ts`: the re-vendor only.
- `src-tauri/engine-pin.json`: the pin only.
- `src/App.vue` and `src/components/FirstRun.vue`: D497 and D498 (added by the spec author after the project owner's sandbox check; `src/App.vue` also for D498).
- `src/api/client.ts`: the request options accept an optional body (added by the spec author, because the vendored API now has an operation whose body is optional).
- `src/api/database.ts`, `src/components/DataSettings.vue`, `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`, `tests/fixtures/api/data.ts`
- `tests/unit/database.test.ts`, `tests/browser/data-care.spec.ts`, `tests/browser/engine-world.ts`

## Steps

1. Commit this spec and the plan changes. Check: `pnpm docs:check` and `pnpm format:check`.
2. Re-vendor to `42f8d04` and regenerate the types. Check: `pnpm gate:slice`.
3. Change the erase call, the dialog and the catalog, and update the tests and the mock. Check: `pnpm gate:slice`.
4. Pin 0.2.0a6 with the release's checksums once the release exists. Check: `pnpm gate:slice`.
5. Run the slice check, push the branch and report.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. No new dependency, no attribution, no data source name and no engine wording in strings, every string in the catalog, the re-vendor is the first change after the spec.

## Acceptance checks

- `pnpm gate:slice` passes.
- The browser tests show the dialog keeping backups by default and deleting them only with both boxes.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit hash, the diff stat, the last slice-check result, each acceptance check and every escalation.

## Handoff

None.

## PR text

Written with the pull request, with no attribution.
