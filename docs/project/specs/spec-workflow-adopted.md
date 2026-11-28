# Spec spec-workflow-adopted: the spec workflow adopted with its usage rules

- **Owning plan:** [Charter, Appendix C](../CHARTER.md#appendix-c-2026-11-28-spec-workflow-adopted), written by step 1 of this spec.
- **Branch:** `docs/spec-workflow-adopted`, from `main` at `6ea312e` (`docs(gui-5): record the GUI.5 plan fix-up decisions (GUI.5-plan-fixup) (#60)`).
- **Decisions approved:** 2026-11-28, by the project owner (usage rules U1 to U6, and W1 to W4 of the usage-rules decision list).
- **Lane:** normal.

## Goal

The spec workflow stops being a pilot in this repository too: it is adopted with the project owner's six usage rules,
recorded as D408 to D414 in the charter, matching the engine's record A.26.

## Decisions

Recorded verbatim in Appendix C (see "Record to add"); this spec makes no decision of its own. D408 to D413 are U1 to U6;
D414 is W1 (the pilot ends). W2 to W4 are folded into D409, D410 and D411. The engine's
[A.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/step-3.5/STEP_3_5_CONTRACT_AND_SLICE_PLAN.md#a26-spec-workflow-adopted-with-usage-rules-2026-11-28)
records the same decisions; its link resolves once the engine pull request merges.

## Out of scope

- The engine repository: its own unit, branch `docs/usage-rules-and-wording` there.
- Appendix B (D344 to D355) and every slice plan's records: records stay as written.
- Any code, test, tooling, CI or `.claude/settings.json` change.

## Allowed files

- `docs/project/specs/spec-workflow-adopted.md` (this spec).
- `docs/project/CHARTER.md`: the At a glance bullet on units, and the new Appendix C after Appendix B.
- `docs/project/SPEC_WORKFLOW.md`, `docs/project/SPEC_TEMPLATE.md`.
- `AGENTS.md`: the "Escalation in a spec-driven unit" section only.

## Steps

1. **Commit the spec and the record.** Commit this spec. Append "Record to add" to the charter after Appendix B. In At a
   glance, the bullet "Units are handed off through a spec, …" ends "the decisions are recorded in
   [Appendix B](../CHARTER.md#appendix-b-2026-11-23-development-workflow-decisions) and
   [Appendix C](../CHARTER.md#appendix-c-2026-11-28-spec-workflow-adopted), and the process is in the
   [spec workflow](../SPEC_WORKFLOW.md)." `pnpm docs:check` and `pnpm format:check`.
2. **Workflow documents.** Apply D408 to D414, using Appendix C's wording:
   - `SPEC_WORKFLOW.md`: the introduction says the workflow is adopted (D348 to D355 in Appendix B, D408 to D414 in
     Appendix C), with no pilot wording, and keeps "the two keep their section numbers". §1: "Where it applies" becomes
     every unit in both repositories; add a rule bullet for D410. §2 Roles: Project owner (D409: the ready-to-merge
     message comes after pull-request CI is green); Spec author (D408, D412: currently Opus; a docs-only or mechanical
     unit's review may be done by Sonnet); Implementer unchanged. §3: step 2 adds D410; step 6 adds D409, D411 and the
     Handoff section; Batching adds D413. §4 adds D408's split: the spec author approves spec corrections and added
     allowed files; a change to a decision, a stored format, a dependency or what the application assumes about the
     engine's API goes to the project owner. §7 becomes "7. Outcome": two sentences saying the workflow was adopted on
     2026-11-28 with the usage rules (Appendix C, and the engine's A.26) and that the pilot's measures are no longer
     reported. Keep every section number. If other documents link to the `#7-pilot` anchor, keep an `<a id="7-pilot"></a>` line above the new heading.
   - `SPEC_TEMPLATE.md`: "How to use it" adds D410 (a spec over 15 KB says why in one line). The skeleton gains a
     `## Handoff` section after Report: "Filled by the spec author before the pull request opens: what comes next, the
     issues this unit filed, and anything the next unit must know. The next unit starts from it and the owning plan's
     sequence table." The Report drops the "Pilot measures" line and keeps the screen-changing sentence. The purpose
     table gains a Handoff row.
   - `AGENTS.md` escalation section: the "Temporary rule" sentence becomes "It applies to every unit handed off through
     a spec." The "file outside the spec's allowed files" row says the spec author may add it to the spec (D408). The
     closing paragraph: the spec author settles what the approved decisions cover, including spec corrections and added
     allowed files; a change to a decision, a stored format, a dependency, what the application assumes about the
     engine's API, or a step that cannot be undone goes to the project owner.
   `pnpm docs:check` and `pnpm format:check`; `grep -n -i pilot` on the four files shows only Appendix B's D355 row, Appendix C and any anchor line kept above.
3. **Finish.** Fill the Handoff section, push the branch, report. After a clean review, open the pull request with the
   PR text; the project owner is told it is ready to merge once its CI is green. The engine link in Decisions is checked
   by review, not by `pnpm docs:check`, which does not follow external links.

## Norms and safeguards

- Escalate by [`AGENTS.md`](../../../AGENTS.md#escalation-in-a-spec-driven-unit). Documentation only: no dependency,
  lockfile, tooling or CI change. No attribution anywhere on GitHub.

## Acceptance checks

- `pnpm docs:check` and `pnpm format:check` pass.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.
- Pull-request CI takes the docs-only path and `quality` passes.

## Report

Commit hash, diff stat, the two check results, and escalations with their table rows.

## Handoff

Nothing follows from this unit: the engine's matching record (A.26) is its own unit, on branch `docs/usage-rules-and-wording` there, and this unit filed no issue. The charter's Appendix C and the engine's A.26 link to each other, so the A.26 link here resolves once the engine pull request merges. Step 1's links in this spec were adjusted from charter-relative to spec-relative so `pnpm docs:check` passes; the wording is unchanged. The next unit starts from the owning plan's sequence table.

## PR text

Title: `docs(workflow): adopt the spec workflow with its usage rules`

```markdown
## Summary

The spec workflow is no longer a pilot: it is adopted with the project owner's six usage rules, recorded as D408 to
D414 in the charter's Appendix C, matching the engine's record A.26.

## Changes

- The spec author approves spec corrections and added allowed files; decisions, stored formats, dependencies and what
  the application assumes about the engine's API still go to the project owner.
- Approving a decision list also covers opening the pull request after a clean review; the owner hears it is ready to
  merge once CI is green, and merges.
- Specs link to records instead of restating them, aim for under 15 KB, and end with a Handoff section that the next
  unit starts from.
- Model roles, closing a unit at merge and batching small wording fixes are written into the workflow.
- The pilot's measures, the "Pilot measures" report line and the "temporary rule" wording are removed.

Documentation only.
```

## Record to add

```markdown
## Appendix C: 2026-11-28 spec workflow adopted

Approved by the project owner on 2026-11-28. The pilot of D355 ran on far more than its first three units without an
outcome being recorded; these usage rules are that outcome. The engine records the same decisions as A.26 in its
[Step 3.5 plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/step-3.5/STEP_3_5_CONTRACT_AND_SLICE_PLAN.md#a26-spec-workflow-adopted-with-usage-rules-2026-11-28).

| Id | Decision |
| :--- | :--- |
| D408 | The spec author may approve spec corrections and added allowed files. Decisions, stored formats, dependencies and what the application assumes about the engine's API still go to the project owner (U1) |
| D409 | Approving a decision list also covers opening the unit's pull request once the spec author's review is clean; the project owner is told it is ready to merge once its CI is green, with no extra CI run before it opens. Merging stays the owner's (U2) |
| D410 | Specs reference the decision list and records instead of restating them, with a target under 15 KB; a target, not checked by a script, and a longer spec says why (U3) |
| D411 | A unit's work ends at merge; the next unit starts fresh from a short handoff note, the spec's Handoff section, and the owning plan's sequence table (U4) |
| D412 | Opus writes decision lists and specs and reviews code; a documentation-only or mechanical unit may be reviewed by Sonnet (U5) |
| D413 | Small wording and documentation fixes are batched into one spec and pull request (U6) |
| D414 | The pilot of D355 ends: its measures, the "Pilot measures" report line and the "temporary rule" wording are removed |
```

## Change log

None.
