# Investment Analysis Desktop charter

## At a glance

- This charter establishes the governance and staged scope for a separate desktop application that lets investors use IAN without a command line.
- Its first milestone, the preview release, is planned in the [v0.1 implementation plan](milestones/v0.1/IMPLEMENTATION_PLAN.md), which owns the sequence and status of the work.
- The GUI uses only IAN's versioned local HTTP API, displays values and explanations supplied by IAN, and keeps financial calculations in IAN.
- The GUI adds no new same-computer assumption: every new interaction with the engine goes through IAN's API, never through environment variables, files or command-line calls, apart from starting `ian serve` ([D342 in the v0.1 plan](milestones/v0.1/IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer)). The SEC identity row of [Appendix A.1](#a1-a-separate-gui-application-over-a-local-api) is superseded by D341: the identity is sent to the engine through its API.
- IAD is one application among several that share working rules and product boundaries recorded in the [suite repository](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/README.md): its [product boundaries](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/PRODUCT_BOUNDARIES.md), [direction](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/DIRECTION.md) and [shared rules](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/shared-rules/SHARED_RULES.md). This charter covers IAD only.
- GUI.1 technology decisions were approved on 2026-10-31 and are recorded in the [GUI.1 slice plan](milestones/v0.1/gui-1/GUI_1_TECHNOLOGY_AND_SCAFFOLD_SLICE_PLAN.md).
- Units are handed off through a spec, checked locally by the slice check, and merged after pull-request CI; the decisions are recorded in [Appendix B](#appendix-b-2026-11-23-development-workflow-decisions) and [Appendix C](#appendix-c-2026-11-28-spec-workflow-adopted), and the process is in the [spec workflow](SPEC_WORKFLOW.md).

## Out of scope

- General settings editing beyond the first-run SEC identity screen and the sample workspace controls ([D336 in the v0.1 plan](milestones/v0.1/IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer)), database maintenance, and charts.
- Any financial calculation in the GUI or any data access outside IAN's published /v1 API.
- Bundling copies of IAN's investor explanations in the GUI.
- Requiring users to leave the application to understand displayed analysis content.
- A strategy-specific GUI implementation. A strategy appears from IAN's generic API content: headline cells, projection text, its JSON document, and its selection JSON Schema. Adding a strategy to IAN therefore needs no GUI code change.
- Remote access to an engine, an engine-hosting service, and mobile clients are future work; decisions D19 and D20 in the [GUI.1 slice plan](milestones/v0.1/gui-1/GUI_1_TECHNOLOGY_AND_SCAFFOLD_SLICE_PLAN.md#appendix-a-2026-10-31-decision-record) keep them open.

## Background

The project starts from the 2026-10-30 decision to provide investors with a desktop route into IAN while keeping the engine's financial analysis, labels, and explanations owned by IAN. The preview is intended for Windows, macOS, and Linux users, including people who are new to investing and do not use command-line tools. The technology choices were approved in GUI.1; the installer choices are approved before GUI.5.

The preview screens are shown in [preview mock-ups](../design/preview-mockups.html).

## Appendix A: 2026-10-30 decisions from IAN's API plan

The following excerpts quote the decisions recorded in Appendix A.1, A.2 and A.4 of IAN's [API contract and slice plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md). In these excerpts, "this repository" and "here" mean IAN, not this repository.

### A.1: A separate GUI application over a local API

Approved by the project owner on 2026-10-30.

| Item | Decision |
| :--- | :--- |
| Products | Two: the engine (this repository) and a GUI application in its own repository. The Discovery Workbook's "full GUI/frontend integration belongs to separate projects" stands |
| Work in this repository | A versioned local HTTP API over a new application layer, as work package API, after 3.5.3e and before 3.5.4 |
| Why before 3.5.4 | The six remaining Step 3.5 strategies use the application layer from the start, and users can comment while they are still unbuilt. Once API.6 merges, Step 3.5 continues here while the GUI is built in parallel |
| GUI technology | Decided in the GUI repository's own contract; the initial lean is a Tauri desktop shell with a TypeScript interface, which builds installers and starts ian serve as a background process |
| Installer | Owned by the GUI application, which installs a version-pinned engine with uv tool install. "Use my own engine install" is not in its first release |
| SEC identity | Kept in the GUI application's own settings and passed to the ian serve process as SEC_USER_AGENT; the engine still never writes to its settings folder |
| Versioning | Changes inside /v1 only add. A breaking change becomes /v2, and both are served for one engine minor release. Each GUI release pins the engine version it installs |
| v0.2 exit | Option (a): v0.2 closes when a GUI release works with engine v0.2, and the GUI is the documented route for a new user. The alternative, (b), kept the exit on the engine's own surfaces and left the new-user goal to the GUI's plan |

Rejected:

- **A GUI inside this package** (server-rendered pages from the engine): simplest to change, but it put a GUI and its dependencies inside the engine, kept the installer here, and needed an exception to the rule that the engine never writes to its settings folder.
- **A GUI that runs ian ... --json for each action:** no engine work, but every action pays Python's start-up, a refresh cannot report progress, and Windows shows a console window.
- **A separate GUI written in Python:** it still needs the API, and Python desktop packaging is the weakest option for an installer.

### A.2: API shape and dependencies

Approved by the project owner on 2026-10-30.

- Transport: HTTP and JSON on 127.0.0.1, a random or given port, a per-launch token and a Host check against DNS rebinding.
- Dependencies: starlette and uvicorn; httpx as a development dependency for the in-process test client. FastAPI was the alternative; it was not chosen, so openapi.json is generated by a project script from the route table and the Pydantic document models.
- Testing: endpoint tests use the in-process test client, so they open no socket; openapi.json is checked in and compared like schemas/.

### A.4: Help content in the GUI

Approved by the project owner on 2026-10-30.

| Item | Decision |
| :--- | :--- |
| Owner | The engine owns every explanation and serves it through the API; the GUI bundles none. Rejected: the GUI copying the documents of the engine version it pins, which splits the label-to-term mapping between two repositories |
| Source | Markdown stays the source, with an enforced entry structure and a generated, drift-checked help bundle in the package. Rejected: TOML as the source with GLOSSARY.md generated, which is stricter but awkward for prose |
| Glossary split | Contributor terms move to a contributor glossary under docs/project/; only investor terms are served |
| Term references | Headline cells, strategies, run outcomes, calculation statuses, failure reason codes and selection fields each name a term; a conformance test enforces it, and "glossary terms" is a strategy edit site |
| Served documents | The glossary, the Beginner Guide, Finance Math and the strategy guides' explanatory sections. Installation, quick-start, usage, workspace, database, hardware and smoke-testing documents are not served |
| Links | Links to terms and served sections become in-app links; other links are optional further reading. A short definition depends on no link. Responses are Markdown; the GUI renders them with a sanitizing renderer |
| Sequence | API.5 and API.6, after API.4 and before 3.5.4; API.5 waits for 3.5.3e because 3.5.3d adds Piotroski's glossary entries |
| GUI behavior | A popup on hover or focus with the short definition, and a help panel on click with the full entry, linked terms and the longer guide. A run's own derivation stays in its Details view. The GUI repository decides the interaction details |

## Appendix B: 2026-11-23 development workflow decisions

Approved by the project owner on 2026-11-23. D344 to D347 were implemented in pull request #41 and are recorded here with their identifiers; D348 to D355 are implemented by the [spec workflow](SPEC_WORKFLOW.md), the escalation table in [AGENTS.md](../../AGENTS.md#escalation-in-a-spec-driven-unit) and the Stop hook in `.claude/settings.json`.

| Id | Decision |
| :--- | :--- |
| D344 | Pull requests run Linux only: a web job always, a shell job only when a shell path changed; Windows and macOS (and Linux) run the full gate on pushes to `main` and manual runs (P1, done in #41) |
| D345 | The pull-request web job runs Playwright with Chromium and WebKit, both text directions (P2, done in #41) |
| D346 | A failure or flaky test on `main` opens or updates one `main-red` issue automatically, and a red `main` is fixed before any new unit starts, in the fast lane (P4, done in #41) |
| D347 | Flaky tests: `@quarantine` tag, still run on `main`, one Playwright retry on `main` only (P5, done in #41). Amended 2026-12-06: a single failure cleared by one re-run needs no issue and is mentioned in the pull request text; a repeated or persistent flake gets an issue the same day |
| D348 | No local full gate: the slice check after each step is the local check; pull-request CI and the after-merge runs are the full check; `pnpm gate` stays for reproducing a CI failure or when asked (P6) |
| D349 | A Claude Code Stop hook runs the slice check, or the docs checks for a docs-only change, when the implementer ends a turn with files changed since the last pass; it never loops and sends failures back (P7) |
| D350 | The implementer is a coding agent on the project owner's development machine, started by the spec author through Remote Control in the owner's checkout (P8) |
| D351 | The spec author writes the spec into the owner's checkout; the implementer commits it as the branch's first commit (P9) |
| D352 | Approving a unit's decision list also approves opening its pull request after the spec author's clean review; the implementer opens it, starts CI runs on its branch and files flake issues; the owner merges (P10) |
| D353 | Fast lane: a change with no decision in it skips the decision list (P11) |
| D354 | One decision list per slice; the next is drafted while the current pull request waits; one implementer per repository at a time (P12) |
| D355 | The spec workflow is piloted on every unit in both repositories from issue #39 on, and judged after the first three spec-driven units merge, as the engine's spec workflow §7 says (P13) |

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
