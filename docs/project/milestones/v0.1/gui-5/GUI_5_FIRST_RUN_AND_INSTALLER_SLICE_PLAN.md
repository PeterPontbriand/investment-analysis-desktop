# GUI.5 — First-run and installer slice plan

## At a glance

- **What this plan covers:** the work to deliver a complete, installable desktop-and-engine product for nontechnical investors, from managed engine setup and first-run onboarding through platform packaging, updates, release production and clean-machine acceptance.
- **What this plan excludes:** publishing preview releases and collecting feedback, which GUI.6 owns; application implementation details not yet validated; and changes to IAN's API contract.
- **Rules:** [AGENTS.md](../../../../../AGENTS.md) and the [v0.1 implementation plan](../IMPLEMENTATION_PLAN.md) govern this work. GUI.5 decisions D332–D343 remain in the [v0.1 implementation plan, GUI.5 section](../IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer); this plan records the additional approved direction D344–D352 and the 2026-11-28 fix-up D385–D395.

## Sequence and status

| Unit | Scope | Status | Completed |
| :--- | :--- | :--- | :--- |
| GUI.5a1 | [Re-vendor and the new engine content](#gui5a-managed-engine-installation-and-lifecycle) | Complete | 2026-11-28 |
| GUI.5a2 | [Managed engine installation and lifecycle](#gui5a-managed-engine-installation-and-lifecycle) | Complete | 2026-11-29 |
| GUI.5b | [First-run and sample onboarding](#gui5b-first-run-and-sample-onboarding) | Complete | 2026-12-03 |
| GUI.5d | [Database care](#gui5d-database-care) | Complete | 2026-12-03 |
| GUI.5c | [Platform packaging and signing](#gui5c-platform-packaging-and-signing) | Complete | 2026-12-04 |
| GUI.5g | [Keep backups when removing data](#gui5g-keep-backups-when-removing-data) | Complete | 2026-12-04 |
| GUI.5h | [Show the exchange rate of a converted quote](#gui5h-show-the-exchange-rate-of-a-converted-quote) | Complete | 2026-12-07 |
| GUI.5i | [Name the problem of a refresh entry that stopped](#gui5i-name-the-problem-of-a-refresh-entry-that-stopped) | Complete | 2026-12-08 |
| GUI.5k | [Work with the engine's workspaces, user and refresh queue](#gui5k-work-with-the-engines-workspaces-user-and-refresh-queue) | Complete | 2026-12-10 |
| GUI.5j | [Overview screen](#gui5j-overview-screen) | Complete | 2026-12-20 |
| GUI.5l | [Say what an empty As of date means](#gui5l-say-what-an-empty-as-of-date-means) | Complete | 2026-12-21 |
| GUI.5m | [Note when a comparison mixes data dates](#gui5m-note-when-a-comparison-mixes-data-dates) | Complete | 2026-12-22 |
| GUI.5n | [Show prices on the watchlist screen](#gui5n-show-prices-on-the-watchlist-screen) | Complete | 2026-12-22 |
| GUI.5o | [Pin Engine 1.0.0rc1](#gui5o-pin-engine-100rc1) | Complete | 2026-12-23 |
| GUI.5e | [Release automation and acceptance](#gui5e-release-automation-and-acceptance) | In progress | |

The units run in the table's order, and keep their letters so that existing links still work (D392). GUI.5a is built and tested against an IAN commit or a locally built engine package. GUI.5c depends on GUI.5a. GUI.5d depends on GUI.5c and on [IAN API.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api25--database-care-through-the-api). GUI.5b depends on IAN API.20 and API.21, which IAN's order places after its Canadian-listings work. GUI.5e depends on all of the others and on the first engine pre-release that [IAN API.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api26--engine-release-production) produces (D385). GUI.5f was dropped: the suite installer updates the desktop (EI10). GUI.6 starts after GUI.5 is complete and its installed-product acceptance criteria are satisfied.

## Units of work

### GUI.5a: Managed engine installation and lifecycle

- **Problem:** An installed desktop application must work without asking an investor to install development tools or configure an engine.
- **Decision:** Install and manage the pinned, compatible IAN environment as part of the desktop product, preserve the current developer discovery workflow, and keep all engine communication on the published API. The managed engine lives in a folder that belongs to the application (D386); the first launch needs the internet and says so (D387); the compatibility check reads the engine's version from its API (D388).
- **Scope:** Establish the runtime and engine environment from a pinned engine release and its checked dependency list (D385); locate, start and stop the managed engine; check desktop/engine compatibility; report startup failures clearly; and provide a recoverable path for a missing, incomplete or damaged installation.
- **Part 5a1, re-vendor and the new engine content (D396, D397, D415):** re-vendors the engine's API description once, to IAN `main` at `c8e44d38b0bd919715637c6d77b521937b797e8b`, and shows the entry warning and the four Canadian venues (IAD #54) and a run's explanation (IAD #61, #62).
  - **Branch:** `feat/gui-5a1-revendor-api-23-24`.
  - **Detail:** [Spec GUI.5a1](specs/gui-5a1.md).
- **Part 5a2, the managed engine (D398 to D405, D407):** everything in the scope above.
  - **Branch:** `feat/gui-5a2-managed-engine`.
  - **Detail:** [Spec GUI.5a2](specs/gui-5a2.md).

### GUI.5b: First-run and sample onboarding

- **Problem:** A first-time user needs a guided path to a working demonstration without configuring the engine or learning developer tools.
- **Decision:** Preserve the approved first-run SEC identity and sample workspace direction, including the sample banner, settings controls and in-app Try it guide. After the first-run screen a new user lands on Getting started, which offers Open sample workspace and, while the sample is open, a link to the Try it guide; for a new user only, this replaces Watchlists as the start screen (D393, restating D374 in the [GUI.4 slice plan](../gui-4/GUI_4_HELP_IN_PLACE_SLICE_PLAN.md#gui4c-venue-help-help-content-and-getting-started)).
- **Scope:** Implement first-run setup and onboarding with the engine through its API. IAN API.20 and API.21 must merge before the sample workspace and SEC identity work that uses them.
- **Branch:** `feat/gui-5b-first-run-sample`.
- **Parts:** 5b1 re-vendors to the engine and adds the SEC identity (first-run screen and Settings), the active-workspace state and the sample banner (branch `feat/gui-5b1-identity-and-workspace`). 5b2 adds building, opening, rebuilding and removing the sample, the Try it guide and the new-user landing (D447).
- **Detail:** The decisions are D332 to D343 in the [v0.1 implementation plan, GUI.5 section](../IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer) and D444 to D463 in [Appendix E](#appendix-e-2026-12-01-decisions-for-gui5b); the [GUI.5b1 spec](specs/gui-5b1.md) and the [GUI.5b2 spec](specs/gui-5b2.md) are the handoffs. On 2026-12-03 the project owner ruled that the sample ships prebuilt inside the engine (D464 to D472 in [Appendix F](#appendix-f-2026-12-03-decisions-for-the-prebuilt-sample)); the [GUI.5b5 spec](specs/gui-5b5.md) is that handoff.

### GUI.5c: Platform packaging and signing

- **Problem:** The installable product needs a practical distribution format and verified trust path on each supported desktop platform.
- **Decision:** Start with a signed Windows NSIS `.exe`, a signed and notarized macOS `.dmg`, and an AppImage candidate for Linux; consider `.deb` and Flatpak as later alternatives.
- **Scope:** Validate packaging and architecture compatibility for Windows, macOS and Linux; establish signing and notarization requirements; and make recurring costs, certificates, credentials and operational responsibilities explicit. Do not claim signing or notarization until the release process has been established and verified. Builds made for a release pin an engine pre-release (D385). IAD #24 (macOS quit) is part of this unit, checked during its Mac time (D406).
- **Branch:** `feat/gui-5c-platform-packaging`.
- **Detail:** The decisions are D421 to D443 in [Appendix D](#appendix-d-2026-11-30-decisions-for-gui5c); the [spec](specs/gui-5c.md) is the handoff. The unit closed with its packaging and the macOS quit fix; Windows signing and the Mac run moved to GUI.5e (D524). [Packaging and signing](../../../RELEASE_SIGNING.md) says what the project owner provides, and the [Mac test guide](../../../MAC_TEST_GUIDE.pdf) is for a tester with a Mac.

### GUI.5d: Database care

- **Problem:** A new engine can need a one-time update of the user's saved data, and the first preview let the application stop at that point with a message to restart. The data also has no backup in the application and no way to remove it all.
- **Decision:** The application cares for the user's data only through [IAN API.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api25--database-care-through-the-api)'s database operations (D389): a one-time update screen that the engine backs up first, backups in Settings, restoring one, and removing all data (D350, D390). The signed updater moves to GUI.5f (D473).
- **Scope:** Pin and vendor engine 0.2.0a5 and make it the compatibility floor (D474); the update screen (D475 to D478); Settings' Your data section with the backup list, Make a backup now, Delete and Restore (D479 to D481); Remove all my data, which closes [issue 59](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/59) (D482, D483); wording, privacy and tests (D484 to D488).
- **Branch:** `feat/gui-5d-database-care`.
- **Detail:** The decisions are D473 to D488 in [Appendix G](#appendix-g-2026-12-03-decisions-for-gui5d); the [spec](specs/gui-5d.md) is the handoff.

### GUI.5g: Keep backups when removing data

- **Problem:** Remove all my data deletes every backup with the data (D482). A person who wants to clear out their current data usually still wants their backups, and the backups are the way back to the data afterwards.
- **Decision:** Removing all data keeps the backups unless the person separately and explicitly chooses to delete them as well, on the engine's new erase option ([IAN A.34](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#a34-erasing-keeps-the-backups-2026-12-04), released as engine 0.2.0a6). This supersedes D482's removal of every backup.
- **Scope:** The removal dialog in Settings' Your data, the API client's erase call, the message catalog, the pin to 0.2.0a6 and the re-vendor, tests and the real-engine mock.
- **Branch:** `feat/keep-backups-on-removal`.
- **Detail:** The decisions are D490 to D498 in [Appendix H](#appendix-h-2026-12-04-decisions-for-gui5g); the [spec](specs/gui-5g.md) is the handoff.

### GUI.5h: Show the exchange rate of a converted quote

- **Problem:** The engine converts a quote in Canadian or US dollars into the currency of the statements before it compares the price ([IAN CAN.2](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/canadian-listings/CAN_CONTRACT_AND_SLICE_PLAN.md), issue #90 here). The application must show how the quote was converted, with the rate, its date and the credit to the source.
- **Decision:** The application shows the engine's own Summary text, which already carries the original quote, the rate, its date, the credit and the statement that the quote was changed, so it adds no panel, label or rate parsing (D499 to D506 in [Appendix I](#appendix-i-2026-12-07-decisions-for-gui5h)). It follows the engine's release 0.2.0a8, the first that holds the conversion; a Follow-on of IAN CAN.2.
- **Scope:** The pin to 0.2.0a8 and the re-vendor, a test with the engine's conversion lines in the summary, and this plan. No application source changes.
- **Branch:** `feat/show-exchange-rate-90`.
- **Detail:** The decisions are D499 to D506 in [Appendix I](#appendix-i-2026-12-07-decisions-for-gui5h).

### GUI.5i: Name the problem of a refresh entry that stopped

- **Problem:** A refresh entry that stopped because of an unexpected database problem shows only the term "Database Failure", whose explanation covers several problems, so neither the person nor a bug report can tell which one it was ([issue 94](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/94)).
- **Decision:** For a `database_*` reason code the row shows the engine's message for the entry beside the term; every other reason code keeps the term alone (D508 to D513 in [Appendix K](#appendix-k-2026-12-08-decisions-for-gui5i)). The unit also pins engine 0.2.0a9, the first release that keeps the database usable under concurrent use.
- **Scope:** The refresh progress screen's rows, the refresh record's rows, tests, the pin to 0.2.0a9 and the re-vendor, and this plan. No engine change.
- **Branch:** `feat/name-database-problem-94`.
- **Detail:** The decisions are D508 to D513 in [Appendix K](#appendix-k-2026-12-08-decisions-for-gui5i).

### GUI.5k: Work with the engine's workspaces, user and refresh queue

- **Problem:** Engine 0.2.0a11 removes `/v1/workspace` and `/v1/sec-identity` with no alias. A request now names its workspace with the `IAN-Workspace` header, the SEC identity is the name and email of the engine's user, and a refresh started while another runs waits in a queue. The application cannot pin 0.2.0a11 until it does the same ([issue 102](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/102)).
- **Decision:** The application keeps one sample workspace named `sample` and sends its name with every request while it is open. It reads and sets the SEC identity as two fields through `GET` and `PUT /v1/users/me`, and it offers no way to clear them. It shows a waiting refresh as such. The decisions are D514 to D522 in [Appendix L](#appendix-l-2026-12-11-decisions-for-gui5k).
- **Scope:** The workspace, SEC identity and refresh follower code, the first-run screen, Settings and the erase text, the test fixtures and tests, the re-vendor at engine commit `fba93a3`, the pin to 0.2.0a12 and this plan. No engine change.
- **Branch:** `claude/project-thread-msijk9`.
- **Detail:** The decisions are D514 to D522 in [Appendix L](#appendix-l-2026-12-11-decisions-for-gui5k).

### GUI.5j: Overview screen

- **Problem:** A person must open each watchlist or refresh to learn whether anything went wrong. Refreshes now also run on a schedule while the application is closed ([issue 45](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/45)).
- **Decision:** A new Overview screen, the start screen after the first start, shows the recent refreshes and the watchlists to check, with the facts of each refresh's record. The comparison and Refreshes screens show how a refresh ended. The decisions are D562 to D575 and D590 to D593 in [Appendix N](#appendix-n-2026-12-19-decisions-for-gui5j).
- **Scope:** The Overview screen, the sidebar and start screen, the end-state line on the comparison and Refreshes screens, Getting started, the test fixtures and tests, and this plan. It builds on GUI.7g, the unit of [issue 115](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/115), which pins engine 0.2.0a15. That release serves `origin_kind` (IAN issue 424) and the result of each schedule's latest due time (IAN issue 445).
- **Branch:** `feat/gui-5j-overview-45`, then `feat/gui-5j-overview-a15-45` (pull request 119) and `feat/gui-5j-overview-why-45` (D590 to D593).
- **Detail:** The decisions are D562 to D575 and D590 to D593 in [Appendix N](#appendix-n-2026-12-19-decisions-for-gui5j).

### GUI.5l: Say what an empty As of date means

- **Problem:** An entry without an As of date uses the latest data when its own analysis runs. A person can read the empty field as "today" and not see that every refresh moves forward, or that a typed date stays fixed ([issue 87](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/87)).
- **Decision:** An empty As of date stays empty and keeps meaning "the latest data". The hint on the Add entries and Analyze a ticker screens says what an empty date and a typed date do. The decisions are D634 to D638 in [Appendix O](#appendix-o-2026-12-21-decisions-for-gui5l-and-gui5m).
- **Scope:** The As of hint on both screens, its test fixture, and this plan. No engine change.
- **Branch:** `feat/gui-5l-as-of-hint-87`.
- **Detail:** The decisions are D634 to D638 in [Appendix O](#appendix-o-2026-12-21-decisions-for-gui5l-and-gui5m).

### GUI.5e: Release automation and acceptance

- **Problem:** A successful developer build does not demonstrate that a nontechnical user can install and use the released product.
- **Decision:** Make release production repeatable through GitHub Actions where practical, and require clean-machine acceptance testing of actual installed artifacts. The pinned engine comes from a release that [IAN API.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api26--engine-release-production) produces (D385).
- **Scope:** A release workflow, release notes, exact desktop and engine version records, checksums, and protected signing secrets. Clean-machine acceptance through the suite installer (EI13): fresh installation and first launch, engine setup and startup, SEC identity and sample onboarding, a representative analysis, network and provider failures, recovery, an update from the previous release, removal and reinstall, and user-data preservation. The suite installer owns updates and removal of the desktop (EI10), so the desktop has no updater, no signed updater metadata and no repair of its own. Windows signing and the Mac run move here from GUI.5c (D524). [Appendix Q](#appendix-q-2026-12-22-decisions-for-gui5e) holds the decisions.
- **Branch:** one branch for each part (D694): `feat/gui-5e2-release-workflow` for GUI.5e2.
- **Detail:** The decisions are D680 to D697 in [Appendix Q](#appendix-q-2026-12-22-decisions-for-gui5e). GUI.5e2, the release workflow and the notes file, is built. GUI.5e3 (version `0.9.0`) is built. GUI.5e4, the [acceptance checklist](../../../RELEASE_ACCEPTANCE.md), is built, except the updated fillable Mac guide, which waits for `1.0.0-rc.1`. The version `1.0.0-rc.1` pins Engine `1.0.0rc2` and has its notes in `docs/releases/1.0.0-rc.1.md`. GUI.5e5 is not built, and it does not block `1.0.0`: on 2026-12-23 the project owner decided that `1.0.0` ships unsigned on Windows and that signing comes in a later release (D684; the engine plan's N22 is amended to match).

### GUI.5f: App updates (dropped)

- **Problem:** Updating the desktop product must not leave an unusable application, and the user must say yes to an update.
- **Decision:** Dropped on 2026-12-13. The suite installer installs, updates and removes the desktop, so the desktop has no updater of its own (the engine plan's suite installer decision EI10). Data safety through updates stays GUI.5d's: the engine backs up before any change to the data (D478).
- **Scope:** none.
- **Branch:** none.
- **Detail:** the [suite installer plan](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/plans/SUI_SUITE_INSTALLER_PLAN.md) and [GUI.7e](../gui-7/GUI_7_SHARED_ENGINE_SLICE_PLAN.md#gui7e-use-an-installed-engine).

## Scope limits

- GUI.5 prepares and verifies the installable desktop-and-engine product. GUI.6 owns preview publication, accessible download and release information, feedback intake, and the human smoke test for installed preview releases.
- Windows, macOS and Linux remain supported platforms. Different initial package formats do not change that commitment.
- The installed application does not require the user to install Python, Node.js, Rust, a terminal, a package manager or configure an environment variable.
- The engine remains accessible to the GUI through its published, versioned HTTP API. This plan does not authorize direct database, file, Python-module or other private engine access. Backup, upgrade and restore of the user's data, and the engine's part of a diagnostic report, also go through the API (D389, D394).
- The managed engine and its runtime live in a folder that belongs to the application, never in the user's own tool folders or on PATH (D386).
- The current developer workflow continues to support `IAD_IAN_PATH` and PATH-based `ian` discovery.
- The GUI.5 first-run and sample work depends on IAN API.20 and API.21, data safety on IAN API.25, and release production on IAN API.26. The sample workspace and Try it guide remain part of the first installer as required by D343.
- This plan does not implement product code, installer scripts or configuration, signing/updater configuration, dependencies, CI workflows, telemetry, automatic diagnostic-data transmission, a general-purpose package manager or background updating.
- Technical details that need implementation-time validation remain constraints or future decisions for their owning specs; this plan does not settle them in advance.

Future specs must validate whether a pinned bundled `uv` can establish and recover the IAN environment on each supported platform and architecture; the installed engine's discovery, startup, shutdown and compatibility behavior; package and updater recovery paths; signing-key custody and the ongoing signing/notarization process; and the diagnostic report's exact contents and sanitization. These implementation details remain open.

## Acceptance criteria

- The first-run path can reach a functioning demonstration without a user installing development tools or configuring the engine.
- The installed product installs and manages its pinned IAN environment, starts and stops it appropriately, checks compatibility, explains startup failures and provides a recovery path.
- The GUI continues to use IAN's published API, and developer discovery through `IAD_IAN_PATH` and PATH continues to work.
- The first-run SEC identity and sample workspace work starts only after IAN API.20 and API.21 have merged; the approved sample banner, settings controls and Try it guide are in the first installer.
- Windows, macOS and Linux have platform-appropriate packaging plans, with signing and notarization requirements and operational costs identified.
- Desktop and IAN updates identify a compatible pair, require user confirmation that names any saved results that will no longer open in detail, back up through the engine before changing anything, recover from interrupted or incompatible updates, and preserve user data. Uninstall does not delete user-owned data.
- Release production records exact desktop and IAN versions, creates and validates checksums, protects signing credentials and produces the planned platform and updater artifacts.
- Acceptance testing covers actual installed artifacts on clean machines or equivalent clean VMs for all supported platforms, including onboarding, representative use, failure and recovery paths, updates, uninstall/reinstall and data preservation.
- A diagnostic report can be planned as a user-controlled support capability with clear contents and sanitization, taking the engine's part only from its API; no telemetry or automatic transmission is introduced.
- GUI.6 owns preview publication and feedback intake after GUI.5's installable product and acceptance criteria are satisfied.

## Background and origin

GUI.5's existing first-run, sample workspace and SEC identity decisions D332–D343 are recorded in the [v0.1 implementation plan, GUI.5 section](../IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer). They remain in force and are not repeated here. This plan records the approved 2026-11-27 product-delivery direction for managed engine installation, platform distribution, updates, data safety, release production and acceptance, plus the preview-access direction assigned to GUI.6. A review on 2026-11-28 found that the direction needed an installable engine release, engine-side data care and a different order; the fix-up decisions D385–D395 in Appendix B record the answers, with the engine's side in [IAN API plan A.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#a25-engine-releases-for-the-desktop-2026-11-28).

### GUI.5m: Note when a comparison mixes data dates

- **Problem:** The comparison shows when the runs completed, but not which data date each run used. Runs of entries without an As of date can differ in data date when new data arrives during a long refresh.
- **Decision:** The comparison shows a short note when its runs have more than one effective date. The engine must first add the effective date to each run of the comparison data (D636).
- **Scope:** The note, its tests and its wording, and the pin of Engine `0.2.0a17`, which serves each run's effective date in the comparison (engine issue 461).
- **Branch:** `feat/pin-engine-a17`.
- **Detail:** The decisions are D636 in [Appendix O](#appendix-o-2026-12-21-decisions-for-gui5l-and-gui5m) and D649 to D651 in [Appendix P](#appendix-p-2026-12-22-decisions-for-gui5m). The pull request closes issue 87. No separate slice plan is needed.

### GUI.5n: Show prices on the watchlist screen

- **Problem:** The watchlist screen lists entries but shows no price, so a person must analyze or look elsewhere to see what a ticker costs.
- **Decision:** The screen shows a price for each entry, with its currency: the current price for an entry without an As of date, and the close on or before the date for an entry with one. The prices come from the Engine's price lookup and are never converted, guessed or zero (D652 to D669).
- **Scope:** The "Price" column, its details in the details panel, the "Update prices" button, the summary line and data terms line, the failure notice, the gate on the engine's `prices` feature, the tests, and three sentences in the Desktop guide. The pin stays at `0.2.0a17`.
- **Branch:** `feat/gui-5n-watchlist-prices`.
- **Detail:** The decisions are D652 to D669 in [Appendix R](#appendix-r-2026-12-22-decisions-for-gui5n). The pull request closes issue 122. No separate slice plan is needed.

### GUI.5o: Pin Engine 1.0.0rc1

- **Problem:** The Desktop app is pinned to Engine `0.2.0a17`. The Engine published its first release candidate, `1.0.0rc1`, whose price lookup changed after the Desktop app took it in GUI.5n (D670).
- **Decision:** The Desktop app pins `1.0.0rc1` and vendors its API description (D670 to D672).
- **Scope:** The pin, the vendored API description and its generated types, the price test data, and this record. No screen changes.
- **Branch:** `chore/pin-engine-1.0.0rc1`.
- **Detail:** The decisions are D670 to D672 in [Appendix S](#appendix-s-2026-12-23-decisions-for-gui5o). No separate slice plan is needed.
- **Later pin:** On 2026-12-23 the pin moved to Engine `1.0.0rc2`, which carries two fixes and no API change. Only the version line of the vendored API description changed, at Engine commit `821ff2b95e76ad472ab4f2cec4c6f3c99d9ba79d`.
- **Later pin (2026-12-24):** the pin moved to Engine `1.0.0rc3`, which fixes a saved run in the Engine's sample. Only the version line of the vendored API description changed, at Engine commit `b9006daee348a1bc6dc5f74a545adda8df776a7b`. Desktop `1.0.0-rc.2` carries this pin, and the acceptance round runs on it instead of `1.0.0-rc.1`.

## Appendix A — approved decisions (2026-11-27)

### D344 — Optimize distribution for nontechnical users

The product's distribution experience must not assume that users know what Python, Node.js, Rust, a terminal, a package manager or an environment variable is. A user should be able to obtain the appropriate installer, install the application through an ordinary platform-appropriate process, launch it, complete first-run setup and reach a functioning demonstration without manually installing developer tools or configuring the engine. This is the governing product requirement for installer and distribution work.

### D345 — Install and manage the engine as part of the desktop product

Treat the desktop application and its compatible, pinned Investment Analysis Engine (IAN) version as one tested product release. The installer must provide the runtime needed to establish the engine environment without requiring separate installation of Python or other development tooling. The existing GUI.5 recommendation to bundle a pinned `uv` executable and use it to install the exact IAN version selected for the desktop release remains the preferred approach.

The installed application must locate and launch the application-managed engine environment, start the engine when needed, detect and report startup failures in understandable language, shut down the engine appropriately when the application exits, keep the engine version compatible with the desktop application's expected API, and provide a recoverable path when the installation is missing, incomplete or damaged.

Preserve the existing developer workflow, including `IAD_IAN_PATH` and PATH lookup, without making those mechanisms end-user requirements. The desktop application continues to communicate with IAN through its published API; this decision does not authorize direct database, file, Python-module or other private engine access.

### D346 — Provide platform-appropriate installers and signing

The initial distribution recommendation is a signed Windows NSIS `.exe` installer with an ordinary installation wizard, a signed and notarized macOS `.dmg`, and an AppImage as the initial Linux distribution candidate. Evaluate `.deb` and Flatpak as later alternatives rather than expanding the first release unnecessarily.

The plan must account for platform requirements including signing, notarization, architecture compatibility, packaging and installation testing. Recurring costs, certificates, credentials and operational responsibilities must be explicit. Do not claim that a package is signed or notarized until the corresponding release process has been established and verified.

### D347 — Treat updates as updates to a compatible product pair

The desktop application and IAN must be updated as a compatible, tested pair. Use Tauri's signed updater as the preferred desktop update mechanism, with explicit user confirmation before an update is installed.

The plan must address how a desktop release identifies its required IAN version, how update metadata identifies compatible desktop and engine versions, how updater signing keys and release credentials are protected, what happens when an update is interrupted or fails, how the application recovers from an incomplete or incompatible update, and how user data is protected throughout. An update must not silently discard user data or leave the user with an unusable application.

### D348 — Automate repeatable release production

Release production should be repeatable and automated as far as practical through GitHub Actions. The planned process covers building the desktop application and pinned engine environment for supported platforms; producing platform-specific installers; signing and notarizing appropriate artifacts; producing and validating checksums; producing signed updater artifacts and release metadata; recording exact desktop and IAN versions; and publishing assets and release notes.

Credentials and private signing keys are protected release secrets and must never be committed to the repository or embedded in publicly distributed source or artifacts.

### D349 — Require clean-machine installation acceptance testing

A successful developer build is not evidence that an installer is suitable for nontechnical users. Release acceptance must include testing on clean machines or equivalent clean virtual machines without the project's development toolchain.

At a minimum, test fresh installation and first launch; engine installation, discovery and startup; first-run setup including SEC identity configuration; sample workspace creation and the in-app Try it guide; a representative analysis workflow; operation when the network is unavailable or a required provider cannot be reached; understandable handling of missing, incomplete or damaged engine installations; desktop and engine updates; interrupted or failed updates and recovery; uninstallation and subsequent reinstallation; and preservation of user data across uninstall and reinstall. Identify which checks apply to Windows, macOS and Linux and which require actual hardware or operating-system environments.

### D350 — Preserve user data during uninstall and recovery

Uninstalling the desktop application must not silently delete the user's investment-analysis data. Distinguish application files and managed runtime files from user-owned data. If complete data removal is offered, it must be a separate, explicit action with a clear explanation of what will be deleted. Repairing or reinstalling the application must not require the user to sacrifice existing work.

### D351 — Provide useful, privacy-conscious diagnostics

The product should provide a way for a user to produce a diagnostic report when something goes wrong. The report should be understandable and useful for support while avoiding unnecessary disclosure of personal information, SEC identity details, credentials, tokens or other sensitive data. The plan must identify the intended contents, sanitization requirements and user-controlled method of producing and sharing the report.

This is a product capability to plan, not authorization to add telemetry or automatic transmission of diagnostic data.

### D352 — Make preview downloads and feedback accessible (GUI.6)

A prospective user should not need to understand the repository's development structure to find the correct installer. The preview release experience should provide a clear, prominent route to the appropriate platform download, explain the pre-release status and make it easy to report a problem or provide feedback. The initial implementation may use a well-organized GitHub Releases page and repository README rather than requiring a separate website.

The release and feedback work belongs primarily to GUI.6, not to the installer implementation itself.

## Appendix B — approved decisions (2026-11-28)

Approved by the project owner on 2026-11-28. The engine's side is recorded in [IAN API plan A.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#a25-engine-releases-for-the-desktop-2026-11-28) (R1 to R9).

### D385 — An engine release is a prerequisite

GUI.5a is built and tested against an IAN commit or a locally built engine package. GUI.5c's release builds and GUI.5e need the first engine pre-release that [IAN API.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api26--engine-release-production) produces. A desktop release pins one exact IAN pre-release and checks the checksums of its engine package and its dependency list before installing them.

### D386 — The managed engine lives in the application's own folder

The desktop application installs the engine with `uv tool install`, as IAN's A.1 says, with `uv`'s tool, Python and cache folders pointed at a folder that belongs to the application. It never uses the user's own `uv` tools and never puts `ian` on PATH, so the managed engine never collides with a developer's own `ian`, and uninstalling removes it whole. Developer discovery through `IAD_IAN_PATH` and PATH is unchanged.

### D387 — The first launch needs the internet

`uv` downloads Python and the engine's checked dependencies at the first launch. The first-run screen says so before it starts, in the same words as D335's sample choice, and when there is no connection it explains and offers to try again. Rejected for the first preview: a fully offline installer that carries Python and every dependency for each platform, which makes every installer much larger and needs every dependency built for each platform and architecture.

### D388 — The compatibility check reads the engine's API

The desktop application reads `engine_version` and `api_versions` from `/v1/info`. For the managed engine, any version other than the pinned one leads to the repair path (D345). With developer discovery it only warns.

### D389 — Data safety goes through the engine

GUI.5d keeps the user's data safe only through [IAN API.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api25--database-care-through-the-api)'s database operations. Before an engine update the application asks the engine for a backup, it upgrades the database through the API, and when the update or the upgrade fails it offers to restore that backup. The application never finds, copies, backs up or deletes the database itself (D332, D342). GUI.5d starts after IAN API.25 merges.

### D390 — Uninstalling keeps the data

Uninstalling removes the application and the managed engine folder of D386 only. Its text, in investor words, says that the user's analysis data is kept and that reinstalling finds it again. The first preview has no action that removes all of the user's data, which D350 allows only "if offered"; the action is tracked in [issue 59](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/59), paired with the engine operation that IAN's R7 tracks.

### D391 — The update confirmation names what changes

When a release's metadata says that results saved before it can no longer be opened in detail (IAN R5), the update confirmation says so in investor words before anything is installed, and the user can decline.

### D392 — GUI.5 order

The units run in the order GUI.5a, GUI.5c, GUI.5d, GUI.5b, GUI.5e and keep their letters, so that existing links still work. GUI.5c needs GUI.5a; GUI.5d needs GUI.5c and IAN API.25; GUI.5b needs IAN API.20 and API.21; GUI.5e needs all of them and IAN API.26's first pre-release. GUI.5a stays Next.

### D393 — The new-user landing rule

GUI.5b restates D374 in the [GUI.4 slice plan](../gui-4/GUI_4_HELP_IN_PLACE_SLICE_PLAN.md#gui4c-venue-help-help-content-and-getting-started): after the first-run screen a new user lands on Getting started, which offers Open sample workspace and, while the sample is open, a link to the Try it guide. For a new user only, this replaces Watchlists as the start screen.

### D394 — Diagnostics read the engine only through its API

The diagnostic report of D351 takes the engine's part only from `/v1/info` and IAN API.25's database status. It never reads engine files, logs or the database. When more engine detail is needed later, IAN adds an API operation, with a matching command, first. The report never contains the SEC identity, the API token or file paths that could name the user.

### D395 — The planning spec's own filename

The GUI.5 planning spec lists itself as `gui-5-planning-update.md` in its Allowed files, but it is committed as `specs/planning.md`. The entry is corrected and the spec's Change log says so.

## Appendix C: 2026-11-28 decisions for GUI.5a

Approved by the project owner on 2026-11-28 (D406 amended: #24 moves to GUI.5c). They build on D344 to D352 and D385 to D395 in Appendices A and B above and on the engine's A.25. Numbers continue from D395; D408 to D414 are in the [charter's Appendix C](../../../CHARTER.md#appendix-c-2026-11-28-spec-workflow-adopted).

**D396 — Two sub-slices.** GUI.5a1 is the re-vendor and the new engine content (#54, #61). GUI.5a2 is the managed engine. Each has its own spec and PR. 5a1 first, because 5a2's managed engine serves API.23 and API.24 content that the screens must already show.
Recommended. Alternative: one PR for both, which is much larger and mixes a screen change with installer plumbing.

**D397 — Re-vendor target.** 5a1 re-vendors once, to IAN main `5372723` (#317 merge, which contains API.23 at #308 and API.24 at `88b5581`). #54 and #61 close in that PR. The issues' own "Expected" lists are 5a1's scope; nothing more is added.

### GUI.5a2: the managed engine

**D398 — Bundled `uv`.** The application ships one pinned `uv` executable per platform target as a Tauri `externalBin`. Its version and the SHA-256 of each platform's archive live in one checked-in file, and a build script downloads it from `uv`'s GitHub release and refuses a checksum mismatch. No `uv` is committed to the repository. Approval needed: this is a new build input, though not a package dependency.

**D399 — The engine pin.** One checked-in file names the engine version, the wheel, the hashed dependency list (A.25 R2) and their SHA-256. Until API.26 makes the first pre-release (D385), 5a2 points it at a wheel and dependency list built locally from the vendored IAN commit by a dev script. The install code is the same either way, so moving to a real pre-release in 5c only changes the pin file.

**D400 — Checksums and hashes.** The application checks the wheel's and the dependency list's SHA-256 before installing, and installs dependencies only with their hashes enforced. The checksum check uses the `sha2` crate (new Cargo dependency: approval needed). If `uv tool install` (D386) cannot enforce the dependency hashes, the implementer escalates instead of dropping the hash check. The fallback is a `uv venv` with `uv pip install --require-hashes` in the same managed folder.

**D401 — Folders.** The managed engine lives in `<app local data dir>/engine/`, with `UV_TOOL_DIR`, `UV_TOOL_BIN_DIR`, `UV_PYTHON_INSTALL_DIR` and `UV_CACHE_DIR` pointed inside it (D386). The application does not set `IAN_DATA_DIR`, `IAN_CONFIG_DIR` or `IAN_DATABASE_URL`, so the engine keeps the user's data in its own default folders (D332, D342). It passes its own environment through to the engine unchanged, so a developer who sets `IAN_DATABASE_URL` or `IAN_DATA_DIR` (for example to open a database that shows a bug) gets that database from the managed engine too. A developer's own `ian` sees the same default data, which is intended: the data belongs to the user, not to one engine copy. Nothing in GUI.5a creates, moves, copies or deletes a database, so backup and restore stay entirely with the engine (API.25, D389).

**D402 — Which engine runs.** In a release build, `IAD_IAN_PATH` comes first when it is set. Otherwise the managed engine runs, and it is installed first if it is missing. PATH lookup stays in development builds only, where it comes after `IAD_IAN_PATH` as today. A release build never runs a stray `ian` from PATH. The D388 version check applies: it leads to repair for the managed engine and only warns for `IAD_IAN_PATH` or PATH.
Alternative: PATH lookup in release builds too, after the managed engine. Rejected, because it can never be reached once the managed engine exists.

**D403 — Install, interruption and repair.** The engine installs into a staging folder, which replaces the live one only after the install and `ian about --json` succeed, and a marker file is written last. An interrupted install therefore leaves the previous engine, or no engine, never half of one. The application offers "Repair the analysis engine", which reinstalls the managed folder from the pin, in these cases:
- the marker is missing;
- the version differs from the pin (D388);
- the engine fails to start.

Repair never touches the user's data (D350, D389).

**D404 — The setup and failure screens.** 5a2 adds one setup screen that is shown while the engine installs. It says first that this needs the internet (D387), shows step progress, and then goes to the normal start screen. For a failure, it explains in investor words and offers Try again (and Repair, where D403 applies). There are three failure cases: no connection, a download that failed its check, and an engine that will not start. GUI.5b's first-run screen later sits after this screen and does not replace it. New strings go through the existing i18n files, as for every other screen.

**D405 — Shutdown.** The existing shutdown, closing the engine's standard input (D255), is unchanged for the managed engine.

**D406 — Issue #24 (macOS quit) moves to GUI.5c.** #24 needs a real Mac run before it ships (D260), and no Mac is available for long periods. GUI.5c needs a Mac anyway for signing and notarization, so #24 is bundled there and checked during that Mac time. The 5a2 spec records the move, and the GUI.5c entry of the slice plan names #24.

**D407 — Tests.** CI covers the following with Rust unit tests and the mock engine:
- pin and checksum parsing;
- the discovery order of D402;
- the marker and staging rules of D403;
- the setup screen.

A real managed install, followed by `pnpm test:engine` against that engine, is a local check that the implementer runs before handing over. It is not part of CI, like `test:engine` today (D308), because it needs the network and a built wheel. GUI.5e covers clean machines.

### GUI.5a2 spec notes

Recorded 2026-11-29 when the GUI.5a2 spec was written. They make D403 and D399 concrete and change neither.

- **Staging by pointer (D403).** A Python environment cannot be moved after it is made, so each install goes into its own new folder, `installs/<id>/`, and never moves. The marker file names the live install and is written last, by renaming a temporary file over it. Folders of earlier installs are deleted after a successful install.
- **The pin source (D399).** In GUI.5a2 the pin names a folder (`source_dir`) next to the checked-in pin that holds the wheel and the hashed dependency list, filled by the dev script. Downloading them from a release belongs to GUI.5c.

### GUI.5a1 addition

**D415 — Re-vendor commit.** GUI.5a1 re-vendors to IAN `main` at `c8e44d38b0bd919715637c6d77b521937b797e8b`, not `5372723` (D397). Two engine changes merged after `5372723` that the desktop needs: the reworded glossary of IAD #62 (engine #326) and the "result, not number" wording (engine #329, issue 328). Compared with `9d44f35`, only two description strings of the OpenAPI document differ.

## Appendix D: 2026-11-30 decisions for GUI.5c

Numbers continue after D420. **Status:** approved by the project owner on 2026-11-30 (D424 and D425 first, then all rows; D436 answered: no Apple Developer account, budget USD 0). The rows that say PETER named what he provides or arranges.

### Bundled issues

**D421 — Issue #24 (macOS quit) is in this unit (D406).** A custom Quit item replaces Tauri's built-in one on macOS only and closes the main window, which raises the question the close button raises. The menu is built from Tauri's predefined items, so the system words them, except Quit, whose label is English only; a menu catalog is a later change. The code is built on every platform (so CI on Linux checks that it compiles) but installed on macOS only. No `test` Cargo feature is added (the earlier idea of a mock-application test is dropped), so there is no dependency to approve; its behavior is checked on a real Mac with the [Mac test guide](../../../MAC_TEST_GUIDE.pdf), which also covers Dock Quit, logging out, and the F1 check recorded in #24.

**D422 — Issue #65 is in this unit.** The real-engine suite accepts an engine installed as a package, provided it reports exactly the engine version in `src-tauri/engine-pin.json`; for a source checkout the vendored-commit check is unchanged. `ian about` for a package engine has no commit, so a package cannot be compared with the vendored commit; the pin's exact version is the check. Re-vendoring to the release's commit before a release stays a separate step (see D443).

**D423 — Not bundled.** #59, #45, #36, #34, #25, #4 and the flaky-test issues are unrelated to packaging or wait on engine work.

### The engine download

**D424 — The pin names a release address (approved 2026-11-30).** `engine-pin.json` drops `source_dir` and gains `base_url` (an `https://` folder address ending in `/`). `wheel` and `requirements` keep `file` and `sha256`; the values are those recorded for engine v0.2.0a1. A file name must be a plain name (letters, digits, `.`, `_`, `-`, `+`), so a pin cannot point outside the release folder.

**D425 — HTTP client (approved 2026-11-30).** `ureq` `=3.5.2` with default features off and `rustls` on: a small blocking client with built-in certificate roots, HTTPS only, five redirects, a connect and a total timeout, and an 8 MB size cap per file. Alternatives: `reqwest` (large, needs an async runtime); or letting `uv` fetch the URL (no new crate, but the application could not check the file before uv uses it, which weakens D400).

**D426 — The flow.** Download both files into the install's own folder, check each file's SHA-256 against the pin before anything else runs, then `uv venv`, `uv pip install --require-hashes -r requirements.txt` and `uv pip install --no-deps <wheel>`. A mismatch is a check failure and is never retried or relaxed. No download cache: a repair downloads again. A refused or oversized download is a "would not start" failure; a connection failure is the offline failure. No file or host name is shown to the user.

**D427 — Local engines.** The dev script `pnpm engine:pin`, its test and the git-ignored `engine-dev/` folder are removed. A developer who wants a local engine uses `IAD_IAN_PATH`, which already comes first (D402).

**D428 — Virtualised app data.** The 5a2 install failed inside the Claude desktop app's MSIX-virtualised app-data folder because uv could not create its Python link. uv now gets `UV_PYTHON_BIN_DIR` inside the engine folder and `UV_PYTHON_INSTALL_BIN=0`, so it makes no link. Verified with the bundled uv 0.13.10 on Linux (hashed install of the real release works and no link is made); and on Windows by the project owner on 2026-11-30 (the managed engine installed and started inside the Claude desktop app, then stopped at the engine's `database_upgrade_required`, which is GUI.5d's to handle); the check is described in the [release signing and packaging notes](../../../RELEASE_SIGNING.md#virtualised-app-data-check). If it still fails there, escalate rather than loosen a check.

### Packaging

**D429 — Formats.** As the plan says: Windows NSIS `.exe` (per-user install, no administrator), macOS `.dmg`, Linux AppImage. `.deb` and Flatpak stay later.

**D430 — macOS architectures.** Two builds, Apple silicon and Intel, each with the matching bundled `uv`; no universal binary. Minimum macOS 13.5 (what Node 26 needs).

**D431 — Package workflow.** `.github/workflows/package.yaml` is started by hand only and builds the bundles on `windows-latest`, `macos-latest` (twice) and `ubuntu-latest`, keeping them and a `SHA256SUMS.txt` as workflow artifacts named `unsigned-<target>` or `signed-<target>`. It never runs on a pull request. Publishing a release is GUI.5e.

**D432 — The AGENTS.md rule "do not run a full release build or bundle before GUI.5" is replaced** by: bundles are built only by the manual Package workflow (and by hand when a spec asks); the slice gate never builds one.

**D433 — Version.** The bundle version stays 0.1.0 until the release number is set in GUI.5e.

### Signing and notarization

**D434 — Signing steps exist, run only when their secrets do.** The workflow passes the Apple secrets to the build and names its artifacts `unsigned` when they are missing. Nothing claims signing until a signed build has been verified (plan rule).

**D435 — Windows certificate. PETER arranges (answered 2026-11-30).** Options: SignPath Foundation (free for open-source projects; needs an application), Azure Trusted Signing (about USD 10 a month), or an EV/OV certificate (recurring cost, hardware or cloud key). Recommended: SignPath Foundation, the only one that costs nothing. The project owner arranges it; wiring a signing command into the NSIS build waits for that, so it is not built in this unit.

**D436 — macOS signing: no Apple Developer account for now (answered 2026-11-30).** The project's budget for such things is USD 0 until the applications earn revenue, so macOS builds stay unsigned and not notarized; the Package workflow's signing path stays in place but unused. Consequence, in the Mac test guide and the release notes of 5e: a macOS user must approve the application once in System Settings (Privacy & Security > Open Anyway) before it opens. This is a known cost of the first preview, to be weighed again in 5e and GUI.6 (a free Apple account cannot notarize). Revisit if revenue allows. The secret names stay recorded in [RELEASE_SIGNING.md](../../../RELEASE_SIGNING.md).

**D437 — Linux.** The AppImage is unsigned in this unit; checksums are published in GUI.5e.

**D438 — What Peter provides** is written down in [RELEASE_SIGNING.md](../../../RELEASE_SIGNING.md).

### Testing

**D439 — Mac testing by a person who is not on the project.** A complete step-by-step guide, [MAC_TEST_GUIDE.pdf](../../../MAC_TEST_GUIDE.pdf), written for someone who has never seen the project, using the CI artifact of D431: opening an unsigned app, first-run engine install, Cmd+Q, Quit from the menu and the Dock, F1, and cleaning up. It is a fillable PDF form, one part per page, in which every question appears once in its own part and nowhere else; the tester saves it and sends it back. The PDF is the only version (no Markdown copy) and is kept as an example of testing instructions for non-developers.

**D440 — Checks that need no hardware.** Pin parsing, the download flow with a fake downloader (addresses, checksum mismatch, offline and refused downloads, nothing installed on failure), the size and HTTPS rules of the real downloader, and the package-engine rule of D422 are unit tests. One test that downloads the real pinned dependency list is marked ignored and run by hand (`cargo test -- --ignored`).

**D441 — Done here, not in CI.** The real pinned flow (download, checksums, hashed install, `ian about` reports 0.2.0a1) was run with the bundled uv 0.13.10 on Linux, and `pnpm test:engine` was run against that package engine (D422).

### Still open

**D442 — Waiting for Peter:** arranging Windows signing (D435), the Windows MSIX check (D428), and the Mac run (D439). **D443 — Before a release:** re-vendor to the engine release's commit (`pnpm vendor-ian <commit>`) so that the vendored API description is the release's; not done here because the vendored description is the first change of a slice that needs a newer engine, and this one does not change what the application asks of the engine.

## Appendix E: 2026-12-01 decisions for GUI.5b

Numbers continue after D443. **Status:** approved by the project owner on 2026-12-01 (all recommendations; D456's banner wording is his). They build on D332 to D343 in the [v0.1 implementation plan](../IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer), D393 and D394, and on the engine's decisions SW1 to SW14 (sample workspace) and SI1 to SI14 (SEC identity). GUI.5b starts before GUI.5d because GUI.5d waits for IAN API.25; D392's dependencies are unchanged.

### The engine and the unit's shape

**D444 — Which engine 5b needs.** 5b cannot work against `0.2.0a1`. A new engine pre-release `0.2.0a2` cut from IAN `main` now (API.20 and API.21 are in it), made by a small IAN release unit in the same way as API.26 (version bump in `pyproject.toml`, `uv.lock` version line by hand, `schemas/openapi.json`, `docs/releases/0.2.0a2.md` listing migrations 0008 and 0009; the project owner pushes the tag). It does not wait for API.25: that becomes `0.2.0a3` for GUI.5d. Rejected: waiting for API.25 and shipping one bigger release, which delays 5b for work it does not use.

**D445 — How 5b gets that engine.** 5b is built and tested against IAN `main` (re-vendor, local engine package) while the release is made. Before the PR is ready, the same PR re-vendors to the release's commit and bumps `src-tauri/engine-pin.json` to `0.2.0a2` with the real checksums. This also does D443 (re-vendor to the release's commit) for this stage, so GUI.5e only repeats it if the engine moves again. The PR is not ready until the tag exists.

**D446 — Compatibility floor.** The version check of D388 refuses an engine older than the first one with workspaces and the SEC identity (`0.2.0a2`) with the existing "this engine needs updating" path (Repair for the managed engine, warning for `IAD_IAN_PATH` or PATH). The application also treats a missing `IAN-Workspace` header as "unknown, show nothing", never as "your own workspace".

**D447 — One PR or two.** Two parts, each with its own spec and PR, as 5a did. **5b1:** re-vendor and pin bump, workspace state and banner, SEC identity (first-run screen and Settings), landing rule. **5b2:** sample build, open, rebuild and remove, the first-run sample choice, Getting started's sample offer, Try it guide, `pnpm sandbox` change, real-engine test. 5b1 lands the safe, small part first; the sample needs the identity anyway. #36 closes in 5b2's PR ("Closes #36"); 5b1's says "Refs #36".

### First run and the SEC identity

**D448 — What "new user" means (D393).** The application keeps no copy of the identity and, per the project owner's design direction, the engine may later manage several user databases. First-run is derived from the engine, not from a flag about the person: the screen shows after setup (D404) when `GET /v1/sec-identity` says `configured: false` (no stored value and none from `SEC_USER_AGENT` or `.env`). A developer who has the variable set never sees it. The one thing kept locally is a presentation preference, "first-run screen was dismissed", so "Skip for now" is not asked again on every launch; the existing refresh notice (D205, D257) keeps nudging. A future second user database with no identity shows first-run again, which is correct.

**D449 — Landing after first-run (D393).** Leaving the first-run screen (saved or skipped) goes to Getting started once. Every later launch opens on Watchlists as today. Nothing stored decides this beyond D448's preference, so a user who clears the identity later is not treated as new.

**D450 — First-run screen content.** Investor words, no "engine" or "provider", no data source name. It explains why the identity is asked ("the public filing service asks every program to say who is using it"; the engine's glossary entry is linked through the existing term trigger), shows one text field with an example of the form ("Your Name you@example.com"), then the sample choice (D335, checked by default, only offered once an identity is saved or already set; in 5b1 the choice is absent). Buttons: Save and continue, Skip for now. "Skip for now" also unchecks and hides the sample choice with a line saying the sample needs the identity.

**D451 — Saving and read-back (SI5).** Save sends `PUT /v1/sec-identity`, then shows the engine's returned value in a read-only line "Saved as: ..." with an Edit button, so a typo is caught from what the engine stored, not from what was typed. The field is trimmed by the engine; the screen mirrors only the length limit as a hint (200) and lets the engine's `sec_identity_invalid` reasons (`empty`, `too_long`, `invalid_characters`) pick the message. No email-shape check (SI8).

**D452 — Identity privacy in the application.** The value is held only in the field and the engine's answer, never in preferences, local storage, logs, the diagnostic report (D394), the window title or a URL. The field has autocomplete off and spell-check off. It is shown in full only on first-run and in Settings.

**D453 — Settings screen.** A new route `/settings` and a sidebar item (the one Settings addition D336 allows). Two sections: **Your identity for the filing service** (field, Save, shown stored value, Clear) and **Sample workspace** (D336's four buttons, state, and progress). Clear asks first, naming what happens ("later requests use the next source, if any, or stop until you set one"). When `source` is `environment` or `settings_file` the screen says the identity is set outside the application, shows no value (SI5), and still lets the user store one, which then takes precedence. Nothing else in Settings in this unit.

**D454 — No identity yet, where it matters.** The existing refresh notice (`SecIdentityNotice`) gains a link to Settings, and now reads the identity state from `GET /v1/sec-identity` on change rather than a once-loaded copy of `/v1/info` (SI9: it takes effect on the next request, so the notice must clear without a restart). The sample build is not offered while no identity exists.

### Workspaces and the sample

**D455 — Knowing the active workspace (D334, SW11).** The API layer reads the `IAN-Workspace` header on every response and updates one application-wide workspace state; `GET /v1/workspace` is read at launch, on window focus and after each switch. So a switch made with `ian` shows in the next call or on focus. No polling timer.

**D456 — Banner and title.** One banner above every screen while the sample is active: "Sample workspace: anything you add here is not permanent and does not affect your real data" with a term trigger for "Sample workspace" and a "Back to my workspace" button; the window title ends with "(Sample)" (D334). Coloured as caution and never hidden, including on setup and failure screens that still reach the engine.

**D457 — Switching and stale screens.** Screen addresses carry ids from one workspace and mean nothing in the other. After every switch the application drops all cached screen data and the open details panel and goes to a fixed screen: Getting started after opening the sample, Watchlists after going back. Confirmations (D333) name what is discarded. Opening while the sample is active is a reset and needs the same confirmation (SW8). A switch refused during a running refresh or build (`workspace_switch_refused`) shows its investor-words message, and the buttons are disabled with the reason whenever the application knows a job runs.

**D458 — Sample build screen and states (D335, D337, SW5, SW6, SW9).** A build screen that reuses the refresh progress components, reached from first-run or Settings: starts `POST /v1/sample`, reads `GET /v1/sample` on a short interval for per-entry progress, and says it uses the internet and takes a few minutes. There is no cancel (SW5), so leaving the screen does not stop it; Settings shows "building" with a link back. States: `absent` (Build), `building`, `ready` (Open, Rebuild, Remove), `outdated` (Open still works; Rebuild offered, SW9), `failed` (the reason code in investor words, never a path; Rebuild). If the application closes during a build, the next launch just shows what the engine reports. Remove is disabled while the sample is active (`sample_active`).

**D459 — Getting started and the Try it guide (D338, D393).** Getting started gains a short block: with the sample ready or absent, "Open sample workspace" (building it first, D458); while the sample is open, a link to the Try it guide. The guide is a screen at `/try-it` (not a floating panel: the details panel is already a panel and a second one would fight it), opened from that link, the banner, and a sidebar item shown only while the sample is open. Six steps in the application's own catalog strings, each a link to the screen it describes: open the sample watchlist, read a run, compare the refresh, open a term's help, add a ticker, run a refresh. It names no company, strategy result, number or data source, and finds the sample's watchlist by being in the sample workspace, not by a hard-coded name. Steps carry no saved tick marks. Every analysis term in it is a trigger into the engine's help (D338). README gets the short "Try it" section.

**D460 — Multiple user databases (your design direction).** Nothing in the application assumes one database: no database name, path or count appears in strings, preferences or code; "Back to my workspace" means whichever user database the engine has active. The identity UI reads and writes only through the endpoints, so an engine that later scopes the identity per user database needs no change here.

**D461 — Data source names.** No string, step or message names a data source; where the application must say where something comes from it derives the name from `provider_id` as GUI.4 does (the project owner's rule of 2026-11-29).

### Checks and acceptance

**D462 — Tests (D339, D340).** CI: mock-engine Vitest and Playwright for first-run (saved, skipped, invalid, read-back), Settings (set, clear, environment source), banner and title, every switch and its confirmation, the stale-screen reset, refused switches, every sample state including failed and outdated, the compatibility floor, the missing header, and the Try it screen. One real-engine test in `pnpm test:engine` (outside the gate, D308) builds the sample with real providers, checks the banner and that the watchlist is the one the engine serves, naming no company or number. `pnpm sandbox` builds through the engine's sample, then adds `Sandbox Empty` and `Sandbox Scratch` (D340).

**D463 — Your live-data check (IAN #296 and IAD #36).** CI and the cloud cannot reach the real providers. The GUI.5b2 pull request text carries a short checklist for the project owner to run with a build against the `0.2.0a2` engine: enter a real identity on the first-run screen, build the sample with live data, walk the six Try it steps, refresh inside the sample, go back to the own workspace and confirm it is unchanged and the identity is still shown in Settings. That walk-through is the live check for IAN API.20, API.21 and GUI.5b together (IAN #296, IAD #36). `pnpm test:engine` is run where a real network exists, and the report says where it was not.

### Spec notes

Recorded 2026-12-01 when the GUI.5b1 spec was written. They make D446, D450, D451 and D455 concrete and change none of them.

- **The compatibility floor (D446) is a capability check.** IAN `main` still reports `0.2.0a1` until the release exists, so the application asks whether `GET /v1/info` names a `workspace`, which only an engine with workspaces and the stored SEC identity does. The managed engine's exact-version check of D388 is unchanged and moves to `0.2.0a2` with the pin.
- **A refused identity (D451).** The engine refuses a bad identity as `invalid_parameter` with a message for a person that never holds the value, and has no separate reason codes (IAN `docs/user/API.md`, "The SEC identity"). The form shows that message in the language the response says; a blank field is refused before anything is sent.
- **The workspace header (D455).** The webview is another origin than the engine, so it reads `IAN-Workspace` only when the engine lists it in `Access-Control-Expose-Headers`. The `0.2.0a2` release does; against any other engine the application falls back to `GET /v1/workspace` at launch, on window focus and after each switch.
- **Words (D450).** The screens name the SEC only through the engine's own term "SEC identity", which links to its glossary entry, and name no data source.
- **Settings position.** "Settings" is the last sidebar item, so "Help just above About" (D371) still holds.

## Appendix F: 2026-12-03 decisions for the prebuilt sample

**Status:** approved by the project owner on 2026-12-02. The engine's decisions PS1 to PS12 are in the engine's decision list; this appendix holds the desktop's, D464 to D472. **Why:** the live sample build failed in real use (a company's ticker moved to a holding company with no annual report, and one failed analysis failed the whole build), and users must never depend on live providers to get a sample. The engine ships the sample inside its release (0.2.0a4) and opens it offline. **Supersedes:** D335, D337 and D458 in full, and the sample parts of D450 and D459; D333, D334, D336 (the open and back controls), D338, D455 to D457, D460 and D461 stand.

**D464 — What is removed.** The sample build screen, the build, rebuild and remove calls in `src/api/sample.ts` (the file goes), the progress components, the states building, failed, outdated and absent, and their strings and tests. Settings keeps one Sample workspace section with Open sample workspace and Back to my workspace, driven by `GET /v1/workspace`.

**D465 — First run and Getting started.** First run is only the SEC identity (D448 to D452 unchanged). The sample choice and its line go. Getting started offers Open sample workspace at once, with nothing built and no identity needed.

**D466 — The SEC identity and Try it.** Opening and reading the sample needs no identity. Try it keeps its guided live steps as core steps: add a Momentum entry for a company the person knows (the guide names none, D461) and refresh the watchlist. Try it shows the identity notice with a Settings link at the top when no identity is set. A failure of those steps is that action's own failure and never touches the sample, which resets on leaving.

**D467 — Honesty about age.** Try it says the sample is a snapshot prepared on the date the engine gives, and that its figures are not today's, naming no company, number or source.

**D468 — Compatibility.** The API description is re-vendored and the managed engine pinned to `0.2.0a4` in the same pull request. The floor of D446 becomes the workspace document's `schema_version` 2; an engine that still builds the sample takes the existing "needs updating" path. No `/v1/sample` call is made.

**D469 — The sandbox (IAD #77).** `pnpm sandbox` no longer builds anything. It makes its own `Sandbox Empty` and `Sandbox Scratch` watchlists in its throwaway database with no live data, and the owner opens the sample through the application like any user. This unit closes IAD #77.

**D470 — Tests.** Mock-engine tests for open, back, the switch confirmations, the stale-screen reset (D457), a `sample_unavailable` answer, and Try it with the snapshot date and with and without an identity. The real-engine test of opening the sample needs no network; adding and refreshing a Momentum entry stays in `pnpm test:engine`, outside the gate (D308).

**D471 — Records.** D335, D337, D450, D458 and D459 are marked superseded above and in the v0.1 implementation plan's GUI.5 section; the charter's Settings line and `SMOKE_TESTING.md` follow.

**D472 — One pull request, after the engine release.** `feat/prebuilt-sample-desktop`, with its spec under `specs/`, no new dependency, "Closes #77".

## Appendix G: 2026-12-03 decisions for GUI.5d

Numbers continue after D472. **Status:** approved by the project owner on 2026-12-03 (all recommendations). They build on D332, D342, D350, D389, D390, D394, D401, D404, D446, D448 and D449, and on the engine's decisions DC1 to DC20 (API.25, released as engine 0.2.0a5). **Why:** the application stopped at a database that needed its one-time update, and gave the user no backup, restore or removal of their data.

### Scope and engine

**D473 — What GUI.5d is.** The plan's GUI.5d is "Updates and data safety": database care plus Tauri's signed updater.** This unit is **database care only**, one PR, branch `feat/gui-5d-database-care`: the one-time upgrade screen, backups, restore, and remove all data (**Closes #59**). The signed updater and D391's update confirmation move to a later unit **GUI.5f**, because the updater needs signing keys and a release feed, and Windows signing (#73) is not arranged and the budget for paid services is $0. The plan's GUI.5d row and section are renamed "Database care", GUI.5f is added as Planned, and GUI.5e (release acceptance) is unchanged. Not bundled: #24, #25, #34, #37, #45, #47, #48, #72, #73, #76 (unrelated).

**D474 — Engine pin and API description.** The same PR re-vendors the API description to `354d7e1` (`pnpm vendor-ian`, types regenerated) and bumps `src-tauri/engine-pin.json` to 0.2.0a5 with the published hashes (wheel 94688417...62e6, requirements unchanged 55b475b6...5038). The version floor of D446 rises from 0.2.0a2 to 0.2.0a5, because the app now depends on the database operations: an older engine gets the existing "needs updating" path (Repair for the managed engine, a warning for a developer engine).

### The one-time upgrade

**D475 — Where the upgrade is offered.** After setup and the compatibility check (D404, D446) and before first-run or any other screen, the app reads `GET /v1/database`. State `upgrade_required` shows one full-window screen; `ready`, `missing` and `fresh` carry on as today (the first use creates the database). Every window focus and every later request that fails with `database_upgrade_required` re-checks and returns to this screen, so an upgrade needed after the app was already open (for example the engine was changed under it) is handled the same way. Rejected: upgrading automatically, which DC2 rules out. The status is read alone before any screen asks the engine anything, because the engine can answer concurrent requests badly while the data needs its update; the screens wait for that first answer.

**D476 — The upgrade screen.** Investor words, no engine, file, command or backup-folder wording: "Your saved data needs a one-time update. Nothing is lost, and a backup is made first." Button **Update my data**; while it runs, a busy state saying not to close the window; on success it says what happened ("Updated. A backup of your data from <time> was made first.") and Continue goes where the app would have gone (first-run if it applies, else Watchlists). A failed run shows investor-words messages by code: `database_backup_failed` ("Nothing was changed. Free some disk space or check the folder permissions, then try again."), `database_migration_failed` ("The update did not finish. Your data was put back as it was; the backup made first is kept." with **Restore that backup** when the engine says a backup exists), `database_busy`/`operation_in_progress` (try again). The screen has no skip: every other screen would fail, so the only other action is closing the application.

**D477 — An engine newer than the data, or the reverse.** State `incompatible` (database made by a newer version) is not reachable through the API, because `ian serve` refuses to start (DC3). The existing launch-failure screen is kept but reworded for it: "Your saved data was made by a newer version of this application. Update the application to open it." No in-app recovery in this unit. The project owner is given a prefilled engine issue (let `ian serve` start for an incompatible database so the application can offer restoring an older backup), as post-V1.

**D478 — Engine updates (D389).** No separate "back up before the engine update" step in the app. A new pinned engine arrives through the existing Repair path (D403), the next start finds `upgrade_required`, and D476 is the whole flow: the engine makes and verifies the `before_upgrade` backup itself (DC9) and refuses to change anything if that fails. A migration failure offers restoring that backup (D476).

### Backups and restore

**D479 — Where it lives.** Settings (D453) gets a third section, **Your data**, below the SEC identity and sample workspace sections. Only for the user's own workspace; while the sample is open the section says so and offers "Back to my workspace" (D456).

**D480 — The backup list.** Reads `GET /v1/database/backups` when the screen opens and after each action. Each row: date and time in the user's locale, a kind in words ("Made by you", "Made before an update", "Made before a restore"), size (formatted from `size_bytes`), and Restore and Delete buttons. Shows no id and no path. A line explains: "Backups are kept on this computer next to your data. They protect against mistakes and failed updates, not against a lost or damaged disk." **Make a backup now** calls `POST /v1/database/backups` and shows the new row. Automatic backups are pruned by the engine (newest 5, DC7); the screen says so in one line. Delete asks first and works on any kind (DC4); the engine prunes the automatic ones anyway. Empty state: "No backups yet."

**D481 — Restore.** The confirmation (DC10, D333 style) names the backup's time and says: "All your data changes back to how it was on <time>: watchlists, saved results, refreshed data and your filing-service identity. Anything added since is lost. A backup of your current data is made first." Buttons Restore / Cancel. After success the app drops all cached screen data and the open details panel (as after a workspace switch, D457), re-reads `GET /v1/database`, and goes to the upgrade screen if the restored data is older (`upgrade_required`), else Watchlists. `backup_incompatible` ("This backup was made by a newer version of the application and cannot be used with this one."), `backup_not_found` (the list is read again and says the backup no longer exists) and `operation_in_progress`/`database_busy` get catalog messages. Restore is disabled with the reason whenever the app knows a refresh is running.

### Remove all data (#59)

**D482 — The action.** In **Your data**, a clearly separated "Remove all my data" button opens a confirmation (DC13, D350). It lists what is deleted in investor words: all watchlists and saved results, refreshed data, the filing-service identity stored by this application, the sample workspace, and **every backup**; it states it cannot be undone and that an identity set outside the application is not touched. The confirm button stays disabled until a checkbox "I understand this cannot be undone" is ticked (accessible, no typing a word). Calls `POST /v1/database/erase` with no body. Rejected: offering to keep the backups (DC13 rejected it as a privacy trap).

**D483 — After removal.** The app drops all cached data, clears its one stored preference "first-run screen was dismissed" (D448) so the person is treated as new, re-reads `GET /v1/database` (`missing`) and starts with the first-run screen, then Getting started (D449, D393). Not available while the sample workspace is open or while a refresh is known to run (disabled with the reason); the engine refuses a running refresh with `operation_in_progress` regardless.

### Messages, privacy, future

**D484 — Failure text.** The app words every new code from its own catalog, chosen by code, and never shows the engine's text for them (D300's "shown as given" list is not extended): `database_backup_failed`, `database_migration_failed`, `backup_not_found`, `backup_incompatible`, `operation_in_progress`, `database_busy`, `database_permission_denied`, `database_io_error`. The existing database launch and request messages that say "the analysis engine" and tell the user to restart are rewritten in investor words in the same change.

**D485 — No paths, no ids, one database.** No screen, message, URL, preference, log or test snapshot contains a database path or a backup id: backups are named only by their time. The screens speak of "your data", never a file or database name, and call the same path-less endpoints, so a future second user database (the project owner's database-registry direction) needs a chooser, not a rewrite.

**D486 — Glossary and help.** Backups and restore are about using this application, not analysis content, so the explanations live in the app's own catalog text (AGENTS.md rule), not in the engine's glossary. No term triggers and no new engine glossary entry.

**D487 — Diagnostics (D394).** The diagnostic report of D351 does not exist yet. When GUI.5e builds it, it takes the database state, current/expected revision and backup count from `GET /v1/database`. Nothing is added now.

### Verification and delivery

**D488 — How it is checked, and the order of work.** Spec `gui-5d.md` beside the plan, then steps committed in order: re-vendor and pin, database client and state, update screen, Settings' Your data (list, make, delete), restore, remove all data, wording and docs. CI (Linux on the pull request) runs the unit tests and the mocked browser tests, including every state and failure above. The real-engine tests (not part of CI) make a backup, delete it, and restore one against a throwaway database; removing all data is not in them, because it would delete the data their other tests read, and was checked once by hand on a throwaway database instead. Checks CI cannot do are the project owner's, in a visible session on Hera: update a copy of a real older database through the screen, and remove all data only on a throwaway data folder. Docs: this plan's table and sections and appendix, and a README note on backups.

### Added after the unit

**D489 — Current details beside a saved run's identity.** Amends D289, D290 and D416 for a panel opened from a saved run, on the project owner's request on 2026-12-03 (his variation of the proposal: always shown, with an alert). The panel keeps the identity the run recorded, then a separate Current details section shows today's profile (name, venue, kind, currency, when it was checked) and the stored company details, read from the engine's store with no lookup unless the person presses Look up. Above it, the application compares the two instrument identifiers the engine served: when both exist and differ, a high-visibility alert says the ticker names a different company today than in the run and that the details below do not describe the company the run analysed; when either is missing, a plain note says it could not tell. This equality check is the only thing the application derives. No data source name appears in the strings.

## Appendix H: 2026-12-04 decisions for GUI.5g

Numbers continue after D489. **Status:** approved by the project owner on 2026-12-04, with the amendment that backups are kept by default and that deleting them needs explicit confirmation. They amend D482 and D483 and build on the engine's decisions DC21 to DC28.

**D490 — Keep by default.** Remove all my data clears the current data and keeps every backup. The application always sends the engine's `delete_backups` field explicitly, never relying on the engine's default.

**D491 — The dialog.** The list of what is removed no longer names backups. When backups exist, a line says they are kept and that they still contain the data they were made from, including the filing-service identity stored by this application, and can be deleted one by one in Settings. D482's "I understand this cannot be undone" box is unchanged.

**D492 — Deleting the backups too.** When backups exist, the dialog shows an unticked box "Also delete all my backups". Ticking it adds "every backup" to the list and shows a second required box, "I understand my backups will be permanently deleted, and that I cannot get my data back from them afterwards". The confirm button needs both boxes; unticking the first clears the second. With no backups the option is not shown and `delete_backups` is false.

**D493 — After removal.** D483 is unchanged, and the backup list is read again so that the kept backups show in Settings. Restoring one works from the empty state, as D481 describes.

**D494 — Engine pin.** The application re-vendors to engine commit `42f8d04` and pins 0.2.0a6 with the release's checksums. An older engine ignores the request body and deletes every backup, so the managed engine, which always matches the pin, is the supported path; the application re-reads the backup list after the removal and shows what is there.

**D495 — Wording.** The strings follow the rules of D484 and D485: investor words, no file, path or id, no data source name. The explicit confirmation is the application's, because the engine cannot verify what the person was shown.

**D496 — Verification.** Unit tests for the client's request and the dialog's rules, browser tests for keeping and for deleting with both boxes, and the engine mock follows the new option. Removing all data stays out of the real-engine tests (D488).

**D497 — Leaving the first-run screen from the sidebar.** The first-run screen replaced every screen until "Skip for now" or Continue, so after a removal that keeps the backups Settings was unreachable and a kept backup could not be restored; the first-run text itself says the identity can be set later in Settings. Amends D448 and D451: choosing any sidebar item while the first-run screen is up leaves it, exactly as "Skip for now" does (the screen is not shown again), and opens the chosen screen. When backups exist the first-run screen says they were kept and that Settings, Your data restores one. Found by the project owner trying D493 in the sandbox on 2026-12-04.

**D498 — No current sidebar item under a screen of its own.** While setup, the one-time update or the first-run screen replaces every other screen, no sidebar item is marked as the current one (it is neither highlighted nor announced as the current page), because the screen shown is none of them. Found by the project owner on 2026-12-04, who chose this over drawing the first-run screen as a pop-up.

## Appendix I: 2026-12-07 decisions for GUI.5h

Numbers continue after D498. **Status:** decided on the recommendations of the unit's decision list while the project owner was away; none changes a stored format, an API contract or a dependency other than the engine release the unit was scoped to include.

**D499 — The engine's words.** A converted comparison is shown through the engine's Summary, Details and Diagnostics text, the way the application shows every analysis. The application adds no panel that reads the quote's notes, because that would create labels and parse free text, which AGENTS.md forbids. A structured field would be an engine API change and its own unit.

**D500 — Data source name.** No data source name is written into an application string; the credit comes inside the engine's text.

**D501 — Glossary.** The application introduces no new term, so it adds no glossary entry; the engine's entries "Currency Conversion" and "Bank of Canada Daily Average Rate" are served by its help.

**D502 — Engine release.** No release before 0.2.0a8 contains the conversion (0.2.0a7 was tagged before it merged). Engine 0.2.0a8 is prepared in the engine repository and tagged by the project owner.

**D503 — Pin and re-vendor.** `src-tauri/engine-pin.json` pins 0.2.0a8 with the wheel and requirements checksums of the release's `SHA256SUMS`, and the API description is re-vendored at engine commit `9c62de9` (tag `v0.2.0a8`); only its version text differs from the one vendored at `42f8d04`, so the generated types do not change.

**D504 — Tests.** The mock engine's summary text holds the engine's conversion lines, taken from a constant, and a browser test checks that they show on the run screen. The existing wrapping test covers their long lines.

**D505 — Failures.** A comparison that could not be converted (`exchange_rate_unavailable`, `exchange_rate_stale`) is explained by the engine's reason text, which the application already shows.

**D506 — Order.** The engine release PR merges first, the project owner pushes the tag, then this unit's pin is made and its pull request opened.

## Appendix J: 2026-12-07 sandbox shows the Canadian work

**D507 — The sandbox's Canadian watchlist (amends D469).** `pnpm sandbox` still makes no refresh and calls no data provider, but it now also creates a watchlist `Sandbox Canada` with one Graham Growth entry for WCN.TO (expected growth 5, AAA yield 4.5), added offline (the engine's ticker check only warns). The owner refreshes it in the application to see the linking of the Canadian listing and the exchange rate of the converted quote; that refresh needs an SEC identity and the internet. The sandbox prints a line saying so when it starts. The setup's own count check expects 3 watchlists with 1 entry and no runs or refreshes. No engine change.

## Appendix K: 2026-12-08 decisions for GUI.5i

Numbers continue after D507. **Status:** the project owner approved the unit as issue 94 describes it, with the engine pin folded in; the decisions below settle its details on the thread's recommendations and change no stored format, API contract or dependency other than the engine release the unit was scoped to include.

**D508 — Which entries show a message (amends D249).** A row whose entry stopped because of an unexpected problem with a `database_*` reason code shows the result's `error` text beside the term. The engine writes those messages to name only the state of the database, with no command, option or path, so they suit a person. Every other reason code still shows its term alone, as D249 decided, because its message can be written for the command line (`execution_error` says to run a command with `--debug`).

**D509 — Where the message comes from.** The message is the `error` of the entry's result in the refresh job's `finished` event, kept on the row as served. The application adds no catalog message per database code, so the engine's wording stays the one source and a new database code needs no application change.

**D510 — How it shows.** The message sits on its own line under the term, in the secondary text color, inside the same table cell. The term keeps its help popup.

**D511 — Language.** The refresh follower does not keep the job documents' `Content-Language`, as for the job's own failure on the same screen, so the message carries no `lang` attribute. The application ships one locale; keeping the language is part of adding a second.

**D512 — Tests.** A unit test covers the rows' message and the rule of D508, and a browser test checks that a `database_busy` entry shows the engine's message beside the term. The existing test still checks that an `execution_error` entry hides its message. The real-engine suite has no way to make the engine fail a refresh entry on the database, so it gains no test.

**D513 — Pin and order.** Engine 0.2.0a9 is prepared in the engine repository and tagged by the project owner; then `src-tauri/engine-pin.json` pins it with the wheel and requirements checksums of the release's `SHA256SUMS`, and the API description is re-vendored at engine commit `9304fe6` (tag `v0.2.0a9`). Only its version text differs from the one vendored at `9c62de9`, so the generated types do not change. The unit's pull request is opened after the pin.

## Appendix L: 2026-12-11 decisions for GUI.5k

Numbers continue after D513. **Status:** the project owner asked for this unit as issue 102 and the engine release notes describe it; the decisions below settle its details on the thread's recommendations. They change no stored format of the application's own and no dependency.

**D514 — One sample workspace, kept across restarts (amends D455, D457).** The engine keeps no current workspace, so the application chooses. It offers one sample workspace, named `sample`. While the sample is open, every request carries `IAN-Workspace: sample`. A request for the user's own workspace carries no header. The application keeps the name in the webview's local storage, so a restart returns to the sample, as the engine used to do. "Open sample workspace" first deletes a `sample` workspace that exists, then creates a fresh copy (SW8). "Back to my workspace" deletes the copy and clears the stored name. If a delete is refused, the application stays where it was and shows the engine's message.

**D515 — A workspace the engine no longer has.** When the engine answers `workspace_not_found` for a request that named the sample, or when the workspace list does not hold the stored name, the application goes back to the user's own workspace, clears the stored name and drops its caches. This covers a copy removed with the command line or by an erase.

**D516 — The SEC identity is the user's name and email (amends D451, D452).** The first-run screen and Settings show two fields, "Your name" and "Your email address", and send both with `PUT /v1/users/me`. The fields stop at 100 characters, as the engine's rule does. The application shows the stored values after a save, as before. The engine has no operation that clears them, so the "Remove" action and the line that named the source are gone, with the help term `sec-identity-source`. The application reads only `sec_identity_configured` from `GET /v1/info`.

**D517 — A refresh that waits.** A refresh started while another runs has the state `queued`. The progress screen says "Refresh of {subject} is waiting", the navigation marker says "Refresh waiting", and Stop removes it from the queue. The code `refresh_job_running` now means the queue is full, and the message says so.

**D518 — A refresh with no stored run.** A refresh that stored no run has no completion time. The refresh list and the comparison show its start time, and "No time recorded" when it has none.

**D519 — After removing all data.** An erase leaves the user's name and email alone, because they are in the settings folder. The first-run screen shows only when no identity is set, so after an erase the application opens Getting started. The erase dialog no longer lists the identity among what is removed and says that the name and email stay. The texts about backups no longer say that a backup holds the identity.

**D520 — Help terms.** The application reads the help documents from the engine at run time, so no help bundle is vendored. The test fixtures gain a term for each new failure code, and the vendored API description and its types move to engine commit `fba93a3`, the commit of tag `v0.2.0a12`. Tag `v0.2.0a11` has no release files, so the application pins 0.2.0a12. The two engine versions have the same API except for the version number.

**D521 — What the application does not send.** The application sends no `IAN-Client` header, and it never offers a scope. It uses the engine it starts with `ian serve`, whose token keeps every scope. Registered clients and their list belong to a later unit.

**D522 — Tests.** The unit tests cover the client's workspace header, the workspace record (open, leave, a missing copy) and the user endpoint. The mocked browser tests keep the user's name and email and the sample workspaces in the mock engine, and check the header on every request. The real-engine tests give each worker its own settings and data folders, so they never touch the contributor's name, email or sample workspaces, and they read the name and email from `GET /v1/users/me`.

## Appendix M: 2026-12-12 engine 0.2.0a13 and the status rows

Numbers continue after D522. **Status:** the project owner approved the engine's path to `1.0.0` on 2026-12-12 ([IAN v0.2 plan, Appendix A](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/IMPLEMENTATION_PLAN.md#appendix-a-path-to-release-100-decisions), items N21 and N22). Its first desktop item is this pin and the status rows below.

**D523 — Pin engine 0.2.0a13.** `src-tauri/engine-pin.json` pins engine 0.2.0a13 with the wheel and requirements checksums of the release's `SHA256SUMS`. The API description is re-vendored at engine commit `8481882`, the commit of tag `v0.2.0a13`. The release adds the Altman Z-Score strategy: a new document `altman`, a new selection `altman`, and watchlist entries that can hold that selection. The change is additive. The application names no strategy in its own code, so it shows Altman results, selections and watchlist entries from the engine's documents with no code change.

**D524 — Status rows.** The rows of GUI.5b, 5c, 5d, 5g, 5h, 5i and 5k stayed "In progress" after their pull requests merged. Each row now says Complete, with the date of its last merged pull request: GUI.5b 2026-12-03 (part 5b5), GUI.5d 2026-12-03, GUI.5c 2026-12-04 (the macOS quit fix), GUI.5g 2026-12-04, GUI.5h 2026-12-07, GUI.5i 2026-12-08 and GUI.5k 2026-12-10. The rows are ordered by date. Two items of GUI.5c are not done: Windows signing (D435, issue 73) and the Mac run (D439, issue 85). Both move to GUI.5e. Windows signing must be complete before release `1.0.0` (N22).

## Appendix N: 2026-12-19 decisions for GUI.5j

Numbers continue after D561. **Status:** the project owner approved the Overview decision list (OV1 to OV14) and the engine list it depends on (E1 to E4) on 2026-12-19, every item as recommended. OV1 to OV14 are D562 to D575, word for word below. The engine list's items are engine decisions and keep their own names:

- **E1:** the engine adds `origin_kind` to the refresh documents ([IAN issue 424](https://github.com/PeterPontbriand/investment-analysis-engine/issues/424), merged in the engine's FRZ.2).
- **E2:** the engine serves the result of each schedule's latest due time in the schedule documents: `last_due_at`, `last_due_result` (`started`, `skipped_late`, `not_started`) and `last_refresh_id` ([IAN issue 445](https://github.com/PeterPontbriand/investment-analysis-engine/issues/445)).
- **E3:** the engine corrects the stated order of its refreshes list (latest activity, not latest completion). No behaviour changes.
- **E4:** this unit waits for, and pins, the engine release that carries E1 and E2.

#### D562 (OV1). Unit and place in the plans

- **Recommended:** unit **GUI.5j "Overview screen"** in the GUI.5 slice plan. The GUI.7 plan and the engine's shared-service plan (SS27) already name GUI.5j. Decisions go in a new Appendix N. One branch, `feat/gui-5j-overview-45`, and one pull request with "Closes #45".
- Alternative: a new unit in the GUI.7 plan. The GUI.7 plan now excludes the Overview, so its scope line changes too.

#### D563 (OV2). Engine requests and pin

- **Recommended:** two requests, at the same time: `GET /v1/refreshes?limit=5` and `GET /v1/watchlists` (with `latest_refresh`), plus the help code sets the screen shows. No request per watchlist. If E2 is approved, a third request: `GET /v1/schedules`. The unit re-vendors the engine schema and pins the engine release from E4.

#### D564 (OV3). Facts of each refresh

- **Recommended:** each refresh shows, in one "Outcomes" cell:
  - one pill for each nonzero run outcome, in the order the engine serves them;
  - "Unexpected problem" and "Not started" with their counts, when above zero, with help from the glossary entries "Entry Stopped on an Unexpected Problem" and "Entry Not Started", as the refresh progress screen shows them;
  - the end state, when it is not `completed`, with the help term of its value (`queued`, `stopped`, `failed`, `interrupted`).
- A running refresh shows the existing "running" link to its progress. A refresh from before the engine stored records shows its pills only.

#### D565 (OV4). Which watchlists the second panel lists

The desktop must not judge which outcome matters. The glossary says an unavailable result "is not a fault", and not applicable is "a valid outcome".

- **Recommended:** list a watchlist when any of these is true:
  - (a) its latest refresh has a run whose outcome is not `completed`;
  - (b) its latest refresh has an entry with an unexpected problem or an entry not started;
  - (c) its latest refresh ended `stopped`, `failed` or `interrupted`;
  - (d) its schedule's latest due time did not start a refresh (E2 of the engine list below).
  
  The rule uses engine codes only. Each row shows the facts of OV3, so the person sees which kind. Note: a watchlist with an entry that is not applicable stays on the list after each refresh.
- Alternative B: list only (b), (c), (d) and runs with outcome `failed`. Less noise, but the desktop then decides that unavailable does not matter.
- Alternative C: list every watchlist with its latest refresh, with no filter. It repeats the Watchlists screen.

#### D566 (OV5). Recent refreshes panel

- **Recommended:** the 5 refreshes with the latest activity, in a table with four columns:
  - **Completed:** the time, formatted as on the Refreshes screen, linking to the refresh comparison.
  - **Watchlist:** the name when it ran, or the existing "Ad hoc entries" label with its help. Plain text, because the watchlist can be gone or renamed.
  - **Started by:** the help term of `origin_kind` (E1 of the engine list below), such as the schedule or an application.
  - **Outcomes:** the cell of OV3.
- Under the table, a link "All refreshes" opens the Refreshes screen.
- With no refresh yet: one line, "No refreshes yet.", and a link to Watchlists.

#### D567 (OV6). Watchlists panel

- **Recommended:** a table with three columns: **Watchlist** (the current name, linking to the watchlist), **Latest refresh** (the time, linking to its comparison) and **Outcomes** (the cell of OV3). For (d), the cell says that the scheduled refresh did not run, with the due time and the help term of `last_due_result`. Rows are ordered by the latest refresh, newest first.
- A watchlist with no refresh and no missed scheduled refresh is not listed.
- With no watchlist to list: one line, "The latest refresh of each watchlist completed every entry." When no watchlist has a refresh, the panel is left out, because OV5's empty line already says it.

#### D568 (OV7). Screen layout

- **Recommended:** title row "Overview" with no action buttons, no summary strip and no details panel. Each table sits in a `PanelSection` with its title above it, recent refreshes first. The screen loads both panels in one load, with one loading state and one failure state with "Try again" (`ScreenState`).

#### D569 (OV8). Sidebar and start screen

- **Recommended:** "Overview" is a sidebar item after "Getting started" (and "Try it" while the sample is open) and before "Analyze a ticker".
- **Recommended:** the application opens on Overview on every start after the first, in place of Watchlists (amends D449). The places that now land on Watchlists as the home screen also land on Overview: after the data update (D475) and after "Back to my workspace" (D457). A new user still lands on Getting started after the first-run screen.
- Alternative: keep Watchlists as the start screen and only add the sidebar item.

#### D570 (OV9). When the data loads

- **Recommended:** the screen loads when it opens, on "Try again", and again when a refresh that the application follows ends. This includes a scheduled refresh, because refreshes now end while the screen is open and nobody started them from the desktop.
- Alternative: load only when the screen opens, as the other list screens do.

#### D571 (OV10). The comparison and Refreshes screens

An Overview row that says "stopped" links to a comparison that does not say it today. The desktop shows no record fact outside the progress screen.

- **Recommended:** the refresh comparison gains one line under its title when the record says more than the runs: the end state, when it is not `completed`, and the counts of entries without a run, for example "This refresh was stopped. 3 entries were not started." The Refreshes table shows the end state beside the time when it is not `completed`.
- Alternative: leave both screens as they are.

#### D572 (OV11). Words, help and glossary

- **Recommended:** screen text follows the interface text rules, all in the message catalog:
  - title "Overview"; panel titles "Recent refreshes" and "Watchlists to check";
  - column headers "Completed", "Watchlist", "Started by", "Latest refresh", "Outcomes";
  - the lines of OV5, OV6 and OV10.
- Outcome pills, end states, origin kinds and the "Ad hoc entries" label explain themselves through the engine's help. Panel titles stay plain text.
- Getting started gains one line for the new screen, with "refresh" and "watchlist" as help triggers.
- No new term, no acronym and no data source name, so no glossary entry. No internal technical detail.

#### D573 (OV12). Documents

- **Recommended:** update Getting started (OV11), the GUI.5 slice plan (sequence row, unit section, Appendix N), and the GUI.7 plan's engine gaps table (G4 closed by the pinned release). The Try it guide, README and SCREEN_LAYOUT.md do not change.

#### D574 (OV13). Tests

- **Recommended:**
  - Unit tests: every branch of the OV4 rule, the order of OV6, and the OV3 cell for each end state, with and without a record.
  - Browser tests with the mock engine, Chromium and WebKit, both text directions: both panels, their links, the empty lines, the running link, the failure state, the reload when a refresh ends, the comparison line, the sidebar order and the start screen. Existing tests that expect Watchlists as the start screen or the old sidebar order change with it.
  - Real-engine test: the recent refreshes panel matches what `GET /v1/refreshes` serves, and the watchlists panel matches `GET /v1/watchlists`. It passes with and without an SEC identity.

#### D575 (OV14). Where the checks run

- **Recommended:** the thread implements in the cloud and pushes the branch, and pull-request CI runs the gate and the browser tests. The thread runs the real-engine test in the cloud with the pinned engine. The real-engine tests use a child `ian serve`, which runs no schedules, so one short check on the project owner's PC remains: set a schedule a few minutes ahead, close the desktop, wait, open it, and see the scheduled refresh on the Overview.

#### Not in this unit

- Holdings, value, performance or any portfolio view.
- A change to the Watchlists screen.
- `pnpm sandbox` still makes no refresh (D507), so the sandbox Overview starts empty until a refresh runs.

#### D590 to D593: what the watchlists to check say (2026-12-20)

The project owner approved these on 2026-12-20, after a check on a Windows PC. A watchlist was listed only for unavailable and not applicable results, and the list did not say why it was there or what to do. Numbers continue after D589 (GUI.7c).

- **D590. List only what a person can act on (amends D565).** A watchlist is listed for a refresh that ended `stopped`, `failed` or `interrupted`, a missed scheduled refresh, a failed result, an entry with an unexpected problem, or an entry not started. An unavailable or a not applicable result no longer lists a watchlist: the glossary calls them "not a fault" and "a valid outcome", and the same counts come back on every refresh. They still show on the comparison and the Refreshes screen.
- **D591. A "Why" column.** Each row has one sentence that names its most serious reason, then "and N other reasons" when it has more. The order is: how the refresh ended, the missed scheduled refresh, failed results, entries with an unexpected problem, entries not started. The sentence links to the latest refresh's comparison, except for a missed scheduled refresh, which has no refresh to show; that sentence keeps the help term of `last_due_result`. The outcomes stay in their own column.
- **D592. "Refresh now" on each row.** Each row has the app's existing "Refresh now" button, as on the watchlist screen: it starts a refresh of that watchlist and opens its progress. A refused start shows the same note as on the watchlist screen, under the table.
- **D593. A line under the panel title.** Above the table: "The latest refreshes of these watchlists should be reviewed, since they did not go as planned." It draws attention and gives no command. With no watchlist to check, the panel says "All recent watchlist refreshes completed successfully." in its place (amends D567's empty line).

#### Build choices

- The Overview asks the engine for a running refresh each time it opens. The app otherwise finds a running refresh only at start. A scheduled refresh that starts while the Overview is open shows the next time the Overview opens.
- The comparison shows the record facts as the same pills and term names that the Overview uses, beside the counts. It does not show them as a sentence.
- The browser tests with the mock engine that start on another screen reach it through the sidebar, because the start screen is now the Overview.
- The engine pin moved to GUI.7g (issue 115), which pins `0.2.0a15`. This unit pins nothing of its own.
- A missed scheduled refresh (D565 (d)) shows in the Outcomes cell as "The scheduled refresh due {time} did not run:" and the help term of `last_due_result`. A watchlist with no refresh shows "No refresh yet" as its latest refresh. Rows are ordered by the later of the latest refresh's activity and the missed due time.
- The Overview reads the schedules only in the user's own workspace, because a sample workspace's schedules never run (D541).
- The "Watchlists to check" panel also shows when no watchlist has a refresh but a scheduled refresh was missed.
- "Started by" is empty for a refresh from before the engine kept records, which has no `origin_kind`.
- After the project owner's PC check (2026-12-20): the Overview's tables are no longer panels inside panels. `PanelSection` gains `bare`, and the watchlist screen's refreshes table uses it too. "Show all refreshes" and "Open Watchlists" are buttons, not links. `SCREEN_LAYOUT.md` states both rules.
- After the project owner's review (2026-12-20), amending D568: "Watchlists to check" comes first and "Recent refreshes" below it, because the watchlists that need a look matter most on this screen. Recent refreshes keeps its 5 rows (D566). "Watchlists to check" has no row limit: it shows 50 rows, and "Show more" adds 50 more, as the app's other long lists do.
- After the project owner's review (2026-12-20): a refresh's end state (D564) shows as a pill beside the outcome pills, on the Overview and on the comparison. A failed refresh is red, and a stopped or interrupted one has the caution colour.
- After the same review: a missed scheduled refresh shows as a pill among the outcomes, "Skipped" or "Did not start", in place of the term after the Why sentence. "Watchlists to check" gains a "Started by" column: "Schedule" when the row's leading reason is a missed scheduled refresh, else who started the latest refresh. Both "Started by" columns show the application's short words ("Schedule", "Application", "Unnamed program", "Command line") in place of the engine's term names, which repeat "Started by". Each short word and pill still opens the engine's term.

## Appendix O: 2026-12-21 decisions for GUI.5l and GUI.5m

Numbers continue after D633. D594 to D633 belong to other open pull requests. **Status:** the project owner approved every recommendation of the issue 87 decision list (AS1 to AS6) on 2026-12-20. AS1 to AS6 are D634 to D638 below.

#### D634 (AS1). Do not fill in an empty As of date
An empty As of date stays empty and means "the latest data". The Add entries and Analyze a ticker screens do not fill in today's date. A stored date is a time boundary: the engine reuses it in every refresh, so a filled-in date would freeze the entry on its first day. The person would then have to edit each entry by hand to move forward.

#### D635 (AS2). Existing entries stay as they are
Entries without a date keep meaning "the latest data". No migration is written.

#### D636 (AS3). The comparison note needs the engine
The comparison shows a short note above the table when its runs have more than one effective date, and no note when they agree. The engine adds `effective_as_of` to each run of the comparison data. The Desktop app adds the note in GUI.5m, after it pins the engine release that carries the field. The completion times that the comparison already shows stay as they are. Rejected: guessing the data date from the completion range (a new filing can arrive within one day), and no change.

#### D637 (AS4 and AS5). Hint and glossary wording
Only D636 needs an engine change. The hint on both screens reads "Leave empty to use the latest data each time the entry is analyzed. A date keeps every refresh at that date." The term "As-of Date" belongs to the engine's glossary and reaches the Desktop app in the help bundle. The engine glossary gains one sentence: an empty as-of date means the latest data at the time of each analysis, and a refresh keeps a stored date. It ships with the engine release of D636, and the Desktop app then re-vendors the help bundle.

#### D638 (AS6). Where the decision lives and when the issue closes
The decisions are recorded here. This unit's pull request refers to issue 87 without closing it. Issue 87 closes with the pull request of GUI.5m, which builds the note. The engine issue for D636 and D637 is linked in issue 87.

## Appendix P: 2026-12-22 decisions for GUI.5m

#### D649. What counts as a different data date
Each run of a comparison has an `effective_as_of`, which is a date when the run asked for a date and an instant when it asked for the latest data. The note compares calendar days: the first ten characters of the value, which is the day as the Engine writes it. Two runs of one day give no note. A run without the field takes no part. This keeps the note to the case that D636 names, data from different days, and does not fire because runs finished some minutes apart.

#### D650. The wording of the note
The note reads "The runs in this comparison used data from different days. Open a run to see which day it used." It does not give a reason, because a person can also give entries different dates. It sits under the data terms line and above the outcome counts.

#### D651. The pin moves to `0.2.0a17`
The pin moves from `0.2.0a15` to `0.2.0a17`, which carries the field (engine issue 461) and the "As-of Date" glossary sentence of D637. The vendored API description is replaced by the one at engine commit `2a68d87b39f2cbaf180ed5bdaf46922fe83d6e54`. The Desktop app has no copy of the help bundle: the Help screen reads the bundle from the installed Engine, so D637's re-vendor needs no file here. The two Engine concept guides of GUI.8 D645 are in `0.2.0a17`, and the Desktop guide links to them. The new price lookup (`GET /v1/prices`) is not used by any screen in this unit.

## Appendix Q: 2026-12-22 decisions for GUI.5e

The project owner approved decisions D680 to D697 on 2026-12-22, each as recommended. Facts were checked that day against `main` of the desktop (`e8f4d6f`), the suite and the engine, and against SignPath Foundation's terms page, which calls itself a draft.

#### D680. Apply to SignPath Foundation before 1.0
The project owner applies as soon as D681 is done and the desktop has its first public release (D682), in one application that names both repositories (EI14). This keeps N22 and gives SignPath the whole release-candidate round to answer.

#### D681. What is true before the application
Issue 73 is reopened (GitHub closed it by mistake when PR #132 merged). The suite signing issue is filed. Multi-factor sign-in is on for GitHub, and for SignPath when the account exists. One suite pull request adds a "Code signing policy" section to the suite README and download page, saying plainly that no build is signed yet (this amends SR10). The application says that one maintainer holds the author, reviewer and approver roles, and that every change goes through a pull request.

#### D682. The first public release is 0.9.0
The desktop releases as `0.9.0` now, pinned to Engine `0.2.0a17`, through the release workflow, as a GitHub pre-release whose notes say it is a preview. SignPath then sees a release, and the acceptance round can test an update from it.

#### D683. Release candidates are 1.0.0-rc.N
Release candidates are `1.0.0-rc.1`, `1.0.0-rc.2` and so on, the form that Tauri requires. The suite installer learns to read that form as the same as `1.0.0rc1` (GUI.5e1). The first release workflow run of an `-rc` version checks that the Windows setup program accepts the version. If it does not, the implementer stops and reports.

#### D684. The exit if SignPath refuses or does not answer
The project owner decides at the end of the release-candidate round. Accepted: sign, then release `1.0.0`. Refused: release the desktop and suite `1.0.0` unsigned on Windows, say what Windows shows, and amend N22 to "signing as soon as a free route exists". No answer: wait up to three weeks after the round passes, then do as for refused. A paid certificate stays out while the budget is USD 0. The Engine's `1.0.0` never waits for signing.

**Decided 2026-12-23:** the project owner took the refused outcome now. The desktop and suite installer `1.0.0` ship unsigned on Windows, and signing comes in a later release. The application to SignPath Foundation can still go in after `0.9.0` is public, but it no longer blocks `1.0.0`. Its change to N22 is in [N22 in the engine plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/IMPLEMENTATION_PLAN.md), which the engine's `1.0.0rc2` change amends.

**Decided 2026-12-28:** macOS is a preview tier that CI gates, and no person has to test it. Desktop `1.0.0` ships for Windows and Linux, which passed the `1.0.0-rc.2` round, and the macOS build ships labelled as a preview. A Mac round is optional, and one round moves macOS to supported. The tiers are in [Release acceptance](../../../RELEASE_ACCEPTANCE.md#platform-tiers). The decision list is MP1 to MP11.

**Decided 2026-12-29:** SignPath Foundation declined both applications (the desktop and the suite installer) for too little public visibility. Nothing blocks a later application. The reapplication signals are in [Release signing](../../../RELEASE_SIGNING.md#windows-a-code-signing-route-the-project-owner-arranges-it). Issue 73 stays open.

#### D685. The signing step
When SignPath accepts, one pull request in each repository adds `signpath/github-action-submit-signing-request` between the Windows build and the release, only in the release workflow. It uses the secret `SIGNPATH_API_TOKEN` and the variables `SIGNPATH_ORGANIZATION_ID` and `SIGNPATH_PROJECT_SLUG`, with the signing policy `release-signing`. The project owner approves each release in SignPath, never gives the token to a thread, and records what Windows shows on a clean machine. Issue 73 closes then.

#### D686. A release workflow
`.github/workflows/release.yaml` runs on a tag `v<version>`. It checks the version files, the notes file and the engine pin, builds the Windows setup program, the macOS `.dmg` and `.app.tar.gz` for Apple silicon and Intel, and the Linux AppImage, writes one `SHA256SUMS`, and makes a draft release that it publishes after it attaches every file. A version with `-rc`, `-beta` or `-alpha`, and `0.9.0`, is a pre-release; the workflow treats every version that starts with `0.` so. The setup program is kept as a workflow artifact before it is attached. `package.yaml` is unchanged. Built in GUI.5e2.

**Changed 2026-12-23:** the project owner decided that Intel macOS is not worth a delay, after the Intel job of the `v0.9.0` run found no runner twice. The release workflow builds no Intel Mac files. The first public desktop release is `0.9.1`, because the `v0.9.0` tag points to a commit with the old workflow and was never published. Release notes say that there is no Intel Mac build. `package.yaml` keeps its Intel job for test builds.

**Changed 2026-12-24:** GitHub did not give a macOS runner for the Apple silicon job of the `v0.9.1` run, and the job was cancelled after 16 minutes, which skipped the release. The macOS build is now its own job, `build-mac`. The release publishes from the Windows and Linux builds. The `add-mac` job then adds the macOS files and extends `SHA256SUMS` when `build-mac` passes. After a failed or cancelled `build-mac`, "Re-run failed jobs" repeats only `build-mac` and `add-mac`. The `v0.9.1` tag is moved to the commit with this change, because a tag runs the workflow of its own commit and nothing was published.

**Corrected 2026-12-24:** the `v0.9.1` run was a capacity failure ("jobs targeting macOS arm64 runners may experience longer queue times"), and `v0.9.1` was never published. The `v1.0.0-rc.1` run then failed at once with "The configuration 'macos-14-arm64-us-default' is not supported", because `build-mac` used the label `macos-14`. The job uses `macos-latest` again, which built the Apple silicon file of the `v0.9.0` run. A re-run uses the workflow file of the tag's commit, so the workflow has a manual input, `attach_mac_to_tag`, that builds only the macOS files from a published tag and adds them to its release.

#### D687. Each release goes into the catalogue
After each desktop release, a catalogue pull request in the suite repository lists it, with the minimum engine set to the pinned version. Release builds read only the published catalogue (SR1), so a separate test catalogue would not test the real path.

#### D688. Release notes and records
`docs/releases/<version>.md` names the pinned engine version, whether the Windows build is signed, the macOS Open Anyway step, known issues, and a link to the code signing policy. Each release candidate re-vendors the engine's API description and pins it (D443). Built in GUI.5e2 as `docs/releases/README.md`; the first notes file belongs to GUI.5e3.

#### D689. Where each platform is checked
Windows in Windows Sandbox (a new local Windows user on Windows Home), Linux in an Ubuntu Desktop LTS virtual machine restored to a clean snapshot, macOS in a new user account on the tester's Mac (SR11). Each check starts with nothing installed and downloads the suite installer from the download page.

#### D690. The acceptance checklist
One list, run through the suite installer: download and open the suite installer; install the Engine and the desktop; enter the SEC identity and follow the Try it guide; run a representative analysis (one US ticker, one linked `.TO` ticker, a refresh, a saved run, its views, the Overview, a price lookup); turn off the network during a refresh and add an unknown ticker; stop the Engine, see the recovery and make the diagnostic report; update from the previous release; remove and reinstall the desktop with the data kept; open the Help, the user guide and the documentation website. It passes when every item passes, or when the project owner rules a failure non-blocking and it gets an issue.

#### D691. The checklist's form and results
The list is `docs/project/RELEASE_ACCEPTANCE.md` with one column per platform (GUI.5e4). The result of each round goes into one issue per release candidate. The Mac part goes into an updated fillable `MAC_TEST_GUIDE.pdf`. GUI.6 can retire `SMOKE_TESTING.md` in favour of the list (D310); GUI.5e does not delete it.

#### D692. The Mac round
One round, on `1.0.0-rc.1`: the items of issue 85, the suite installer's Mac check (SR11) and the Mac column of D690. A later release candidate gets a Mac re-check only of items that its fixes touch in macOS-specific code.

#### D693. Linux check timing
The Linux virtual machine check runs once per release candidate, with Windows. The setup steps go into `RELEASE_ACCEPTANCE.md`.

#### D694. Parts and branches
GUI.5e1 (suite, `feat/gui-5e1-signing-policy-and-versions`): the policy section and the version spelling. GUI.5e2 (desktop, `feat/gui-5e2-release-workflow`): the release workflow, the notes file and these records. GUI.5e3 (desktop, `feat/gui-5e3-release-0.9.0`): version `0.9.0`, its notes, then the catalogue pull request. GUI.5e4 (desktop, `feat/gui-5e4-acceptance-checklist`): `RELEASE_ACCEPTANCE.md` and the Mac guide. GUI.5e5 (desktop and suite, after SignPath accepts): the signing step. The acceptance rounds are records in issues.

#### D695. Out-of-date scope text
The GUI.5e scope no longer lists signed updater artifacts, updates as a desktop feature or repair, because the suite installer owns them (EI10, GUI.7e). The GUI.7 note "GUI.5e documents the commands" is replaced by "the suite installer removes the desktop".

#### D696. Who does what
Threads build the pull requests and stop with CI green until the coordinator's go. The project owner reopens issue 73, files the suite issue, sets up multi-factor sign-in, applies to SignPath, pushes the tags, and runs the Windows and Linux checks. The Mac tester runs the Mac round.

#### D697. Order
1. Project owner: reopen issue 73 (done), file the suite signing issue, check multi-factor sign-in.
2. GUI.5e1 and GUI.5e2, in parallel, after the suite installer `0.1.2` release merges.
3. GUI.5e3: tag `v0.9.0`, then the catalogue pull request.
4. Project owner applies to SignPath Foundation for both repositories. The application no longer blocks `1.0.0` (D684, decided 2026-12-23).
5. GUI.5e4, while SignPath reviews.
6. Engine `1.0.0rc1`; the desktop pins it and releases `1.0.0-rc.1`; catalogue pull request; acceptance round on Windows, Linux and Mac; fix rounds.
7. GUI.5e5 when SignPath accepts. It no longer blocks `1.0.0` (decision of 2026-12-23 under D684), so it may come in a later release.
8. `1.0.0` of the desktop and the suite installer, unsigned on Windows, after the Engine's `1.0.0` (D684, decided 2026-12-23).

## Appendix R: 2026-12-22 decisions for GUI.5n

The project owner approved D652 to D669, in their second version, on 2026-12-22. The engine side of the price lookup has its own decisions in the Engine's plan, and this unit does not wait for them (D669).

#### D652. Where prices show
- **Problem:** A price could show on the watchlist screen, the ticker details panel and preview, the Overview or the Analyze screen.
- **Recommendation:** Show prices only on the watchlist screen in this unit, as issue #122 asks.
- **Why:** It is the screen where a person looks at a list of tickers. The ticker panel opens from many screens, including run screens, where a current price beside a run's past data could mislead.
- **Rejected:** A price line in the ticker details panel and preview. It can be a later unit if the project owner wants it.

#### D653. A column in the entries table
- **Recommendation:** Add a column "Price" after the Ticker column. Each row shows the price of its ticker. When two entries have the same ticker (for example two strategies), both rows show the same price, from one item of the engine's answer.
- **Why:** The person reads the price beside the ticker. A separate table of distinct tickers would repeat the ticker list.
- **Rejected:** A separate "Prices" panel below the table.

#### D654. Entries with a stored As of date (revised in v2)
- **Problem:** An entry can store an As of date (D634). A current price beside a row dated in the past can look like the price on that date. v1 showed the current price on every row to keep to one request group.
- **Recommendation:** An entry with an As of date shows the price as of that date: the close of the last session on or before it. An entry without a date shows the current price. The date is the calendar day of the stored value, the first ten characters as the engine writes it (as D649). When the close is from an earlier session (reason `earlier_session`), the cell adds a short second line, "Close of Dec 19". The column title "Price" has a glossary mark that opens the engine's term "Price Lookup", which explains both kinds.
- **Why:** The cost that v1 avoided is small. A close of a finished day never changes, so the engine reuses it from its cache however old it is, and a later request for the same ticker and date asks no data source. Only the first look at each ticker and date costs a data-source request. The price then matches what the entry analyses, which is what the person expects on that row.
- **Rejected:** The current price on every row (v1); an empty cell for dated entries.
- **Scope note:** Issue #122 put as-of prices out of scope. This decision changes that, and the pull request text says so.

#### D655. How a price is written
- **Recommendation:** The cell shows the number, then the currency code exactly as the engine writes it, for example "48.12 USD" or "1,234.5 GBp". The number uses the person's locale for separators, with 2 to 4 decimal places. The application does not format it as money with a currency symbol. When `quote_currency` is null, the cell shows the number alone.
- **Why:** The currency style of `Intl.NumberFormat` reads `GBp` (pence) as `GBP` (pounds), which is 100 times larger. A dollar sign also does not tell Canadian from US dollars.

#### D656. A missing price
- **Recommendation:** An item with the outcome `unavailable` shows the engine's term name for that outcome (the `PriceOutcome` code set) as a caution pill. The pill opens the price details (D657), which give the engine's `reason` text and the term for the `reason_code`. A missing price is never "0", "-" or an empty cell.
- **Why:** The engine's names and reasons stay the only source of the words, as for run outcomes. Issue #122 asks for "Price unavailable" with the engine's reason. The term name is the engine's wording of that.

#### D657. Price details in the details panel
- **Recommendation:** The price in each cell is a button. It opens the screen's one details panel (`useDetailsPanel`), titled "Price of KO" for the ticker KO. The panel shows, each only when the engine gives a value: the price and currency; which price it is (current, or as of the requested date); the price date, as "Close of" for an as-of price; when the data source gave the price (`retrieved_at`, local time); when the market observed it (`observed_at`); the quote freshness, as the engine's term; whether the price was reused or fetched (`source`, as the engine's term); the listing venue; the data source name (D661); the reason, for a missing price; and the data terms line of the item.
- **Why:** SCREEN_LAYOUT.md puts details in the one details panel. A table cell has no room for six facts, and a tooltip cannot be read with a keyboard.

#### D658. Quote freshness in the table
- **Recommendation:** A current price whose `quote_freshness` is not `recent_retrieval` shows a caution pill after the number, with the engine's term name for that status (`QuoteFreshnessStatus`). A recent price shows no pill. An as-of price has the status `historical` and never shows a freshness pill: its date already says which day it is from.
- **Why:** The person must see an old price without opening the panel. A pill on every row would hide the rows that need attention.

#### D659. When the screen asks for prices (revised in v2)
- **Recommendation:** The screen asks for prices only when it opens and when the person presses "Update prices", a new icon button in the title row. It does not ask after an entry is removed, and it never asks on a timer. After a removal the other rows keep their prices. Adding entries happens on the Add entries screen, so the person comes back to the watchlist screen, which opens and asks then. "Update prices" asks again for every row with `max_age_seconds` set to 60, a named constant, for the current prices. The default freshness limit (5 minutes in the engine) applies when the screen opens.
- **Why:** The person edits the watchlist first and then asks for prices when they want them. A timer would fetch prices while nobody looks, and each fetch counts against the data source's limits. A button that always fetches (`max_age_seconds` 0) would send one data-source request for each ticker at every click; 60 seconds lets a person get a newer price without repeated clicks fetching again. An as-of price has no age limit to set: a finished day's close is reused from the engine's cache.
- **Rejected:** A request after each edit (v1); an automatic update every few minutes; a separate refresh after adding entries.

#### D660. How the requests are sent
- **Recommendation:** The application groups the rows: one group for the rows without an As of date (current prices), and one group for each distinct As of date. In each group it sends the distinct tickers, in entry order, in requests of at most 50. It sends the requests one after another, the current group first and then the dates in the order of the rows. Each request fills its cells when it arrives. Until then, a cell shows a moving placeholder bar (SCREEN_LAYOUT.md: no percentage). The rest of the screen does not wait for prices.
- **Why:** 50 is the engine's limit for one request, and one request holds one kind of price and one date (WP3). One request at a time keeps the load on the data source low, and a large watchlist still shows its first prices quickly.

#### D661. Data terms and data source
- **Recommendation:** When at least one price shows, a data terms line (`DataTermsLine`) shows below the summary line, from the items' license classes and provider ids. The data source name comes from the engine's information for each `provider_id`, never from application text. With prices from Yahoo Finance, the line says "personal use only".
- **Why:** This follows D624 to D629 and the project rule that no data source name is hard-coded.

#### D662. Summary line above the table
- **Recommendation:** When current prices show, one summary line above the table reads "Current prices as of 10:42 PM.", with the time of the oldest `retrieved_at` among the shown current prices, in local time. As-of prices take no part: each row's As of column already gives its date. When the prices are from more than one day, the line gives the date too. After "Update prices", the line changes and screen readers hear it once (`announcer`). No notification block is shown for a successful update.
- **Why:** The person needs to know how old the prices are without opening every panel. The oldest time is the honest one. SCREEN_LAYOUT.md says a summary is not a notification.

#### D663. When the request fails
- **Recommendation:** When a whole price request fails (the engine is stopped, refuses the request, for example an As of date that is later than today in UTC, or answers with an error), the screen's notification block shows "Prices could not be loaded." with the engine's message, as `ActionFailure` shows it, and a "Try again" button. The cells of that request stay empty, the table and its other actions stay usable, and the summary line is not shown. A failed request does not stop the requests after it.
- **Why:** A price is extra information. Its failure must not block the watchlist. SCREEN_LAYOUT.md puts a failure in the one notification block.

#### D664. An engine without prices
- **Recommendation:** The application shows the column, the summary line and the button only when the engine's `features` list includes `prices` (a new `supportsPrices` value in `src/api/info.ts`). Without it, the screen is as it is today and gives no message.
- **Why:** An installed or remote engine (GUI.7e) can be older than `0.2.0a17`. The feature list is the engine's own statement of what it offers.

#### D665. Sorting
- **Recommendation:** The "Price" column has no sort button.
- **Why:** The prices are in different currencies and are not converted. Ordering 50 CAD before 40 USD would suggest a comparison that does not hold. SCREEN_LAYOUT.md sorts only where sorting means something.

#### D666. The sample workspace
- **Recommendation:** Prices show in the sample workspace as in the user's own workspace. They are looked up live, like any other price.
- **Check for the implementer:** Confirm that the engine answers `GET /v1/prices` in the sample workspace (the route may write fetched prices to that workspace's cache). If the engine refuses there, stop and escalate. Do not hide the column without a decision.
- **Why:** The sample watchlists hold real tickers, so a live price is a good first look at the feature. No price enters the shipped sample file, because it is looked up on the person's own computer.

#### D667. Interface text
- **Recommendation:** The message catalog gains these texts, following the interface text rules in AGENTS.md:
  - Column title: "Price".
  - Second line for a close from an earlier session: "Close of {date}".
  - Title-row button: "Update prices".
  - Panel title: "Price of {ticker}".
  - Panel labels: "Price", "Current price", "Price as of {date}", "Close of", "Received from the data source", "Observed by the market", "Data source".
  - Summary: "Current prices as of {time}." and "Current prices as of {date}, {time}."
  - Failure: "Prices could not be loaded."
  - Every outcome, reason, freshness and source name comes from the engine's terms, never from the catalog.
- The Desktop guide (GUI.8) gains three sentences in its watchlist section: what the column shows for an entry with and without an As of date, and that "Update prices" asks again. The browser test that compares the guide with the screens (D644) covers the new names.

#### D668. Tests
- **Recommendation:**
  - Unit tests: the price text (D655, including `GBp`, a null currency and 2 to 4 decimals); the request groups (D660: one current group and one group for each date, distinct tickers, order kept, 120 tickers give 3 requests, a stored instant gives its calendar day); the summary time (D662: the oldest time, a second day adds the date).
  - Browser tests with the engine mock: current and as-of prices show; a close from an earlier session shows its second line; removing an entry sends no price request; a missing price shows its pill and its reason in the panel; an expired price shows its freshness pill; a failed request shows the notification and "Try again" works; an engine without `prices` shows no column; "Update prices" sends `max_age_seconds=60`; the data terms line names the source from the engine's information.
  - Real-engine suite (`pnpm test:engine`, run by hand, not in CI): one test that a watchlist with one ticker shows a price with a currency. It asserts the shape, never a value.
  - No committed fixture holds a real Yahoo Finance price. Mock prices are clearly synthetic, with a note that says so (engine AGENTS.md §3 rule, applied here too).

#### D669. Check on a PC and where the decisions live
- **Recommendation:** After CI is green, one short check on a PC with the Windows build: open a watchlist with a US ticker and a `.TO` ticker, one entry without an As of date and one with a past date that fell on a weekend; see the prices with USD and CAD and the "Close of" line; open a price's details; press "Update prices"; stop the engine and press it again to see the failure. The pull request waits for this check. No Mac check is needed: the screen code is the same on both systems, and later Mac checks are collected in the pending-checks issue.
- **Order:** this unit builds on the pinned `0.2.0a17` and does not wait for the engine review list (WP15 to WP24). WP15 and WP17 change values this screen shows; the Desktop app takes them in the unit that pins the engine release that carries them, and that unit checks D655 and D657 again.
- The decisions are recorded as GUI.5n in an appendix of the GUI.5 slice plan, with a row in its sequence table. The pull request closes #122.

## Appendix S: 2026-12-23 decisions for GUI.5o

The project owner approved moving the Desktop app to Engine `1.0.0rc1` on 2026-12-23. Facts were checked that day against the Engine tag `v1.0.0rc1` (commit `39dd7f18b4dc6c49d34adbed63d0492d4c7c8aa2`).

#### D670. The pin moves to `1.0.0rc1`
The pin moves from `0.2.0a17` to `1.0.0rc1`. The vendored API description is replaced by the one at Engine commit `39dd7f18b4dc6c49d34adbed63d0492d4c7c8aa2`. The Desktop app's version comparison already reads release candidates (`1.0.0rc1` is newer than every `0.2.0` pre-release). The Desktop app has no copy of the help bundle: the Help screen reads the bundle from the installed Engine, so the new term names ("Value Source", "Fresh Quote" and the others) need no file here. The two Engine concept guides are linked since GUI.5m.

#### D671. What the Engine changed that the Desktop app reads
The API description changes in one operation and five schemas, with no operation added or removed. The price lookup (`GET /v1/prices`) now gives `price_date` as null for a current price, because the data source does not say when the market observed it, and the prices document is at `schema_version` 2. The price cell and the price details already show a date only for an as-of price, so no screen changes (D657 and D655 are checked again: the currency code is shown as the Engine writes it, which now keeps the case of `GBp`). The new `provider_requests` count and the higher `schema_version` of the engine status and diagnostic report are not read by any screen. The price test data now gives a current price a null `price_date`, as the Engine does.

#### D672. Where the decision lives
The decisions are recorded here. The pull request has no issue to close.

## Appendix T: 2026-12-27 decision for the Windows acceptance check

The project owner approved this decision on 2026-12-27, during the acceptance round of `1.0.0-rc.2`.

#### D698. Windows checks use a prepared test user
The manual Windows check runs in a new local Windows user on a real PC, as decision RA6 of 2026-12-26 says. `tools/acceptance/prepare-windows-check.ps1` makes that user and puts every file that the tester needs on its desktop: the installer, the test guide, the document for the results and a folder for pictures. The same script collects the results and removes the user.

The documents are split. `ACCEPTANCE_WINDOWS_GUIDE.md` is for the tester. It holds only what the tester does in the new user, and it does not mention GitHub. `ACCEPTANCE_WINDOWS_SETUP.md` is for the person who prepares and closes the check. The tester writes the results in a text document on the desktop, not in an issue.

A VirtualBox virtual machine with a saved snapshot was approved earlier the same day. The project owner then used the script and found that it may make the virtual machine unnecessary. The virtual machine is not built. It is considered again only if first-use screens or leftover files still cost time in a later round. This replaces the Windows part of D689.
