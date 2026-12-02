# Spec GUI.5b3: `pnpm sandbox` builds through the engine's sample

- **Owning plan:** [GUI.5b in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5b-first-run-and-sample-onboarding).
- **Branch:** `feat/sandbox-sample-workspace`, from `main` after [GUI.5b2](gui-5b2.md) merged.
- **Decisions approved:** 2026-12-01, by the project owner: D340 and D462 (the `pnpm sandbox` sentence), and the choice to make it its own follow-up pull request (asked and answered 2026-12-01, [GUI.5b2](gui-5b2.md) out of scope).
- **Lane:** normal.

## Goal

`pnpm sandbox` shows what a new user sees: it builds the engine's own sample workspace in its throwaway database, opens it, and adds only its own two watchlists, `Sandbox Empty` and `Sandbox Scratch`. The sample has one definition, the engine's.

## Decisions

D340 and D462. The spec makes no decision of its own. Where it makes them concrete, inside those decisions:

- The stages are `Database` (upgrade, status), `Sample` (`ian sample build`), `Workspace` (`ian workspace use sample --yes`), `Watchlists` (the two sandbox watchlists, made inside the opened sample), `Entries` (six on `Sandbox Scratch`, as before) and `Counts`. The old `Sandbox` watchlist, its refresh and its direct MSFT run are gone: the sample brings its own watchlist, refresh and run.
- The counts no longer name the sample's contents, which belong to the engine and may change with its definition: they check that there are three watchlists, one with entries beside the two sandbox ones, `Sandbox Empty` with none and `Sandbox Scratch` with six, and at least one saved run and one refresh.
- Every setup command must exit 0. A failed `sample build` stops with a message saying it needs an SEC identity for that terminal and the internet. The sample's build uses the identity the engine finds in its environment or its settings, as before; the sandbox does not set one.
- The engine checkout, the throwaway database and the restore behaviour are unchanged.

## Out of scope

- Any change to the application's source, the engine's repository, `package.json`, dependencies or the vendored API description.
- A sandbox that avoids the SEC identity: the engine's sample build needs one.

## Allowed files

- `tools/sandbox/commands.ts`, `tools/sandbox/setup.ts`
- `tests/tools/sandbox.test.ts`, `tests/tools/sandbox-fixtures.ts`, `tests/tools/sandbox-engine.test.ts`
- `docs/project/milestones/v0.1/gui-5/specs/gui-5b3.md` (this file) and `gui-5b2.md` (the link in its out-of-scope list)

## Steps

1. The commands and stages (above) and the counts. Check: `pnpm exec vitest run tests/tools`.
2. The tests: the stage lines, the order (build, open, then the sandbox watchlists), no refresh or direct run, the failed build and failed open stops, the changed counts, and the signal tests that stop the build. Check: `pnpm gate:slice`.
3. Push the branch and let CI run.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. No new dependency; no attribution in commits or pull-request text.

## Acceptance checks

- `pnpm gate:slice` and the CI checks pass.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the last slice-check result, each acceptance result and what was not verified: a real run of `pnpm sandbox` against the `0.2.0a2` engine with the providers, which needs an SEC identity and the internet and is the project owner's check.

## Handoff

The owner runs `pnpm sandbox` once with an identity for that terminal (for example `$env:SEC_USER_AGENT = Read-Host "Name and email address for the SEC"` first), and sees the sample open with its banner, plus `Sandbox Empty` and `Sandbox Scratch` in Watchlists. Issues filed: none.

## PR text

Title: `feat(sandbox): build the sandbox through the engine's sample workspace (GUI.5b3)`

## Change log

- 2026-12-02: first commit.
