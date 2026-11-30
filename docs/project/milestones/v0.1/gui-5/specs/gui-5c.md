# Spec GUI.5c: packaging, signing and the engine download

- **Owning plan:** [GUI.5c in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5c-platform-packaging-and-signing).
- **Branch:** `feat/gui-5c-platform-packaging`, from `origin/main` at `36be564`.
- **Decisions approved:** D424 and D425 on 2026-11-30, and D436 answered the same day (no Apple Developer account, budget USD 0). The other rows of D421 to D443 in [Appendix D](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-d-2026-11-30-decisions-for-gui5c) were built on their recommended options and await his approval; D435 (Windows signing) is his to arrange.
- **Lane:** normal.

## Goal

A build made for a release installs the pinned engine by downloading it from engine release v0.2.0a1 and checking its checksums, can be built as an installer for Windows, macOS and Linux by a manual workflow, asks before quitting on macOS while a refresh runs, and comes with a guide a person who is not on the project can follow on a Mac.

## Decisions

D421 (#24), D422 (#65), D424 (pin format), D425 (HTTP client), D426 (the flow), D427 (local engines), D428 (virtualised app data), D429 to D433 (formats, architectures, workflow, version), D434 to D438 (signing), D439 to D441 (tests). D423, D435 and D443 record what is not done. The spec makes no decision of its own.

## Out of scope

- Publishing a release, the signed updater, update metadata (5e, 5d); the first-run screen and samples (5b).
- Actually signing: no certificate or secret exists, and macOS builds stay unsigned for now (D436). The workflow's signing inputs and the document that names them are in scope; a Windows signing command is not (D435).
- Re-vendoring to the engine release's commit (D443).
- A catalog for native menu text; a Linux `.deb` or Flatpak; a universal macOS binary.

## Allowed files

- `src-tauri/engine-pin.json` (the new format and values)
- `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` (`ureq` and what it brings, nothing else)
- `src-tauri/tauri.conf.json` (NSIS per-user install, macOS minimum version)
- `src-tauri/src/pin.rs`, `install.rs`, `setup.rs`, `lib.rs`; new `src-tauri/src/download.rs` and `menu.rs`
- `tools/engine/engine.ts`, `tools/engine/source.ts`; `tests/browser/engine/global-setup.ts`; new `tests/tools/engine-package.test.ts`
- Removed: `tools/engine-pin/`, `tests/tools/engine-pin.test.ts`, the `engine:pin` script in `package.json`, the `engine-dev` line in `.gitignore`
- `.github/workflows/package.yaml` (new)
- `AGENTS.md` (the Rust and Tauri bullet about release builds, only)
- `tests/browser/engine/README.md` (what the suite needs)
- `docs/project/MAC_TEST_GUIDE.md`, `docs/project/RELEASE_SIGNING.md` (new), `docs/project/SMOKE_TESTING.md` (a macOS check, P7, only)
- `docs/project/milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md` (sequence row, GUI.5c detail, Appendix D), `docs/project/milestones/v0.1/gui-5/specs/gui-5c.md` (this file)

## Steps

1. Pin and download (D424 to D427). `pin.rs` reads `base_url` and refuses a non-HTTPS address or a file name that is not plain. `install.rs` takes a `Fetcher`, downloads into the install's own folder, checks each file's SHA-256 before `uv` runs, and maps a failed connection to the offline failure and a refused download to the other. `download.rs` is the real `ureq` fetcher (HTTPS only, five redirects, timeouts, an 8 MB cap). `engine-pin.json` carries the v0.2.0a1 values of `/mnt/project-files/engine-release/v0.2.0a1-checksums.md`, recorded in the plan's engine release record. Remove the local pin tooling. Check: `cargo test --lib`, clippy, `pnpm gate:slice`.
2. Virtualised app data (D428). uv gets `UV_PYTHON_BIN_DIR` inside the engine folder and `UV_PYTHON_INSTALL_BIN=0`. Check: the environment unit test; the real pinned install with the bundled uv (D441).
3. Package-engine rule for the real-engine suite (D422): `readAbout` and `locateEngine` take `acceptPackage`; `global-setup.ts` uses it and compares `engine_version` with the pin. Check: `tests/tools/engine-package.test.ts` and `pnpm test:engine` with `IAD_IAN_PATH` naming a package-installed engine.
4. macOS quit (D421): `menu.rs` builds the menu and `lib.rs` installs it on macOS. Check: clippy compiles it on every platform; the macOS jobs of CI on `main` and the Package workflow compile it for macOS.
5. Package workflow (D431), `tauri.conf.json` (D429, D430), AGENTS.md (D432). Check: `pnpm gate:slice`; start the Package workflow on the branch and report each job's result.
6. Documents: Appendix D, the plan's sequence row and GUI.5c detail, `RELEASE_SIGNING.md`, `MAC_TEST_GUIDE.md`, the SMOKE_TESTING macOS checks, the real-engine README. Check: `pnpm docs:check` and `pnpm format:check`.
7. Run `pnpm gate:slice`, push the branch, start CI, and report.

## Norms and safeguards

The [escalation table](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit) applies. In particular: never weaken or skip a hash or checksum check; no data source name in a desktop string; no attribution in commits or pull-request text; no new dependency beyond `ureq` (D425).

## Acceptance checks

- `pnpm gate:slice` and the CI checks on the pull request pass; the Rust steps run because `src-tauri/` changed.
- `cargo test --lib -- --ignored` (needs the internet) downloads the pinned dependency list and matches its checksum.
- The real pinned install with the bundled uv 0.13.10 gives `ian about --json` with `engine_version` 0.2.0a1, and `pnpm test:engine` against it runs with no failures.
- The Package workflow produces a bundle on each of its four targets.
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files.

## Report

The commit, the diff stat, the last slice-check result, each acceptance result, every escalation with its table row, and what was not verified: signing, the Windows virtualised-app-data check (D428), and the whole Mac run (D439).

## Handoff

Next unit: GUI.5d (updates and data safety), then GUI.5b and GUI.5e. GUI.5e needs: signed builds (the project owner's enrollment, [RELEASE_SIGNING.md](../../../../RELEASE_SIGNING.md)), the re-vendor to the release's commit (D443), the results of the Mac run, and the Windows virtualised-app-data check. Issues filed: none.

## PR text

Title: `feat(packaging): download the pinned engine and build installers (GUI.5c)`

Description: see the pull request.
