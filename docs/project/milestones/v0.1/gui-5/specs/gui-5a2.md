# Spec GUI.5a2: the managed engine

- **Owning plan:** [GUI.5a in the GUI.5 slice plan](../GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#gui5a-managed-engine-installation-and-lifecycle); decisions D396 to D407 in that plan's Appendix C (recorded by GUI.5a1). D344 to D352 and D385 to D395 in Appendices A and B, and the engine's [A.25](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/api/API_CONTRACT_AND_SLICE_PLAN.md#a25-engine-releases-for-the-desktop-2026-11-28), apply and are not restated.
- **Branch:** `feat/gui-5a2-managed-engine`, from `origin/main` at `9d09167` (or the newer `origin/main` when the branch is made; the implementer reports which).
- **Decisions approved:** 2026-11-28 (D396 to D407, by the project owner). The two new build inputs, the `sha2` crate and the pinned `uv` archives, were approved for this unit on 2026-11-29 (see Dependencies).
- **Lane:** normal.
- **Size:** over 15 KB (D410) because the unit spans two build inputs, a Rust install flow and one screen, and its decisions are only referenced, not restated.

## Goal

A release build of the application installs its own pinned analysis engine into a folder it owns, shows a setup screen while it does, starts that engine, and offers Try again and Repair when something fails, without touching the user's data. A developer's `IAD_IAN_PATH` and PATH workflow is unchanged in development builds. IAD #24 is not in this unit (D406).

## Decisions

D398 to D405 and D407 are this unit's; D396, D397, D415 and D406 only place it. Two points where the spec makes the decisions concrete, both within the approved text:

- **How D403's staging works (no folder rename).** A Python environment cannot be moved after it is made (its launcher holds absolute paths), so "staging then replace" is done by pointer, not by renaming. Each install goes into its own new folder `<engine>/installs/<id>/` (`<id>` is the pin's version plus a counter), and it never moves. The marker file `<engine>/current.json` names the live install, its pin version and the pin's checksums; it is written last, by writing a temporary file and renaming it over the marker. Python downloads and the uv cache are shared in `<engine>/python/` and `<engine>/cache/` (still inside the D401 folder). After a successful install and `ian about --json`, folders of earlier installs are deleted. A failed or interrupted install deletes its own folder and leaves the marker untouched.
- **The pin's source in 5a2.** The pin names where the wheel and the dependency list are found: in 5a2 a folder next to the checked-in pin (`source_dir`), filled by the dev script. Downloading them from a release needs an HTTP client and belongs to GUI.5c with the first real pre-release (D399); the install code reads the two files from `source_dir` in the same way then. The internet is still needed in 5a2, for Python and for the dependencies, which `uv` downloads (D387).

## Dependencies (approved for this unit)

- `sha2` `=0.11.2` in `src-tauri/Cargo.toml` (D400), and the resulting `Cargo.lock` change and nothing else in it. If it does not build on the pinned Rust toolchain, escalate with the compiler message.
- `uv` `0.13.10`, shipped as a Tauri `externalBin` (D398), never committed. Archive checksums (SHA-256), which the implementer re-verifies when first downloading, are recorded in `src-tauri/uv-pin.json`:
  - `x86_64-pc-windows-msvc.zip` 297b3881fe1adfb922becc2c1613202abb41dc83ea5ff43d472aa087ca1f8683
  - `aarch64-pc-windows-msvc.zip` f223bcd3fa010174ffeeb885cc1d5334bb81388640c65baa5b8b42b47017337e
  - `x86_64-apple-darwin.tar.gz` 153e03197588204c04fc4c81cc4bafbfa4280222a385e4ee36a87aeec0ae63b4
  - `aarch64-apple-darwin.tar.gz` e419bf07533bdbf48795fc793601c834dd79db57a8c49ce8e25cfe3a8639958d
  - `x86_64-unknown-linux-gnu.tar.gz` bf65ac1a0af10f92c522d91ac096c7c0a39657647b155577e7836c2cbbb4526c
  - `aarch64-unknown-linux-gnu.tar.gz` 14590f644805a6234ffe071154340669e38137f38e60aa9629690119704107d2
  
  A mismatch is an escalation, never an edit of the checksum.
- No npm package and no other crate. The HTTP download of `uv` is done by the Node tool with `fetch`, and checksums in Node use `node:crypto`.

## Out of scope

- Packaging, signing, the updater, downloading the engine from a release (5c, 5d); the first-run SEC identity and samples (5b); backup and restore (5d, API.25); diagnostics; data removal (#59); issue #24 (moved to GUI.5c, which already names it).
- Any change to the engine, to `IAN_*` variables, or to a database. The application sets none of `IAN_DATA_DIR`, `IAN_CONFIG_DIR`, `IAN_DATABASE_URL` and passes its own environment through unchanged (D401).
- A Tauri capability or permission change: the new commands are the application's own, in `invoke_handler`.
- Other open issues were checked and none belongs here (IAD #25, #34, #37, #45, #47, #48 are flaky tests or other units; #36 is 5b; #59 is 5d).

## Allowed files

- `docs/project/milestones/v0.1/gui-5/specs/gui-5a2.md` (this spec; only the spec author's corrections and step 9's change-log line)
- `docs/project/milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md` (the GUI.5a2 row and its section's spec link and status)
- `docs/project/milestones/v0.1/IMPLEMENTATION_PLAN.md`, `docs/project/SMOKE_TESTING.md`, `tests/browser/engine/README.md`, `README.md` (only where they say how the engine is found or that PATH is searched)
- `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock` (`sha2` only), `src-tauri/tauri.conf.json` (`externalBin` only)
- `src-tauri/src/engine.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/pin.rs` (new), `src-tauri/src/install.rs` (new), `src-tauri/src/setup.rs` (new)
- `src-tauri/engine-pin.json` (new), `src-tauri/uv-pin.json` (new), `.gitignore` (add `src-tauri/binaries/` and `src-tauri/engine-dev/`)
- `tools/uv/fetch.ts` (new), `tools/engine-pin/build.ts` (new), `tools/gate.ts` (run the `uv` fetch before the Cargo steps only), `package.json` (scripts `uv:fetch` and `engine:pin` only)
- `tests/tools/uv-fetch.test.ts`, `tests/tools/engine-pin.test.ts` (new)
- `src/platform/types.ts`, `src/platform/tauri.ts`, `src/platform/browser.ts`, `src/api/engine.ts`, `src/api/engineState.ts`, `src/App.vue`
- `src/components/EngineSetup.vue` (new), `src/locales/en.json`, `tests/fixtures/locales/ar-XB.json`
- `tests/unit/engine-setup.test.ts` (new), `tests/unit/engine-state.test.ts`, `tests/unit/platform-browser.test.ts`
- `tests/unit/close-request.test.ts`, `tests/unit/compare-detail.test.ts`, `tests/unit/help-markdown.test.ts`, `tests/unit/run-explanation.test.ts`, `tests/unit/screens.test.ts`, `tests/unit/use-screen-data.test.ts` (only the three Platform members in each fake host)
- `tests/browser/engine-setup.spec.ts` (new), `tests/browser/engine-mock.ts`, `tests/browser/fixtures.ts`

An unlisted file is an escalation to the spec author, who may add it (D408).

## Steps

1. **Spec and branch.** Commit this spec to the branch. `pnpm docs:check`, `pnpm format:check`.
2. **Plan.** In the slice plan, the GUI.5a2 row becomes `Next` (GUI.5a1 is merged; keep the one-Next rule) and its section links this spec instead of "No spec yet." Add this spec's two concrete decisions (staging by pointer, `source_dir`) as a dated note under Appendix C, never rewording D396 to D415. Check: `pnpm docs:check`, `pnpm format:check`.
3. **The `uv` input (D398).** `src-tauri/uv-pin.json` holds the version, the release's base URL and the six checksums above, keyed by Rust target triple. `tools/uv/fetch.ts` (`pnpm uv:fetch [--target <triple>]`, default the host's) downloads the archive named for the triple from `https://github.com/astral-sh/uv/releases/download/<version>/`, refuses a checksum mismatch (deleting the download), extracts `uv` (and `uv.exe` on Windows; `tar` extracts both formats on all three platforms) and writes it as `src-tauri/binaries/uv-<triple>[.exe]`, which is what Tauri's `externalBin` `binaries/uv` expects. It does nothing when that file exists and its recorded archive checksum matches. `tauri.conf.json` gains `"externalBin": ["binaries/uv"]`. `tools/gate.ts` runs the fetch before its first Cargo step (so CI and the local gate need no manual step). Tests in `tests/tools/uv-fetch.test.ts` cover the triple-to-archive mapping, the mismatch refusal and the skip, with a fake download. Check: `pnpm gate:slice`, and `pnpm uv:fetch` once for real.
4. **The pin and its dev script (D399).** `src-tauri/engine-pin.json` has: `engine_version`, `python` (`"3.12"`), `source_dir` (`engine-dev`, relative to `src-tauri/`), `wheel` (`file`, `sha256`), `requirements` (`file`, `sha256`). `tools/engine-pin/build.ts` (`pnpm engine:pin [--engine <checkout>]`, default the checkout the other tools find) builds the wheel from the engine checkout (which must be at the commit `vendor/ian/SOURCE.md` names, else it stops) with `uv build --wheel`, exports the hashed dependency list with `uv export --frozen --no-dev --no-emit-project --format requirements-txt` (it keeps hashes), writes both into `src-tauri/engine-dev/`, and rewrites `engine-pin.json`'s `engine_version` and checksums. The pin committed in the pull request carries the implementer's own build's values, which only that machine's build matches until GUI.5c replaces the source; say so in the pin's `"note"` field. Tests cover the rewrite and the refusal on a different commit, with fakes for the commands. Check: `pnpm gate:slice`, and `pnpm engine:pin` once for real.
5. **Rust: pin, checksum, discovery (D399, D400, D402).** `pin.rs` parses `engine-pin.json` with the module's existing JSON reader (move the reader to a shared place if needed) and checks a file's SHA-256 with `sha2`. `engine.rs`: `choose_executable` takes whether the build is a release build (`!cfg!(debug_assertions)`, passed in so tests can set it) and the managed engine's `ian` path when the marker names a live install. Order: `IAD_IAN_PATH` when non-empty; in a release build, the managed engine (a missing one means "install first"); in a development build, PATH as today, and the managed engine is never used. A release build never searches PATH. Unit tests (D407): pin parsing (good, missing field, bad checksum shape), checksum match and mismatch, and the full discovery table above, both build kinds.
6. **Rust: install, marker and repair (D400 to D403, D405).** `install.rs` implements the install of the Decisions section, run by the bundled `uv` (found next to the application executable; the path is a parameter for tests) with `UV_TOOL_DIR`, `UV_TOOL_BIN_DIR`, `UV_PYTHON_INSTALL_DIR` and `UV_CACHE_DIR` inside `<app local data dir>/engine/`, `UV_PYTHON_PREFERENCE=only-managed`, and the rest of the environment passed through. Order: verify both files' checksums, then probe the dependency-hash route: first `uv tool install` with the wheel and the hashed list if it can enforce hashes, else the D400 fallback (`uv venv` and `uv pip install --require-hashes -r <list>` then `--no-deps` for the wheel, in the same install folder). Both routes live behind one function and the report says which one was used; hashes are never dropped. Then run `ian about --json` from the new install and check its version against the pin; write the marker last; remove old installs. Failures are classified, with no `uv` text shown to the user: **offline** (a TCP connection to `pypi.org:443` fails, probed before the install and again after any `uv` failure), **check failed** (a checksum of the wheel or list does not match, or `uv` reports a hash mismatch), **would not start** (anything else, including `ian about --json` failing or reporting another version). `setup.rs` holds the state the webview reads: `idle`, `installing` with a step (`connection`, `python`, `engine`, `verify`), `failed` with the case and whether Repair applies (always for check failed and would-not-start with an existing marker or install folder). Commands, registered in `lib.rs`: `engine_setup` (returns the state as JSON), `engine_retry` (starts the launch again) and `engine_repair` (deletes `<engine>/installs/`, the marker, and nothing else, then installs from the pin; it never touches the user's data folders). In a release build, `launch` installs first when the marker is missing or its version or checksums differ from the pin, then starts the engine as today; an engine that fails to start sets `failed: would not start`. Shutdown is unchanged (D405). Unit tests (D407): marker write order and the rename, an interrupted install leaving the old marker, old-install cleanup, and failure classification from a fake `uv` (a small test-only script or the `stub-engine` binary pattern; no network).
7. **The webview side (D404).** `Platform` gains `engineSetup()`, `retryEngine()` and `repairEngine()` (types, tauri and browser; the browser platform reports `idle`). `createEngine` polls `engineSetup()` every 500 ms while the connection is pending and holds the state; `App.vue` shows `EngineSetup.vue` in place of the screens while the state is `installing` or `failed`, and the normal start screen once the engine is ready. The component says first that the first start needs the internet, shows the step list with the current one marked (text, not colour alone), and for a failure shows the investor-words message for its case with Try again and, where Repair applies, "Repair the analysis engine"; focus moves to the heading when it appears and to the message on a failure, and each state is announced through the existing announcer. Messages never name `uv`, `ian`, a variable or a command (AGENTS.md); the engine's and `uv`'s own text is never shown. Strings go in `en.json` and the pseudo-locale. When the managed engine is running and `/v1/info`'s `engine_version` differs from the pin version the setup state carries, the screen shows the would-not-start failure with Repair (D388). Check: `pnpm gate:slice`.
8. **Tests (D407).** Unit (`engine-setup.test.ts`, plus the two named tests): setup-state parsing, the poll stopping at ready, each of the three failures mapping to its message key, Repair shown only where D403 allows, the version-mismatch rule. Browser (mocked, `engine-setup.spec.ts`): installing shows the internet notice and the current step; each failure shows its message, Try again, and Repair where allowed; after Try again the normal start screen appears; the screen passes the repository's accessibility checks. Expected text is read from the catalog. Check: `pnpm gate:slice`.
9. **Real install check, then finish.** Locally, with the network, `pnpm uv:fetch`, `pnpm engine:pin`, then run a release build of the application against a fresh app data folder and confirm the setup screen, the install, the start and the engine's own data staying in its default folders; quit and start again (no reinstall); delete the marker (Repair path); then `pnpm test:engine` with `IAD_IAN_PATH` pointing at the managed engine's `ian`. This is a local check, not CI (D407). Run `pnpm gate:slice`, push the branch, report. After the spec author's clean review, the implementer opens the pull request with the PR text.

## Norms and safeguards

- Escalate by [`AGENTS.md`](../../../../../../AGENTS.md#escalation-in-a-spec-driven-unit). No dependency other than the two named above, no capability change, no attribution on GitHub, nothing under `vendor/`, no re-vendor.
- The application never reads or writes the database or the engine's data folders and never sets an `IAN_*` variable (D401). Repair deletes only `<engine>/installs/` and the marker.
- A checksum or hash check is never weakened to get a green run. If neither hash route works, escalate (D400).
- User-facing strings only in the catalog; no financial content; `tauri.conf.json` and Cargo changes are limited to what Allowed files says.
- Do not run a real install in tests or CI.

## Acceptance checks

- `pnpm gate:slice` passes after steps 3 to 8; `cargo test --locked --manifest-path src-tauri/Cargo.toml` runs the new Rust tests.
- Step 9's real install: setup screen shown, engine installed under the app data folder, second start does not reinstall, Repair after deleting the marker reinstalls, and `pnpm test:engine` finishes against the managed engine (summary and every skip with its reason in the report).
- `git --no-pager diff --stat origin/main...HEAD` lists only allowed files; `Cargo.lock` differs by `sha2` and its own dependencies only.
- `git status` shows no `src-tauri/binaries/` or `src-tauri/engine-dev/` content staged.

## Report

Commit hash and the `main` commit the branch started from, diff stat, last slice-check result, each acceptance check's result, which hash route was used and why, the `uv` checksum verification result, the `pnpm test:engine` summary, and every escalation with its table row. It ends with "Try it": start a release build with an empty app data folder, watch the setup screen, then the start screen; turn the network off and start with the marker deleted to see the no-connection message; press Repair.

## Handoff

Next unit: GUI.5c (packaging, signing, notarization), per the plan's sequence; GUI.5b waits for engine API.20 and API.21. Issues filed: #65 (run test:engine against a package-installed engine). GUI.5c must know: (1) it brings #24 (macOS quit) and needs a real Mac; (2) the pin's source is a local folder found by the path compiled into the build, and its wheel checksum matches only the machine that built it, so 5c replaces it with a download from the first engine pre-release and needs an HTTP client, which is a new dependency for the project owner to approve; (3) the install failed inside a virtualised app-data folder (the Claude desktop app's MSIX package) because uv could not create its Python link there, so a packaged build must be tested for that; (4) the install uses the hash-enforced uv venv and uv pip install --require-hashes route, because uv tool install cannot enforce dependency hashes; (5) the bundled uv is 0.13.10, fetched by pnpm uv:fetch and checksum-verified for six targets, and CI fetches it before the Cargo steps.

## PR text

Title: `feat(gui-5a2): install and run a managed analysis engine (GUI.5a2)`

Description:

```markdown
## What

A release build now installs its own pinned analysis engine into a folder the application owns, and runs it:

- A setup screen says the first start needs the internet, shows the steps, and then goes to the start screen.
- If the connection is missing, a download fails its check, or the engine will not start, the screen explains it and offers Try again, and Repair where it applies. Repair reinstalls the engine and never touches saved data.
- An install that is interrupted leaves the previous engine, or none. The user's data stays in the engine's own default folders; the application sets no data location.
- `IAD_IAN_PATH` still comes first. Development builds keep searching PATH; release builds never do.
- `uv` (pinned, checksum-verified, never committed) is bundled as a Tauri sidecar, and `sha2` checks the wheel and dependency list. Until the engine's first pre-release, the pin points at a wheel built locally by `pnpm engine:pin`.

This is GUI.5a2 of the GUI.5 slice plan (spec in `docs/project/milestones/v0.1/gui-5/specs/gui-5a2.md`). IAD #24 moved to GUI.5c (D406).

## Checks

- `pnpm gate:slice` passes.
- Real managed install and `pnpm test:engine` against it: see the implementer's report.
```

## Change log

- 2026-11-29: the six unit tests whose fake host is typed `Platform` are added to the allowed files, only to add the three required Platform members (D408, spec author). The D400 fallback route (`uv venv` with `uv pip install --require-hashes`) is accepted as the install route.
- 2026-11-29: step 9's `pnpm test:engine` run against the managed engine is replaced by a run against the checkout engine at the vendored commit (32 passed, 0 skipped), plus the real managed install check (project owner and spec author). The tool requires a source checkout; a desktop issue records running it against a managed engine.
