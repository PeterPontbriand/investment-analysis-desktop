# Spec GUI.4e: one press fills the identity and the company details

- **Owning plan:** [GUI.4 slice plan](../GUI_4_HELP_IN_PLACE_SLICE_PLAN.md), sequence row `GUI.4e`, a section "GUI.4e" under Sub-slices, and records D419 and D420 at the end of Appendix A, written by step 2.
- **Branch:** `feat/gui-4e-one-press-lookup`, from the latest `origin/main` (the implementer reports the commit). Work on Hera.
- **Decisions approved:** 2026-11-29 by the project owner: option B (below) and the reworded note.
- **Lane:** normal. **Tracking issue:** [#69](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/69).
- **Amends:** D416 (AB12, the note only) and D417 (AB13), whose rejection of one combined button stays for the failure displays and Try again; only "the details lookup never fills the identity" changes.

## Goal

In a current-ticker panel with no stored identity, pressing "Look up company details" fills both the identity lines and the company details. The note under the company details applies only to that section.

## Decisions

- **D419: one press.** When no identity (instrument profile) is stored for the ticker, pressing "Look up company details" runs the existing identity lookup (the D291 request) and the company details lookup. They are independent requests: either may succeed or fail alone, each shows its own result or its own failure display with its own Try again, and neither waits for the other's failure. With an identity already stored, the button looks up company details only. "Check again" refreshes company details only and never touches a stored identity. The existing identity "Look up" button stays and behaves as before. Nothing is fetched except by a button press.
- **D420: the note (amends D416/AB12).** The note moves up, directly under the "About the company" heading and before the description, so it reads with the heading and covers nothing above it. The text becomes "This is current company information only, not used for any analysis." (catalog key stays under `companyAbout.*`). It still links to the `company-about` term. It names no source and no internal concept.

## Out of scope

Engine changes; a combined button; the hover preview; any other string; new dependencies; `src-tauri/`.

## Allowed files

- This spec, the GUI.4 plan file (step 2 only).
- `src/components/CompanyAboutSection.vue`, `src/components/TickerDetailsBody.vue`, and `src/composables/useCompanyAbout.ts` or the existing identity-lookup composable only if the shared press needs a small hook.
- `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`.
- `tests/browser/company-about.spec.ts`, `tests/browser/ticker-details.spec.ts` (identity-lookup checks only), `tests/browser/engine-mock.ts`, `tests/unit/company-about.test.ts`, `tests/browser/engine/company-about.spec.ts`.

An unlisted file the change forces is an escalation to the spec author, who may add it.

## Steps

1. Commit this spec to the branch. `pnpm docs:check` and `pnpm format:check`.
2. Record D419 and D420 in the GUI.4 plan (sequence row `GUI.4e`, Sub-slices section, Appendix A), and add a line to D417 that D419 amends it. `pnpm docs:check`.
3. Implement D419 in the section and panel body, reusing the existing identity cache so the identity lines refresh after the press. Check: `pnpm typecheck`, `pnpm lint`.
4. Implement D420 (string, placement, term link) and mirror it in the pseudo-locale. Check: `pnpm gate:slice`.
5. Tests, browser with the mock engine: no identity stored, one press fills both; identity lookup fails while company details succeed (and the reverse), each with its own Try again; identity stored, button looks up company details only and makes no identity request; "Check again" makes no identity request; the new note text, its position under the heading before the description, and its term link; right-to-left. Real engine: one press on a known ticker shows the identity lines and the company details. Check: `pnpm gate:slice`, then `pnpm test:engine` against the engine checkout at the vendored commit.
6. Push the branch and report. After the spec author's clean review the implementer opens the PR.
7. Change log: one dated line per correction to this spec.

## Acceptance checks

- `pnpm gate:slice` passes; `pnpm test:engine` finishes and every skip is reported with its reason.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.
- `pnpm sandbox`: open `NTR.TO` with nothing stored, press "Look up company details", and see the name, venue, kind and currency and the company details; the note sits under the heading and reads as in D420.

## Report

Commit hash, diff stat, last slice-check result, each acceptance check, the `pnpm test:engine` summary, every escalation. It ends with "Try it": the sandbox step above.

## Handoff

GUI.4e: with no identity stored and no company details stored, Look up company details also runs the identity lookup via the panel body’s own lookup; the two requests are independent with separate failures and Try again. Check again and the stored-identity case ask for company details only. A press while the identity read is still loading looks up details only. The note moved under the About the company heading with the D420 text. Verified: gate:slice, and test:engine 36 passed 0 skipped against engine 18240927 on Hera with ian installed by scripts.install_command (undo: uv tool uninstall ian-launcher). Next: GUI.5c needs a Mac; GUI.5b waits for engine API.20/21.

## PR text

Title: `feat(gui-4e): one press fills the identity and the company details (GUI.4e)`

Description (markdown):

Closes #69

## What

In the ticker details panel, pressing "Look up company details" with no stored identity now also looks up the identity (name, venue, kind, currency). The two requests stay separate, each with its own result and failure display. "Check again" refreshes the company details only. The note now sits under the "About the company" heading and reads "This is current company information only, not used for any analysis."

This is GUI.4e (spec in `docs/project/milestones/v0.1/gui-4/specs/gui-4e.md`); the GUI.4 plan records D419 and D420, which amend D416 and D417.

## Checks

- `pnpm gate:slice` passes.
- `pnpm test:engine` against the engine at the vendored commit: see the implementer's report.

## Change log

None yet.
