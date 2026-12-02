# Spec GUI.5b4: pin the engine to 0.2.0a3

- **Owning plan:** [GUI.5b in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5b-first-run-and-sample-onboarding).
- **Branch:** `chore/pin-engine-0.2.0a3`, from `main` after [GUI.5b2](gui-5b2.md) merged.
- **Decisions approved:** 2026-12-02, by the project owner, who asked for the re-pin so the live Try it check can run (D463). The engine release `0.2.0a3` fixes the sample build (engine issue #345: the Graham growth entry had no expected growth or AAA yield).
- **Lane:** normal.

## Goal

The application pins and vendors the engine release `0.2.0a3`, so building the sample workspace works with a real engine.

## Decisions

D445 (the pinned release) and D463 (the live check). The spec makes no decision of its own. The vendored API description is re-vendored at engine commit `bbbcfcb` (tag `v0.2.0a3`): the tool reports no operation or schema changed, only the version text. `src-tauri/engine-pin.json` names the release's wheel and `requirements.txt` with the checksums from its `SHA256SUMS` (wheel `4fe9e47e…609f`, requirements unchanged).

## Out of scope

Any change to application source, tests, dependencies or the engine's repository.

## Allowed files

`vendor/ian/openapi.json`, `vendor/ian/SOURCE.md`, `src-tauri/engine-pin.json`, this file.

## Steps

1. `pnpm vendor-ian bbbcfcb9f68b7eb39e36ca3a695365148f24fc6a`, with the engine checkout at that commit.
2. Set `engine-pin.json` to `0.2.0a3` and its checksums. Check: `pnpm gate:slice`, `cargo test --lib`.
3. Push the branch and let CI run.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. No new dependency; no attribution in commits or pull-request text.

## Acceptance checks

- CI passes on all three systems.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the CI result, and what was not verified: a live sample build, which is the project owner's check (D463).

## Handoff

The owner restarts the application so it installs or finds `0.2.0a3` (Repair in the engine setup if it shows another version), builds the sample from Settings or first run, and walks Try it. Issues filed: none.

## PR text

Title: `chore(engine): pin the engine to 0.2.0a3`

## Change log

- 2026-12-02: first commit.
