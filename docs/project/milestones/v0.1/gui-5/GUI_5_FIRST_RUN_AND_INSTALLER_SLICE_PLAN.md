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
| GUI.5c | [Platform packaging and signing](#gui5c-platform-packaging-and-signing) | In progress | |
| GUI.5d | [Updates and data safety](#gui5d-updates-and-data-safety) | Planned | |
| GUI.5b | [First-run and sample onboarding](#gui5b-first-run-and-sample-onboarding) | Planned | |
| GUI.5e | [Release automation and acceptance](#gui5e-release-automation-and-acceptance) | Planned | |

The units run in the table's order, and keep their letters so that existing links still work (D392). GUI.5a is built and tested against an IAN commit or a locally built engine package. GUI.5c depends on GUI.5a. GUI.5d depends on GUI.5c and on [IAN API.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api25--database-care-through-the-api). GUI.5b depends on IAN API.20 and API.21, which IAN's order places after its Canadian-listings work. GUI.5e depends on all of them and on the first engine pre-release that [IAN API.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api26--engine-release-production) produces (D385). GUI.6 starts after GUI.5 is complete and its installed-product acceptance criteria are satisfied.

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
- **Detail:** The existing decisions are recorded in the [v0.1 implementation plan, GUI.5 section](../IMPLEMENTATION_PLAN.md#gui5-first-run-and-installer). No lower-level slice plan exists yet.

### GUI.5c: Platform packaging and signing

- **Problem:** The installable product needs a practical distribution format and verified trust path on each supported desktop platform.
- **Decision:** Start with a signed Windows NSIS `.exe`, a signed and notarized macOS `.dmg`, and an AppImage candidate for Linux; consider `.deb` and Flatpak as later alternatives.
- **Scope:** Validate packaging and architecture compatibility for Windows, macOS and Linux; establish signing and notarization requirements; and make recurring costs, certificates, credentials and operational responsibilities explicit. Do not claim signing or notarization until the release process has been established and verified. Builds made for a release pin an engine pre-release (D385). IAD #24 (macOS quit) is part of this unit, checked during its Mac time (D406).
- **Branch:** `feat/gui-5c-platform-packaging`.
- **Detail:** The decisions are D421 to D443 in [Appendix D](#appendix-d-2026-11-30-decisions-for-gui5c); the [spec](specs/gui-5c.md) is the handoff. [Packaging and signing](../../../RELEASE_SIGNING.md) says what the project owner provides, and the [Mac test guide](../../../MAC_TEST_GUIDE.pdf) is for a tester with a Mac.

### GUI.5d: Updates and data safety

- **Problem:** Updating, repairing or removing the desktop product must not leave an unusable application or silently discard user work.
- **Decision:** Treat desktop and IAN versions as a compatible product pair; prefer Tauri's signed updater with explicit user confirmation; preserve user data during updates, recovery, uninstall and reinstall. The user's data is kept safe only through [IAN API.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api25--database-care-through-the-api)'s database operations, never by the application handling the database itself (D389). Uninstalling keeps the user's data, and the first preview has no action that removes it all (D390). The update confirmation says when results saved before the update can no longer be opened in detail (D391).
- **Scope:** Define compatible version metadata, protect updater signing keys and release credentials, handle interrupted or failed updates (backing up through the engine first and offering to restore that backup), recover from incomplete or incompatible installations, and distinguish application/runtime files from user-owned data. A complete data removal action is tracked in [issue 59](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/59) and is not in the first preview.
- **Branch:** `feat/gui-5d-updates-data-safety`.
- **Detail:** No lower-level slice plan exists yet.

### GUI.5e: Release automation and acceptance

- **Problem:** A successful developer build does not demonstrate that a nontechnical user can install and use the released product.
- **Decision:** Make release production repeatable through GitHub Actions where practical, and require clean-machine acceptance testing of actual installed artifacts. The pinned engine comes from a release that [IAN API.26](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#api26--engine-release-production) produces (D385).
- **Scope:** Plan platform builds and installers, signing/notarization, checksums, signed updater artifacts and metadata, exact desktop/IAN version records, release assets and notes, and protected release secrets. Test fresh installation and first launch, engine setup and startup, SEC identity and sample onboarding, a representative analysis, network/provider failures, repair, updates and recovery, uninstall/reinstall, and user-data preservation on clean machines or equivalent VMs. Identify checks requiring actual platform hardware or operating systems.
- **Branch:** `feat/gui-5e-release-acceptance`.
- **Detail:** No lower-level slice plan exists yet.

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
