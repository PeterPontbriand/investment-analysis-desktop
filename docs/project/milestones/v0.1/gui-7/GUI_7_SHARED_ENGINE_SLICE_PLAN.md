# GUI.7 — Shared engine slice plan

## At a glance

- **What this plan covers:** the move of the desktop onto the engine service that the engine shares with other applications: the shared engine folder, the client token, the minimum engine version, closing the application, schedules, an Engine section in Settings, the use of the engine that the suite installer installs, the data terms of engine `0.2.0a14`, and the adoption of engine `0.2.0a15`.
- **What this plan excludes:** changes to the engine's API, which the engine's [SVC plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/service/SVC_CONTRACT_AND_SLICE_PLAN.md) owns; installing and updating the engine, which the [suite installer](https://github.com/PeterPontbriand/investment-analysis-suite/blob/main/docs/plans/SUI_SUITE_INSTALLER_PLAN.md) owns; and the Overview screen, which GUI.5j owns.
- **Rules:** [AGENTS.md](../../../../../AGENTS.md) and the [v0.1 implementation plan](../IMPLEMENTATION_PLAN.md) govern this work. The approved decisions D525 to D544 are in [Appendix A](#appendix-a--approved-decisions-2026-12-12), D545 to D546 in Appendices D and E, D547 to D561 in [Appendix F](#appendix-f--gui7e-decisions-approved-2026-12-18), D576 to D577 in [Appendix H](#appendix-h--gui7g-decisions-2026-12-19), D578 to D588, D604 and D605 in [Appendix I](#appendix-i--gui7c-decisions-approved-2026-12-20), and D624 to D633 in [Appendix J](#appendix-j--gui7f-decisions-approved-2026-12-21).

## Sequence and status

| Unit | Scope | Status | Completed |
| :--- | :--- | :--- | :--- |
| GUI.7a | [Connect to the engine service](#gui7a-connect-to-the-engine-service) | Complete | 2026-12-13 |
| GUI.7b | [Schedules](#gui7b-schedules) | Complete | 2026-12-14 |
| GUI.7e | [Use an installed engine](#gui7e-use-an-installed-engine) | Complete | 2026-12-19 |
| GUI.7c | [The Engine section in Settings](#gui7c-the-engine-section-in-settings) | Complete | 2026-12-20 |
| GUI.7g | [Adopt engine `0.2.0a15`](#gui7g-adopt-engine-020a15) | Complete | 2026-12-20 |
| GUI.7f | [Show the data terms](#gui7f-show-the-data-terms) | Complete | 2026-12-21 |

The units run in the table's order. GUI.7a and GUI.7b build on engine `0.2.0a13` (D544); GUI.7e builds on `0.2.0a14` (D561). GUI.7g pins `0.2.0a15` (D576), so GUI.7f and later units build on it. GUI.7c builds on `0.2.0a15` (D578). GUI.7d was dropped and keeps its section below.

## Units of work

### GUI.7a: Connect to the engine service

- **Problem:** the desktop starts its own engine as a child process and keeps it in its own folder. Other applications cannot share that engine, and a refresh stops when the application closes.
- **Decision:** a release build connects to the engine service and starts it when none runs (D526, D531). The engine runtime moves to the shared folder `investment-analysis-engine-runtime` (D527, D528). The desktop accepts the pinned version or newer, with the features it uses (D529), and updates an older running engine after its refresh ends (D530). It registers as a client once and keeps the token in a file (D532). Requests name the application (D533). Closing asks nothing in service mode (D534). The application does not change the start at login (D535, amended by D546). The Windows uninstaller leaves the service alone (D542, amended by D546).
- **Scope:** the Rust shell's setup, the webview's connection and setup screen, the close request, and their tests (D543). Build choices are in [Appendix B](#appendix-b--build-choices-of-gui7a-2026-12-12).
- **Branch:** `claude/project-thread-6510xc`.
- **Detail:** this plan.

### GUI.7b: Schedules

- **Problem:** the engine runs scheduled refreshes, but the desktop has no way to set one.
- **Decision:** the watchlist screen gets the schedule controls (D540), in a dialog opened from the title row, with the schedule as a summary line (D545). A sample workspace hides them (D541).
- **Scope:** the schedule dialog and summary line, the next scheduled refresh in the watchlists list, and their tests (D543). Build choices are in [Appendix C](#appendix-c--build-choices-of-gui7b-2026-12-13), and D545 is in [Appendix D](#appendix-d--d545-approved-2026-12-14).
- **Branch:** `claude/project-thread-educff`.
- **Detail:** this plan.

### GUI.7c: The Engine section in Settings

- **Problem:** the person cannot see the engine's state, start at login, a diagnostic report or the connected applications.
- **Decision:** a Settings panel "Engine" with the status, the start at login switch, the diagnostic report, Restart and Stop, and the connected applications (D536 to D539). Restart and Stop first ask for a stop that waits for no refresh (`when_idle`), and GUI.7c adds `idle_stop` to the required features (D556).
- **Scope:** the panel, the stopped screen, the shell's care commands, a Desktop group with a Theme choice that separates the Desktop's own settings from the Engine's (D605), and their tests. It builds on engine `0.2.0a15`, which closed [IAN issue 423](https://github.com/PeterPontbriand/investment-analysis-engine/issues/423) and carries the idle-only stop.
- **Branch:** `feat/gui-7c-engine-settings`.
- **Detail:** [Appendix I](#appendix-i--gui7c-decisions-approved-2026-12-20).

### GUI.7d: The MCP adapter's token (dropped)

- **Problem:** the engine's MCP adapter needs a token, and the desktop may be where the person gets it.
- **Decision:** dropped. The engine's MCP decision MA22 (2026-12-13) says that the desktop has no part in the MCP adapter. The adapter registers as an ordinary client through `ian client`.
- **Scope:** none.
- **Branch:** none.
- **Detail:** the engine's [MCP plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/mcp/MCP_CONTRACT_AND_SLICE_PLAN.md).

### GUI.7e: Use an installed engine

- **Problem:** the suite installer now installs, updates and removes the engine (suite units SUI.1 and SUI.2), but the desktop still downloads, installs and updates its own copy.
- **Decision:** the desktop finds the engine in the runtime folder and never downloads or installs anything (EI11, EI13, D547 to D555). When the engine is missing, too old or does not start, the setup screen offers **Open installer** and **Check again** (D550, D551).
- **Scope:** the Rust shell's setup, the setup screen, the removal of the bundled `uv` and of the install code, the Windows setup program's texts (issue 111), and their tests (D559, D560).
- **Branch:** `feat/gui-7e-installed-engine`.
- **Detail:** [Appendix F](#appendix-f--gui7e-decisions-approved-2026-12-18); build choices in [Appendix G](#appendix-g--build-choices-of-gui7e-2026-12-18).

### GUI.7f: Show the data terms

- **Problem:** engine `0.2.0a14` marks the license class of the provider data in each document, and the desktop does not show it.
- **Decision:** one line "Data terms:" on each screen that shows provider data, with each class linked to its help term (D557, D558).
- **Scope:** run details, the ticker's details, the refresh comparison and the run overview, and their tests. It also checks that a Bank of Canada rate and SEC data name their source.
- **Branch:** `feat/gui-7f-data-terms`.
- **Detail:** [Appendix F](#appendix-f--gui7e-decisions-approved-2026-12-18) (D557, D558); the open choices are in [Appendix J](#appendix-j--gui7f-decisions-approved-2026-12-21) (D624 to D633).

### GUI.7g: Adopt engine `0.2.0a15`

- **Problem:** engine `0.2.0a15` changes parts of `/v1` that are not additive, before the 1.0 freeze ([issue 115](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/115)). The desktop must take them before it pins that release.
- **Decision:** re-vendor the engine's API description at the release commit and pin `0.2.0a15` (D576). The desktop reads every page of a paged list, removes an entry by its ID, and reads the entries again after a removal (D577).
- **Scope:** the API types, the watchlist, watchlists, add-entries, schedule, refreshes and saved-runs readers, the engine pin, the test fixtures and their tests. No screen changes what it shows.
- **Branch:** `feat/adopt-engine-a15-115`.
- **Detail:** [Appendix H](#appendix-h--gui7g-decisions-2026-12-19).

## Scope limits

- The desktop changes no engine behaviour. Each gap goes to the engine as an issue.
- Development builds, `IAD_IAN_PATH`, `pnpm sandbox` and the real-engine tests keep the child `ian serve` and never touch the computer's real service (D526).
- No new dependency, Tauri capability or permission in GUI.7a, GUI.7b or GUI.7e. GUI.7c adds the opener plugin's reveal permission (D537). GUI.7e removes the Rust library `sha2`, which nothing uses after it (D552; `ureq` stays, see Appendix G).
- The desktop never downloads, installs, updates or removes the engine after GUI.7e (EI11).

## Acceptance criteria

- A release build finds the engine that the suite installer installed and starts the engine service when none runs, with no download (D549).
- With no engine, an engine older than the minimum, or an engine that does not start, the setup screen says so and offers **Open installer** and **Check again** (D550, D551).
- The first start of the application does not change the start at login (D546).
- A refresh goes on after the application closes, and closing asks nothing (D534).
- A refused token is replaced with a new registration, and the old client is removed (D532).
- Every request carries `IAN-Client: desktop/<application version>` (D533).
- Removing the application on Windows leaves a running engine service running, and leaves its start at login as it was (D546).
- The schedule dialog saves the days, the time and the time zone that the engine then serves, shows the engine's next refresh in local time, and removes the schedule after a confirmation (D540).
- The watchlists list shows each watchlist's next scheduled refresh (D540).
- A sample workspace shows no schedule button and no list column, only the line that schedules run only in the person's own data (D541).
- A scheduled refresh runs while the application is closed (D543, checked on the project owner's PC).
- The Windows setup program says "stop", not "kill", when the application is running (D554).
- In Settings, the Engine panel shows the engine's version, start time, refresh, next scheduled refresh and latest error, a switch for the start at login, a diagnostic report that is never sent, **Restart the Engine** and **Stop the Engine**, and the connected applications. It shows only when the engine is the shared service (D580, D581, D586).
- **Restart** and **Stop** ask the engine for a stop that waits for no refresh, and ask the person only when a refresh runs or waits (D556, D583). After **Stop**, every screen shows "The Engine is stopped" with **Start the Engine** until the person starts it (D582).
- Another application's row has **Change permissions**, limited to read, analyze and edit with read always on, and **Remove** after a question that names it. This application's row has no buttons (D584).

## Engine gaps

The engine issues that GUI.7 found (D544):

| Gap | Engine issue | Needed by |
| :--- | :--- | :--- |
| G1: a documented shared runtime folder and `ian service uninstall` | [IAN issue 421](https://github.com/PeterPontbriand/investment-analysis-engine/issues/421) | Removing the runtime at uninstall (D542) |
| G2: a stop that waits for no refresh | [IAN issue 422](https://github.com/PeterPontbriand/investment-analysis-engine/issues/422) | A safer update (D530) and Restart and Stop (D538) |
| G3: a help term for each permission | [IAN issue 423](https://github.com/PeterPontbriand/investment-analysis-engine/issues/423) | GUI.7c (D539) |
| G4: help terms for a refresh's origin (closed by engine `0.2.0a15`, which GUI.7g pins) | [IAN issue 424](https://github.com/PeterPontbriand/investment-analysis-engine/issues/424) | The Overview (GUI.5j) |

## Background

The engine became a shared service in its SVC work, released in `0.2.0a13`. The desktop pinned that release in GUI.5 (D523). The project owner approved this list on 2026-12-12, with D538 revised at the project owner's question.

## Appendix A — Approved decisions 2026-12-12

Recorded as approved. Each item's **Recommended** text is the decision.

### A. Shape

#### D525. Three parts, then the adapter

- **Recommended:** GUI.7 has three parts, each one pull request, in this order:
  - **GUI.7a Connect to the service:** the shared engine folder, the service, the client token, the minimum version, the move from the old folder, and closing.
  - **GUI.7b Schedules:** the schedule controls on the watchlist screen.
  - **GUI.7c The Engine section in Settings:** status, start at login, the diagnostic report and the connected applications.
- A fourth part, **GUI.7d**, shows the MCP adapter's token. It waits for the engine's MCP decision list (N9), which decides how the adapter gets its token.
- The plan records go into the first commit of GUI.7a: a GUI.7 section in the v0.1 implementation plan and a slice plan `docs/project/milestones/v0.1/gui-7/GUI_7_SHARED_ENGINE_SLICE_PLAN.md`, with this list as its appendix. No separate planning pull request.
- Then GUI.5j Overview, as SS27 and N21 say.

#### D526. Which builds use the service

- **Recommended:** a release build uses the engine service. A build with `IAD_IAN_PATH` set, and every development build, keep the child `ian serve` as today. `pnpm sandbox`, the real-engine tests and developers therefore never touch the computer's real service (SS4 keeps `ian serve` for them).
- A development build with `IAD_ENGINE=service` uses the service. A developer sets the `IAN_*` folders with it, as AGENTS.md says for manual runs.

### B. The engine folder

#### D527. The engine runtime leaves the application's folder (SS7)

- **Recommended:** the runtime moves to a folder of its own, `investment-analysis-engine-runtime`, in the user's local application data: `%LOCALAPPDATA%` on Windows, `~/Library/Application Support` on macOS and `~/.local/share` on Linux. It keeps today's layout and checks: `installs/<version>-<n>/`, a `current.json` marker written last, `uv pip install --require-hashes`, and the wheel checksum from the pin (D385). The bundled `uv` stays in the desktop.
- Why a separate folder and not the engine's data folder: `IAN_DATA_DIR` moves the data folder in tests and the sandbox, and the runtime must not move with it. An erase must never touch the runtime.
- The engine documents the folder, so that any other application installs the engine the same way (engine gap G1).
- Alternative: keep the runtime in the desktop's folder. This breaks SS7: uninstalling the desktop would break the assistant's engine.

#### D528. The move from the old folder

- **Recommended:** at the first start of a build with GUI.7a, the desktop installs the pinned engine into the new folder, unless an engine there is already at the minimum version (D529). When the service has started and answered, the desktop deletes `<app local data>/engine/`. The user's data does not move: the child `ian serve` and the service use the same default settings, data and log folders.

#### D529. A minimum version, not an exact one (amends D388, SS14)

- **Recommended:** the minimum engine version is the pinned version. The desktop also requires the features it uses in `GET /v1/info`: `client_tokens`, `service`, `users`, `workspaces`, `schedules` and `diagnostics`. A newer engine that has them is used as it is. The desktop never installs an older engine than the one installed.
- Repair reinstalls the pinned version only when the installed engine is the pinned version or older. When a newer engine fails, the setup screen says the engine would not start and points to the diagnostic report (D537).

#### D530. Updating an older running engine (SS7)

- **Recommended:** when the running service is older than the minimum, the desktop:
  1. reads `GET /v1/service`. While a refresh runs or waits, it shows "The engine needs an update. The update starts when the refresh ends." with **Update now**, which stops the refresh. It reads the status again every 5 seconds.
  2. installs the new version beside the old one;
  3. stops the service (`POST /v1/service/stop` with the administrator credential) and starts the new one (`ian service start`);
  4. runs `ian service enable` again when the start at login was on, because the start names the engine's interpreter;
  5. deletes the old version after the new one answers.
- The check in step 1 and the stop in step 3 are not atomic. A refresh that a schedule starts between them is recorded as `interrupted`. Engine gap G2 closes this; the desktop uses it when an engine has it.

### C. Connecting

#### D531. Finding and starting the service (SS6)

- **Recommended:** the shell reads `service.json` in the engine's settings folder and confirms with `GET /v1/info`. When no service answers, it runs `ian service start` from the runtime and waits up to 30 seconds (`service_start_failed` otherwise). The shell honours `IAN_CONFIG_DIR`.
- When a request cannot connect (the service restarted on another port), the webview asks the shell for the connection again, once, before it shows the engine as not running.

#### D532. The client token (amends SS10)

- **Recommended:** at its first connection the shell reads `service-credential` once and registers with `POST /v1/clients`: name `Desktop`, all five scopes, and the webview's origin (`http://tauri.localhost` on Windows, `tauri://localhost` on macOS and Linux). It keeps `client_id` and the token in a file in the desktop's own local data folder, readable only by the user. It does not use the operating system's secret store.
- Why: the credential that registers a client is already a plain file in the engine's settings folder, readable by every program of the user. A secret store would protect the token no better and needs a new Rust dependency (`keyring`).
- When the service refuses the token (401), the shell registers again, removes the old client by its ID, and replaces the file. The token goes to the webview only, as today, and is never logged.
- Alternative: the operating system's secret store, as SS10 says. It needs the project owner's approval of the `keyring` crate.

#### D533. The application names itself (amends D521)

- **Recommended:** every request carries `IAN-Client: desktop/<application version>`. The workspace header stays as D514 says.

#### D534. Closing the application (amends D255)

- **Recommended:** closing the application never stops the service. A running refresh goes on and saves its runs. The question "A refresh is running. Entries that have not finished will not be saved. Close anyway?" is removed, with the Dock and Quit paths that lead to it. The refresh screen shows the refresh's record when the application opens again. In a child `ian serve` build (D526) the question stays, because that engine stops with the application.

#### D535. Start at login (SS5)

- **Recommended:** on by default. After the first successful start, the shell runs `ian service enable`. (D546 removed this step: the engine install sets the start at login.) Settings shows the setting and changes it with `enable` and `disable` (D536). The state comes from `ian service status --json` (`login_start`). With the start off, the application starts the service when it opens, and the service runs until logout.
- The macOS check (an unsigned build shows the engine as an unnamed background item) goes into the pending Mac checks, issue 85.

### D. Settings: the Engine section (GUI.7c)

#### D536. What the section shows

- **Recommended:** a new panel "Engine" in Settings, read from `GET /v1/service` when the panel opens and on **Check again**: the engine version, running since, the refresh that runs and how many wait, the next scheduled refresh in local time, and the latest error with its term, its time and its request ID (with a copy button). It also has the switch **Start the engine when I log in** (D535).

#### D537. The diagnostic report

- **Recommended:** **Make a diagnostic report** runs `ian service diagnostics` in the shell. The engine writes the file in its log folder and prints the path. The panel shows the path and **Show the file**, which opens the folder with the file selected. The report is never sent. This needs the opener plugin's reveal permission in the default capability, a capability change that the project owner approves with this item.
- Alternative: `GET /v1/service/diagnostics` and a save dialog. It needs the dialog plugin, a new dependency.

#### D538. Stop, start and restart the engine (revised 2026-12-12 at the project owner's question)

- **Recommended:** the Engine section has **Restart the engine** and **Stop the engine**, and the application stays open for both.
  - **Restart** stops the service (`POST /v1/service/stop`, scope `engine_admin`, which the desktop's token holds), starts it again with `ian service start`, and reconnects (D531). It is the first thing to try after an engine error, and it needs no logout.
  - **Stop** stops the service and shows a screen "The engine is stopped" with **Start the engine**. No other screen reads the engine until then. The engine also starts again when the application next opens.
  - While a refresh runs or waits, both ask first and name what happens: the running refresh is recorded as interrupted, and the waiting ones do not start. The confirmation for Stop also says that scheduled refreshes do not run while the engine is stopped. With engine gap G2, the desktop first asks for a stop that waits for no refresh, and asks the person only when the engine refuses it.
  - Neither changes the start at login (D535).
- Alternative: no buttons, as first proposed. The start at login switch and a logout then are the only way to stop or restart the engine.

#### D539. Connected applications

- **Recommended:** the panel lists `GET /v1/clients`: each application's name, the date it was added and its permissions. This application's own row is marked and has no actions. For any other row:
  - **Remove**, after a confirmation that names the application;
  - **Change permissions**, with `read`, `analyze` and `edit` only. The desktop never offers `admin` or `engine_admin` to another application (SC8).
- Each permission shows a name and an explanation from the engine. Today all five scopes share one term, "Permission", so the desktop cannot name each one. GUI.7c therefore needs engine gap G3 and pins the engine release that carries it.

### E. Schedules (GUI.7b)

#### D540. The schedule panel

- **Recommended:** the watchlist screen gets a panel "Schedule". It has the days (Monday to Sunday, the names formatted for the locale), a time, and a time zone, which defaults to the computer's zone and offers the zones the webview knows. **Save** sends `PUT`, and **Remove** sends `DELETE` after a confirmation. The panel shows the next refresh (`next_run_at`) in local time. The watchlists list shows the next scheduled refresh of each watchlist from `GET /v1/schedules`.
- The panel says, in the application's own help, that a scheduled refresh runs while the computer is on, even when the application is closed, and that a refresh missed for more than 24 hours is skipped.

#### D541. Schedules in a sample workspace

- **Recommended:** the panel and the list column are hidden in a sample workspace, because the engine stores such a schedule and never runs it. The panel's place shows one line: schedules run only in your own data.

### F. Uninstalling, tests and order

#### D542. Uninstalling the desktop (SS8)

- **Recommended:** (D546 removed the stop and the disable: the uninstaller leaves the service alone.) The Windows uninstaller runs `ian service stop` and `ian service disable` from the runtime, so no engine starts at login after the desktop is gone. It keeps the runtime and every piece of data. Removing the runtime waits for the engine's `ian service uninstall` (G1). The macOS and Linux packages have no uninstaller; the suite installer removes the desktop (D695). This changes the NSIS configuration in GUI.7a.

#### D543. Tests and checks

- **Recommended:**
  - Rust unit tests, with a fake runner and a temporary folder: finding the service, a stale service file, registration and a second registration after 401, the minimum version and features, the update order of D530, and deleting the old folder.
  - Mocked browser tests: the mock engine gains `GET /v1/service`, `/v1/clients` and the schedule endpoints. The tests cover the Engine panel, the client list and the schedule panel.
  - Real-engine tests against `ian serve`: the schedule panel and the client list, which `ian serve` serves too.
  - A check on the project owner's PC after GUI.7a: install over the current build, the old folder is gone, the service starts at login, and the engine keeps running after the application closes. After GUI.7b: a scheduled refresh runs while the application is closed.
  - The Mac checks go into issue 85.

#### D544. Engine versions

- **Recommended:** GUI.7a and GUI.7b build on `0.2.0a13`, which has every endpoint they use. GUI.7c waits for the engine release with G3. G1, G2 and G4 are not needed before the desktop ships GUI.7. The project owner files them as issues (below) so that the engine's API review (N19) takes them before the freeze.
## Appendix B — Build choices of GUI.7a 2026-12-12

These choices carry out the decisions above and change none of them.

- **Registration through the command line (D532):** the shell registers with `ian client add Desktop` and its five `--scope` options, `--origin` and `--json`, and removes an old client with `ian client remove`. The engine's command reads the credential, so the desktop never reads `service-credential`. The result is the same client as `POST /v1/clients`.
- **Status through the command line (D530, D531):** the shell reads the service's port, version, start at login and refreshes from `ian service status --json`, and confirms the connection with `GET /v1/info`. It stops the service with `ian service stop`, which sends `POST /v1/service/stop`.
- **The token file:** `engine-client.json` in the application's local data folder. On macOS and Linux only the user can read it.
- **The exact version check removed (amends D388):** the webview no longer compares the engine's version with the pin. The shell checks the minimum version and the features (D529).
- **Mode for developers:** `IAD_ENGINE=service` makes a development build use the service (D526).
- **Uninstall:** the installer hook ran the application with `--stop-engine-service`, which ran `ian service stop` and `ian service disable` from the runtime. D546 removed the hook and the option.

## Appendix C — Build choices of GUI.7b 2026-12-13

These choices carry out D540, D541 and D545.

- **One read for the schedules:** the watchlist screen and the watchlists list read `GET /v1/schedules`. The watchlist screen takes its watchlist's schedule from that list. `GET /v1/watchlists/{watchlist_id}/schedule` answers 404 for a watchlist with no schedule, and the webview logs each 404 as an error.
- **Empty fields for a new schedule:** for a watchlist with no schedule, the dialog shows no day and no time, and the time zone is the computer's. **Save schedule** asks for at least one day and a time before it sends anything. The application proposes no days and no time of its own.
- **Remove in the same dialog:** **Remove schedule** turns the dialog into the confirmation, with **Cancel**, which goes back to the fields, and **Remove**. A second dialog over the first is not used.
- **What an action did:** "The schedule is saved." and "The schedule is removed." show in the watchlist screen's notification block, under the title row, as SCREEN_LAYOUT asks for the result of an action.
- **The summary line:** "Refreshed on a schedule: {days} at {time}, time zone {zone}. Next scheduled refresh: {date}." The time is the schedule's time of day in the locale's short time style, in the schedule's own zone, with no conversion. The next refresh is the engine's `next_run_at` in local time. A watchlist with no schedule has no line.
- **The time zones:** the list is the zones the webview knows (`Intl.supportedValuesOf('timeZone')`), the computer's zone, the stored schedule's zone and `UTC`, each once, in alphabetical order. Each zone shows its name as written, such as `America/Toronto`.
- **A zone the engine does not know:** the engine refuses it with `invalid_parameter` for `time_zone`. Its message names the API field, so the dialog shows its own message instead: the engine does not know this time zone.
- **The dialog's note:** "A scheduled refresh runs while the computer is on and you are signed in to it, even when this application is closed." It says "signed in" because the service runs from login to logout (D535). The note also says that a refresh missed for more than 24 hours is skipped.
- **The list column:** "Next scheduled refresh", sortable like the other columns, with "—" for a watchlist with no schedule. While the kind of the workspace is unknown, the column, the button and the line do not show.
- **Focus:** opening the dialog focuses the first day. Saving, removing, cancelling and Escape return focus to the title-row button.
- **A native select only in the dialog:** WebKit logs a content-security error for every native select it draws (D111). A select that was always on the watchlist screen made browser tests that end on that screen fail on Windows and macOS. The time zone select is drawn only in the dialog.
- **Development builds:** a build that starts its own `ian serve` (D526) stores schedules but never runs them, because only the engine service runs schedules.

## Appendix D — D545 (approved 2026-12-14)

Proposed to the project owner after a first look at the schedule panel on 2026-12-13. The project owner approved it on 2026-12-14. The **Recommended** text is the decision.

#### D545. The schedule opens from the title row (amends D540)

- **Recommended:** the watchlist screen has an icon button **Schedule** (a clock) in the title row. It opens a dialog with the days, the time and the time zone, **Save schedule**, **Remove schedule** and **Cancel**. The stored schedule shows as one summary line under the title row, with the next refresh in local time. The results of Save and Remove show in the notification block. There is no schedule panel.
- Why: the panel sat below the entries table. On a long watchlist the person scrolled far to reach it, and the result of Save showed at the top of the screen, out of sight. SCREEN_LAYOUT puts actions on the title in the title row, always-true facts in the summary strip, and results in the notification block, all at the top.
- Alternatives: the panel above the entries table, which still puts a long form between the title and the entries; or the panel below the entries, as D540 first placed it.

## Appendix E — D546 (approved 2026-12-17)

The project owner ruled that the Engine owns its service. The project owner approved D546 on 2026-12-17.

#### D546. The application leaves the service alone (amends D535 and D542)

- **Recommended:** the Engine install sets the start at login, and the Engine removal stops the service. The application starts the service when it opens and none runs (D526, D531). The application never stops the service and never changes the start at login on its own. Only the person changes it, in the Settings Engine panel (D536).
  - D535 no longer turns on the start at login at the first registration.
  - D542 no longer stops the service or turns off its start at login. The Windows installer has no uninstall hook, and the `--stop-engine-service` option is removed.
- Why: another suite app may use the same service. Removing the Desktop app must not stop that app's service, and the application must not override the choice made on the Suite installer's Engine install page.
- Alternative: keep both steps, as D535 and D542 first decided.

## Appendix F — GUI.7e decisions (approved 2026-12-18)

The project owner approved D547 to D561 on 2026-12-18, each as recommended. The list is recorded word for word, with its heading levels changed.


**What is settled already.** EI11 and EI13 (engine plan Appendix D) define GUI.7e: the desktop finds the installed engine and never downloads or installs anything. This list settles only what they leave open, and it places the two `0.2.0a14` features that the desktop has not adopted: idle-only stop and license classes.

**What exists today.** The desktop bundles `uv` 0.13.10, downloads the pinned engine, installs it in the runtime folder, updates an older running engine (D530), offers **Repair**, turns on the start at login at its first registration (D535), and stops the service from its Windows uninstaller (D542). The suite installer (SUI.1, SUI.2) now installs, updates and removes the engine and the desktop.

**Terms.** The *runtime folder* is `investment-analysis-engine-runtime` in the user's local application data. The *suite installer* is the Investment Analysis Suite installer. The *minimum engine* is the engine version in the desktop's pin file.

### A. Shape and records

#### D547. One pull request for GUI.7e, after the #112 change

- **Recommended:** GUI.7e is one pull request on branch `feat/gui-7e-installed-engine`. It does what EI13 lists (removals, D552) and EI11 (finding the engine, D549 to D551). It starts from `main` after the separate change for desktop issue #112 has merged (branch `claude/project-thread-gqs11n`, decision D546, D553). GUI.7e also closes issue #111 ("stop", not "kill", in the Windows setup program, D554), because it changes the same Windows installer configuration.
- Alternative: #111 as its own pull request.

#### D548. Plan records in the first commit

- **Recommended:** the first commit of GUI.7e changes only plan documents:
  - GUI.7 slice plan: GUI.7b becomes Complete 2026-12-14 (desktop PR #108). GUI.7e is added as In progress, GUI.7c stays Planned, and GUI.7f (D558) is added as Planned. GUI.7d leaves the table; its section stays and says that the engine's MCP decision MA22 (2026-12-13) dropped it. Appendix F records this list (Appendix E holds D546 from the #112 change).
  - GUI.5 slice plan: GUI.5f leaves the table; its section stays and says that EI10 dropped it, because the suite installer updates the desktop. GUI.5e says that its acceptance runs through the suite installer (EI13).
  - v0.1 implementation plan: the GUI.7 scope line names 7a, 7b, 7c, 7e and 7f.
- Why dropped rows leave the tables: the sequence-table check allows only Complete, In progress, Next, Planned and Deferred. Kept sections keep every existing link working.

### B. Finding the engine

#### D549. How the desktop finds the engine (EI11)

- **Recommended:** a release build, and a development build with `IAD_ENGINE=service`, reads `current.json` in the runtime folder. It honours `IAN_RUNTIME_DIR` when that holds an absolute path, as the engine does. It accepts the marker only when `install` is a valid folder name and `installs/<install>/venv` exists. It runs that install's own `ian` (`venv/Scripts/ian.exe` on Windows, `venv/bin/ian` on macOS and Linux).
- Why not the `bin/ian` shim that EI11 names: on Windows the shim is `ian.cmd`, which needs `cmd.exe` and can show a console window. The engine's installation guide names the venv command as "the `ian` command of that install", and GUI.7a already runs it.
- Then the desktop works as GUI.7a does: `service.json`, `ian service start` when no service answers, its client token (D532), and the minimum version and features (D529). `IAD_IAN_PATH` and the development builds with a child `ian serve` (D526) do not change.

#### D550. The setup screen when the engine is missing, too old or does not start

- **Recommended:** the setup screen has three states and no progress steps. Each has **Open installer** (D551) and **Check again**. While the screen shows, the desktop also checks by itself every 5 seconds, so the screen goes away soon after the installer has finished.

  | State | Heading | Text |
  | :--- | :--- | :--- |
  | No engine in the runtime folder | Install the Investment Analysis Engine | The Desktop app needs the Engine, which the installer installs. Open the installer, install the Engine, then come back here. |
  | The installed engine, or the running service, is older than the minimum or lacks a feature | Update the Investment Analysis Engine | The Desktop app needs version {minimum} of the Engine or newer. This computer has version {installed}. Open the installer and update the Engine. |
  | The engine is installed and new enough, but does not answer within 30 seconds | The Investment Analysis Engine did not start | The Engine is installed but did not start. Check again. If it still does not start, restart the computer, then check again. Nothing you saved is changed. |

- The texts follow the interface text rules (desktop AGENTS.md). The build may adjust the wording within those rules; the PC check (D560) shows the final texts.

#### D551. How **Open installer** finds the suite installer

- **Recommended:** the suite installer writes a small record `suite-installer.json` in its own folder (`<local data>/investment-analysis-suite/`) each time it starts. The record holds `format` (1), `version` and `program`, the path of its own program: the `.exe` on Windows, the `.app` folder on macOS, `$APPIMAGE` on Linux. The desktop reads the record, checks that the path still exists, and starts that program. When the record or the program is missing, the button opens the suite's download page, `https://peterpontbriand.github.io/investment-analysis-suite/`. SUI.3 adds the record as its proposed item SR14 and puts the download page on the suite repository's GitHub Pages site (SR1, SR9), so no extra suite pull request is needed. Until SUI.3 merges, the button opens the download page.
- Why: one rule on all three systems. On Linux the suite installer is an AppImage that can be anywhere, so no other way finds it.
- Alternative: one way for each system and no suite change: the per-user uninstall entry in the Windows registry (`DisplayIcon`), `open -b io.github.peterpontbriand.investment-analysis-suite` on macOS, and always the download page on Linux.

#### D552. What GUI.7e removes (EI13)

- **Recommended:** the bundled `uv` (`externalBin`, `src-tauri/uv-pin.json`, `tools/uv/`, the `uv:fetch` script and its Package workflow step, its test and the developer guide's step); the download and install code (`download.rs`, `install.rs`, the install part of `setup.rs`); **Repair**; the move from the old folder (D528); the update flow and **Update now** (D530); the first-start internet notice.
- The pin file keeps only `engine_version`, which becomes the minimum engine. The wheel and requirements checksums, `base_url` and `python` go. The real-engine browser tests still read `engine_version` from it.
- `sha2` and `ureq` leave `src-tauri/Cargo.toml` and `Cargo.lock`, because nothing uses them after the removal. This is a removal only. AGENTS.md reserves edits of these files for the project owner, so this item asks for that approval.
- Texts that tell the person to "repair" the engine (SEC identity, sample, backups) say instead to update the Engine with the installer.

#### D553. The desktop leaves the service alone (already done by D546)

- **Recommended:** no work in GUI.7e. The separate #112 change (D546, Appendix E of the GUI.7 slice plan) removes the uninstaller's stop and the start at login at the first registration, and amends D535 and D542. GUI.7e keeps that rule: the desktop starts the service when none answers (D531) and never stops it or changes the start at login, except through the Settings Engine panel (GUI.7c).

#### D554. "Stop", not "kill", in the Windows setup program (closes #111)

- **Recommended:** as issue #111 proposes: a copy of Tauri's English NSIS language file in `src-tauri/windows/English.nsh` with "Click OK to stop it." and "could not be stopped. Close it, then try again.", set by `bundle.windows.nsis.customLanguageFiles`. The #112 change already removes the hooks file and `installerHooks`.

#### D555. People with an earlier desktop build

- **Recommended:** nothing moves (EI18). The suite installer updates the runtime folder that GUI.7a built. A folder `<app local data>/engine/` from a build older than GUI.7a stays on disk; only the project owner's PCs ran such builds, and GUI.7a already removed it there. The pull request lists this among the user-visible changes.

### C. The `0.2.0a14` features

#### D556. Idle-only stop goes into GUI.7c

- **Recommended:** after GUI.7e the desktop never stops the service, so GUI.7e adds no stop. GUI.7c's **Restart** and **Stop** send `{"when_idle": true}` first, as D538 already says for engine gap G2, and ask the person only when the engine answers 409 `operation_in_progress`. GUI.7c adds `idle_stop` to the required features. The minimum engine stays `0.2.0a14`, which has it. The suite installer already uses the idle-only stop for engine updates.

#### D557. License classes: show the data terms, once per screen

- **Recommended:** each screen that shows provider data gets one line "Data terms:" with the classes of everything on that screen, each linked to its help term (`license-open`, `license-attribution-required`, `license-personal-use-only`, `license-user-supplied`). For example: "Data terms: Personal use only, Open data." The screens: run details (the document's `license_classes.document`), the ticker's details (instrument profile and company details), the refresh comparison and the run overview (the classes of all their cells). A screen with no provider data shows no line. The desktop adds `license_classes` to the required features.
- Why: the desktop shows the data only to the person who fetched it, which personal-use terms allow. The line tells the person which values they may not pass on, for example in a screenshot. It does not hide or change any value.
- Alternatives: (b) a mark on each value or cell, which puts a mark on almost every price cell; (c) no display, because the desktop passes nothing on. Then the license marks serve only the MCP adapter.
- PT9 (name the source next to a Bank of Canada rate or SEC data) is checked in the same unit. The desktop's own texts do not name the Bank of Canada today; the converted price (IAD #90) shows text that the engine serves. The unit checks each screen that shows a rate or SEC data, and adds the source's name where it is missing.

#### D558. Where the data terms are built

- **Recommended:** a separate pull request, GUI.7f "Show the data terms", after GUI.7e, in the GUI.7 slice plan because the `0.2.0a14` pin left it. It needs no engine change.
- Alternative: inside GUI.7e. It mixes a screen change into a change of how the engine is found.

### D. Tests, checks and order

#### D559. Tests

- **Recommended:**
  - Rust unit tests with a temporary folder: the runtime folder with and without `IAN_RUNTIME_DIR`, a missing, malformed or wrong `current.json`, a missing venv, an older engine and a missing feature, the installer record (present, missing, stale path), and the download page fallback.
  - Mocked browser tests: the three setup states, **Check again**, the 5-second check, and **Open installer**.
  - The real-engine tests and `pnpm sandbox` do not change: they use the child `ian serve`.
  - CI on all three systems, as for GUI.7b.

#### D560. The check on the project owner's PC

- **Recommended:** one short Windows check list. Step 1 is only the `gh run download` command for the Package run. Then: install the desktop by running its setup program (with the Engine already installed by the suite installer); the desktop connects with no download and no setup screen; with `IAN_RUNTIME_DIR` set to an empty folder in a fresh PowerShell window, the desktop shows "Install the Investment Analysis Engine", and **Open installer** opens the download page; while the desktop is open, the setup program says "Click OK to stop it.". The Mac checks go into issue #85.

#### D561. Order and versions

- **Recommended:**
  1. GUI.7e (this list), building on engine `0.2.0a14`. No new engine pin.
  2. GUI.7f, the data terms (D557, D558).
  3. GUI.7c, the Settings Engine panel with the idle-only stop (D556), once an engine release closes engine issue #423.
- SUI.3 adds the installer record (D551, its SR14). The first public catalogue lists no desktop (SUI.3's SR6), because the desktop has no release yet. After the desktop's first release with GUI.7e, a later suite catalogue pull request adds the desktop entry, with `minimum_engine` equal to the desktop's pinned `engine_version`, which SU2 already reads.
- GUI.7e needs no engine change and no other suite change.

## Appendix G — Build choices of GUI.7e 2026-12-18

These choices carry out D547 to D555 and change none of them, except the correction in the first item.

- **`ureq` stays (corrects D552):** D552 said that nothing uses `ureq` after the removal. The shell still sends `GET /v1/info` with it, to confirm the service's version and features (D529). Only `sha2` leaves `Cargo.toml`.
- **No progress steps and no update:** the setup state is idle or failed, with the case `not_installed`, `too_old` or `would_not_start`, and `installed_version` for an engine that is too old. A failed state stays while a check runs, so the screen does not flicker during the check every 5 seconds.
- **Which version is too old:** the shell compares `engine_version` in `current.json` with the minimum before it starts anything. It then compares the running service's version, and the version and features that `GET /v1/info` reports, so a running service that is older than the installed engine also shows "Update the Investment Analysis Engine".
- **The service mode for developers:** a development build with `IAD_ENGINE=service` now uses the engine in the runtime folder, as a release build does, instead of the `ian` on `PATH`. `IAN_RUNTIME_DIR` moves the folder for such a test.
- **Open installer:** the shell starts the program that `suite-installer.json` names, with `open` on macOS. When the record or the program is missing, or the start fails, the webview opens `https://peterpontbriand.github.io/investment-analysis-suite/` (suite decisions SR9 and SR14).
- **The old folder and the old installs:** the shell no longer deletes `<app local data>/engine/` or the other installs in the runtime folder. The suite installer deletes old installs after an update.
- **Windows setup texts:** `src-tauri/windows/English.nsh` is the same file as the suite installer's, made for `tauri-cli` 2.12.4.

## Appendix H — GUI.7g decisions 2026-12-19

The project owner filed issue 115, which names what the desktop does. These decisions record how.

#### D576. Re-vendor and pin

- `vendor/ian/` is re-vendored at engine commit `ffad61f`, the commit of tag `v0.2.0a15`, with `pnpm vendor-ian`. `src-tauri/engine-pin.json` pins `0.2.0a15`, so the desktop refuses an older engine.

#### D577. Paged lists and entry IDs

- The watchlist screen reads the watchlist's entries from `GET /v1/watchlists/{watchlist_id}/entries`, every page, 500 entries at a time, and takes the watchlist's name and dates from the document that each page holds. The screen still shows every entry at once, as before.
- The watchlists list, the watchlist name lookup and the schedules list read every page of `GET /v1/watchlists` and `GET /v1/schedules` the same way.
- An entry is removed by its `entry_id`. The screen still names an entry by its number.
- A rename keeps the shown entries and takes the new name from the answer. After a removal the engine answers only the watchlist's summary, so the screen reads the entries again, with no loading state in between. An entry that the engine cannot read then shows its remedy, as when the screen opens (D234).
- `limit`, `offset` and `after` are sent as numbers. The Add entries screen counts entries from `entry_count`.

## Appendix I — GUI.7c decisions (approved 2026-12-20)

The project owner approved D578 to D588 and the check on the project owner's PC on 2026-12-20, each as recommended, and asked for no repeated information and no extra panels. The list is recorded word for word, with its heading levels changed. The check on the project owner's PC was listed as D589, a number that the Overview unit had already used, so it is D604 here.

**What is settled already.** The design of the panel is approved: D536 (what the panel shows), D537 (the diagnostic report), D538 (Restart and Stop), D539 (connected applications) and D556 (idle-only stop), all in the [GUI.7 slice plan](https://github.com/PeterPontbriand/investment-analysis-desktop/blob/main/docs/project/milestones/v0.1/gui-7/GUI_7_SHARED_ENGINE_SLICE_PLAN.md). This list does not reopen them. It settles only what the build still leaves open.

**What changed since those decisions.** The two engine gaps that GUI.7c waited for are closed and released in engine `0.2.0a15`. Engine pull request #430 added the idle-only stop (`POST /v1/service/stop` with `{"when_idle": true}`, feature `idle_stop`). Engine pull request #444 closed engine issue #423: `GET /v1/help/references` now names each permission (`scope-read`, `scope-analyze`, `scope-edit`, `scope-admin`, `scope-engine-admin`). The panel does not exist yet; Settings holds only the SEC identity, the sample workspace and the data care panels.

**Terms.** The *service mode* is the case where the desktop connects to the shared engine service. A *permission* is what the engine calls a scope.

### A. Shape and order

#### D578. One pull request, built after desktop pull request #117

- **Recommended:** GUI.7c is one pull request on branch `feat/gui-7c-engine-settings`, started from `main` after #117 has merged. #117 moves the pin to `0.2.0a15`, and the permission terms exist only from that release, so the build needs #117.
- GUI.7c does not need #119 (the Overview screen). The two pull requests change different screens. They both touch `src/locales/en.json`, `tests/browser/engine-mock.ts` and the GUI.7 plan, so whichever merges second rebases and fixes the small conflicts.
- Alternative: build on the #117 branch before it merges. Rejected: it ties GUI.7c to a pull request that may change in review.

#### D579. Plan records in the first commit

- **Recommended:** the first commit changes only plan documents: the GUI.7 slice plan row for GUI.7c becomes In progress with its branch and a link to this list, and the list is recorded as Appendix G with its decisions word for word. The last commit sets the row to Complete with the merge date, as the sequence-table rules require.

### B. What the panel does

#### D580. Where the panel is, and when it shows

- **Recommended:** the panel "Engine" is the last panel in Settings, after the data care panel, because it is the most technical one. It shows only in service mode. In a development build with its own engine (no service) the panel is not on the screen, because the service commands do not apply.
- Alternative: show the panel in every build with a note in development builds. Rejected: it adds a state that no person meets.

#### D581. Who talks to the engine

- **Recommended:**
  - The webview reads `GET /v1/service`, `GET /v1/clients` and `GET /v1/help/references` with the shared client, and sends `PATCH` and `DELETE` for clients and `POST /v1/service/stop`. The stop request is sent from the webview, because the 409 `operation_in_progress` answer is a typed error that D556 reacts to.
  - The Rust shell gets six new commands, each a thin call of `ian`: read the start at login (`ian service status --json`), turn it on or off (`ian service enable`, `ian service disable`), make the diagnostic report (`ian service diagnostics`), start the service (`ian service start`), reconnect (the existing `engine_reconnect`), and report the client ID that this application registered (so the panel can mark its own row). Each uses the existing runner with a fake in tests.
  - No new dependency. The opener plugin is already in the project.

#### D582. The "The engine is stopped" screen

- **Recommended:** a new engine state `stopped` in the engine state module (`src/api/engineState.ts`). While it is set, every screen shows "The engine is stopped" with the button **Start the engine**, as D538 says. **Start the engine** runs `ian service start`, then reconnects. If the start fails, the screen shows the same failure text as the setup screen for a service that would not start. **Restart** does not show this screen: it shows a short "Restarting the engine" line in the panel and returns to the panel.
- The state is set only by the person's own **Stop**. A service that stopped for another reason (logout, the suite installer's update) still shows the existing "not ready" screen with **Check again**.

#### D583. Restart and Stop, step by step

- **Recommended:** both buttons send `{"when_idle": true}` first (D556).
  1. The engine answers 200: the service stops. Restart then starts it and reconnects. Stop shows the stopped screen.
  2. The engine answers 409 `operation_in_progress`: a dialog names what happens. Restart: "A refresh is running. Restarting the engine records it as interrupted, and waiting refreshes do not start." Stop adds: "Scheduled refreshes do not run while the engine is stopped." The buttons are **Restart anyway** or **Stop anyway** and **Cancel**. **Restart anyway** and **Stop anyway** send the stop with no `when_idle`.
  3. Any other failure shows the engine's own error text with its request ID (the existing action failure component).
- Both buttons are disabled while the call runs, so one press makes one request.

#### D584. Connected applications

- **Recommended:**
  - The list shows each application's name, the date added and its permissions, as D539 says. The permission names and their explanations come from the engine's help references (`scope-*` terms), through the existing term popup. The panel falls back to the plain scope word only if the engine does not serve the term (an engine older than `0.2.0a15`, which the pin already refuses).
  - This application's own row is marked "This application" and has no buttons (D539). The row is found by the client ID in D581.
  - **Change permissions** opens a dialog with three checkboxes: read, analyze, edit. **Read** is checked and cannot be cleared, because every other permission needs it. An application that already holds `admin` or `engine_admin` shows them as fixed text in the dialog, and the saved list keeps them, so a change never silently removes them and the desktop never grants them (SC8).
  - **Remove** asks first and names the application: "Remove [name]? It stops working with the engine at once, and you must connect it again to use it." The list refreshes after each change.
- Alternative: let the person change every permission. Rejected: D539 already limits the desktop to the three permissions.

#### D585. Required features and engine version

- **Recommended:** `idle_stop` joins `REQUIRED_FEATURES` in `src-tauri/src/service.rs`, with its test. The minimum engine stays what the pin file says; after #117 it is `0.2.0a15`, and an engine without `idle_stop` was already refused because `a14` has the feature.

#### D586. The diagnostic report and the Tauri capability

- **Recommended:** as D537. **Make a diagnostic report** runs `ian service diagnostics`, shows the path, and **Show the file** reveals it with the opener plugin. The only capability change is the permission `opener:allow-reveal-item-in-dir` in the default capability, which D537 already asked the project owner to approve; approving this list approves it. The report is never sent.

### C. Texts and checks

#### D587. Interface texts

- **Recommended:** the texts follow the interface text rules of `AGENTS.md`: sentences that read naturally, the active voice, button labels that start with a verb and a capital on the first word only ("Restart the engine", "Stop the engine", "Start the engine", "Make a diagnostic report", "Show the file", "Remove", "Change permissions"), and "the engine" in lowercase in running text, as D538 already writes it. The build may adjust the wording within those rules. The PC check (D604) shows the final texts and the project owner approves them there.

#### D588. Tests

- **Recommended:**
  - Unit tests (vitest): the panel's model (status text, local times, the latest error), the permission dialog's rules (read fixed, admin kept), and the 409 flow of D583.
  - Browser tests with the engine mock: the panel in each state (running, refresh running, error present), Restart and Stop with and without a running refresh, the stopped screen and **Start the engine**, the client list with remove and change, and the diagnostic report path.
  - Rust unit tests with the fake runner: the six commands, `idle_stop` in the required features, and the client ID report.
  - A real-engine browser test for the read-only parts only (status and client list). No automated test stops the real shared service, because it would stop an engine that other applications use.

#### D604. The check on the project owner's PC

- **Recommended:** one short Windows check list in `/mnt/project-files/gui-7c/windows-check.md`, with the real commands, ready when the pull request is. It covers: the panel shows the version and times; the start at login switch changes `ian service status`; **Make a diagnostic report** shows a path and **Show the file** selects the file; Restart with no refresh restarts at once; Restart and Stop during a refresh show the dialog and **Cancel** changes nothing; **Stop** shows the stopped screen and **Start the engine** returns; another application's row can be changed and removed; this application's row has no buttons. The Mac checks go into issue #85.

### What each decision needs from the project owner

- Approve all items as recommended, or name the item to change.
- D586 approves the capability permission `opener:allow-reveal-item-in-dir` (no new dependency).
- Nothing is built before approval. After approval the build starts as soon as desktop pull request #117 has merged.

### Build choices of GUI.7c 2026-12-20

These choices carry out D578 to D588 and D604 and change none of them, except where the item says so.

- **One panel, no repeated text:** the Engine panel has one heading and three sub-headings, with no introduction. It reuses the existing **Check again** label, the existing confirmation dialog and the existing action failure text.
- **Names (amends D587):** running text says "the Engine" with a capital, because the interface text rules of `AGENTS.md` require the capitalized short name in running text. The panel heading is "Engine status and controls", not the full product name: the project owner found a heading that repeats the product name out of place among the other Settings panels, and asked for a heading that says what the panel holds (2026-12-21).
- **Who stops the service (D581):** the webview sends `POST /v1/service/stop` with `when_idle`, so it can read the 409 answer. The shell's `engine_start` waits until no service answers, then runs the launch again, so the start never meets a service that is still ending.
- **Reconnection while the engine is away:** a request that cannot reach the engine starts it again by itself (D531). While the person has stopped or restarts the engine, the application holds that reconnection, so nothing starts the engine except **Start the Engine** or the end of **Restart**.
- **The report path (D586):** `ian service diagnostics` prints the path in a fixed sentence, "The diagnostic report is in <path>. Nothing was sent.", and the shell reads the path from it.
- **Permissions that stay (D584):** **Change permissions** sends the chosen permissions, `read`, and any `admin` or `engine_admin` that the application already holds, so a change never removes one silently and the desktop never grants one.
- **Visible presses and checks (2026-12-21):** every button darkens and moves down a little while it is pressed, in every theme (`button:active` in `src/styles/base.css`). **Check again** reads "Checking…" for at least 0.4 seconds and then a line says when the check ended.
- **Connected applications as a table:** the list is a table with the columns Application, Added, Permissions and Actions. Each permission is a pill that opens its help term. This application's row has an empty Actions column.
- **Dialogs show plain names:** a dialog is modal, so the help panel behind it cannot be used. The permissions that stay as they are show as plain names inside the dialog, and their pills with the explanations are in the table.

#### D605. Desktop settings and Engine settings in Settings

- **Problem:** every panel of the Settings screen is stored in or run by the Engine, so a person who opens "Settings" in the Desktop app finds no Desktop setting.
- **Decision (project owner, 2026-12-21):** Settings has two groups, "Desktop settings" and "Engine settings". The Desktop group holds one panel, "Appearance", with a Theme choice: "Use the system setting", "Light" or "Dark". The Engine group holds the identity, sample, data and Engine panels.
- **Build:** the choice is kept in the webview's local storage under `iad.theme` and applied to the document before the first screen shows. "Use the system setting" is the default and follows the operating system. Group titles are level-2 headings, panel titles in a group are level 3, and the sub-headings inside a panel are level 4. `tokens.css` repeats the light and the dark colours for a fixed theme, and a unit test checks that the copies match.
- **Not changed:** the switch for previews stays in the sidebar, where D330 put it.

## Appendix J — GUI.7f decisions (approved 2026-12-21)

The project owner approved D624 to D633 on 2026-12-21, each as recommended. The list is recorded word for word, with its heading levels changed. Where the build found a fact that differs from the list, the correction follows the list in Appendix K.

**What is settled already.** D557 and D558 (approved 2026-12-18, GUI.7 slice plan Appendix F) decide that GUI.7f exists, that it is its own pull request, that each screen with provider data shows one line "Data terms:", that each class links to its help term, and that PT9 (name the source next to a Bank of Canada rate or SEC data) is checked in the same unit. This list settles only what those two items leave open.

**Terms.** A *license class* is one of `open`, `attribution_required`, `personal_use_only` and `user_supplied`. Each has a help term: `license-open`, `license-attribution-required`, `license-personal-use-only`, `license-user-supplied`. The engine derives a document's classes from the providers that supplied its data, serves them in `license_classes`, and puts them in a fixed order.

### What the engine serves today

- Every document that holds provider data has `license_classes` with `document` (every class in the document, in the engine's fixed order, empty when there is no provider data) and `parts` (the classes of each top-level part). The engine's API guide says so under "License marks".
- The strategy documents, the analysis texts and the replayed texts carry it for the whole document. The instrument profile and the company details carry it for the whole document, and `parts` is empty. A cell of the refresh comparison carries its own list of classes.
- The engine's `license_classes` feature is already in the pin's `0.2.0a14`. GUI.7f needs no engine change and no new pin.
- The desktop reads none of this yet. `src/api/schema.ts` has the types, and no screen uses them.
- Engine `0.2.0a15` adds `providers` (the data sources a run used, with the name to show for each) to the comparison and to the run overview. `/v1/info` already lists the providers with their names, and the desktop reads them through `providerName`.

### A. Scope

#### D624. Which screens get the line

- **Recommended:** four places, each reading what its screen already loads:
  - run details: the document's `license_classes.document` (a saved run's strategy document or analysis text);
  - ticker details: the classes of the instrument profile and of the company details together;
  - the refresh comparison: the classes of every cell on the screen;
  - the Overview screen of GUI.5j (#119), only if it shows provider data when #119 merges. The build decides by reading the merged screen, and the pull request says which.
  The run overview document has no screen in the desktop, so it needs no line.
- Why: D557 names these screens. Each already holds the document, so no new request is needed.
- Alternative: run details and ticker details only. The comparison then shows prices, with terms that apply, and no line.

#### D625. Where the line sits

- **Recommended:** directly under the screen's title block, beside the "as of" fact where the screen has one, as plain text in the same place on every screen. It is not a banner, a table column or a notice, and it does not move when the content loads. The build follows `docs/project/SCREEN_LAYOUT.md`.
- Alternative: at the bottom of the screen. The person on a long comparison would never see it.

### B. What the line says

#### D626. Wording and links

- **Recommended:** "Data terms: Personal use only, Open data." Each class name is the glossary title and opens its help term in the existing help popup. The names are: "Open data", "Attribution required", "Personal use only", "User-supplied data". The classes appear in the engine's order. The desktop does not sort or merge them.
- Why: the line tells the person which values they may not pass on, for example in a screenshot. It changes no value (D557).
- Alternative: a longer sentence, such as "These figures are for your own use." That states a legal reading in the desktop's words, and the engine's help term owns that reading.

#### D627. When the line is absent

- **Recommended:** no line when `document` is empty, when the document has not loaded, when a lookup failed, and on a screen with no provider data. An older stored document that has no `license_classes` shows no line. The desktop never guesses a class from a provider's name.
- Why: a missing line must not say "Open data" by default. D557 already says that a screen with no provider data shows no line.

#### D628. Several documents on one screen

- **Recommended:** the line shows the union of the classes on the screen, in the engine's order. For the comparison, the union covers every cell. The desktop ignores `parts`.
- Why: D557 asks for one line per screen. A per-part mark would put a mark on almost every price cell (D557, alternative b).

### C. Sources (PT9)

#### D629. Name the source of a rate or of SEC data

- **Recommended:** the comparison shows the names of the data sources that the engine serves in `providers`, as a second sentence of the same line: "Sources: Bank of Canada, SEC EDGAR." The names come from the engine, never from desktop text (project rule: derive from `provider_id`). The desktop checks run details and ticker details for a converted price or a filing figure with no source named next to it, and adds the name there only where the engine's own text leaves it out. The pull request lists each screen that the check covered and what it found.
- Why: the Bank of Canada's terms require the source to be named, and the desktop's own texts do not name it today. `providers` is new in `0.2.0a15`, so the comparison's `Sources` sentence depends on #117 (see D633).
- Alternative: no `Sources` sentence, and only a check. Then the person sees the terms and not the source that the terms belong to.

### D. Tests, versions and order

#### D630. Tests

- **Recommended:**
  - Vitest unit tests for the function that merges classes into the line: empty, one class, several classes in the engine's order, a cell union, a missing field.
  - Mocked browser tests (Chromium and WebKit) for each screen in D624: the line shows with the expected text, each class opens its help term, the line is absent for a screen with no provider data, and the line stays in place while the content loads.
  - One real-engine test against the pinned engine's sample: run details for a saved run show "Personal use only" for the engine's default price source. It asserts the class names and never a value.
  - Fixtures use synthetic numbers only (AGENTS.md section 3 on provider values).
- Alternative: mocked tests only. A change of the engine's class names would then pass the tests.

#### D631. The check on the project owner's PC

- **Recommended:** no PC check. The change has no Rust, installer or service part. The Package run's artifact is not needed. The pull request text lists the screens and the expected line for a reviewer to open in the browser sandbox (`pnpm sandbox`). The Mac checks stay in issue #85 only if the build adds a macOS-specific behaviour, which it does not.
- Alternative: one short Windows check. It costs the project owner a manual step for a text line that CI covers.

#### D632. Plan records in the first commit

- **Recommended:** the first commit of GUI.7f changes only plan documents:
  - GUI.7 slice plan: GUI.7e becomes Complete 2026-12-19 (desktop PR #116, merged on that date); GUI.7f becomes In progress with its branch `feat/gui-7f-data-terms` (the table's rule keeps at most one `Next` row, and GUI.7c stays Planned); the GUI.7f section gets its branch name and a link to Appendix J, which records this list; and the intro line "The approved decisions ... in Appendix F" gains Appendix J for D624 to D633.
  - The v0.1 implementation plan changes only if its GUI.7 scope line stops being true.
- Why: GUI.7e's row still says "In progress" on `main`. The sequence-table check orders rows by status and dates.
- Note on the status word: the owner's instruction was "7e Complete, 7f Next". The unit starts at once after the first commit, so the build marks 7f "In progress" in the same change. If the owner wants the list approved first and the build later, the first commit marks 7f "Next" instead. The recommendation is "Next" at approval and "In progress" when the code starts, in two commits of the same pull request.

#### D633. Order and what the build depends on

- **Recommended:** GUI.7f is built after pull request #119 merges (#117 has merged), and it starts from `main` after it.
  - **#117** (adopt engine `0.2.0a15`) changes `src-tauri/engine-pin.json`, `src/api/schema.ts`, the clients, and the test fixtures. GUI.7f reads types from `schema.ts` and needs `providers` (D629). Building on the old schema would conflict on every shared file.
  - **#119** (Overview screen) is stacked on #117. It changes `RefreshCompareView.vue`, `src/locales/en.json`, `src/api/labelTerms.ts` and one line of the same slice plan. GUI.7f changes the same compare view, the same locale file and the same plan. A parallel build means a merge conflict in each.
  - The pin moves to `0.2.0a15` through #117. GUI.7f adds `license_classes` to the required features and does not move the pin.
  - GUI.7c (Settings Engine panel) does not depend on GUI.7f and does not wait for it. It needs only the engine release that carries issue #423, which `0.2.0a15` has, so the two units can run in either order after #117 and #119.
- Alternative: build now on `main` and rebase later. The rebase conflicts in `schema.ts` (a generated file), the locale file and the plan, and the first commit's plan edit would collide with #119's.

### If all recommendations are approved

One pull request on `feat/gui-7f-data-terms`, started after #117 and #119 merge. Two plan commits first (D632), then the code, the tests (D630) and CI on all three systems. No engine change, no new dependency, no pin change.

## Appendix K — Build choices of GUI.7f 2026-12-21

The build checked the approved list against `main` at `265bca1` and corrects it here. Appendix J stays as approved.

#### Corrections to the approved list

- **The run details screen reads the run overview.** D624 says that no screen reads the run overview document. The run details screen reads it, with the full document, from `GET /v1/runs/{analysis_run_id}/overview`. The line on that screen shows the classes of both documents together (D628).
- **A Rust change exists.** D557 adds `license_classes` to the features that the desktop requires, and that list is `REQUIRED_FEATURES` in `src-tauri/src/service.rs`. D631 says the change has no Rust part. The change is one entry in that list, with a Rust unit test, and the engine `0.2.0a15` already has the feature. D631's decision stands: no check on the project owner's PC, because CI runs the Rust steps on all three systems and the line itself is text.
- **Order and dependencies.** Pull requests #117, #119 and #121 have merged. Pull request #123 (GUI.7c) merged first and added `idle_stop` to the same `REQUIRED_FEATURES` list. This unit's branch merged `main` and keeps both entries.
- **The status words.** GUI.7g is Complete 2026-12-20 (desktop PR #117), which the first commit records, because its row was left at In progress.

#### Build choices

- **One line component.** `DataTermsLine.vue` takes the classes already merged by `mergeLicenseClasses` (`src/composables/dataTerms.ts`), which keeps the engine's order and drops a class it does not know (D627). The label "Data terms:" opens the engine term `license-class`, and each class opens its own term (D626).
- **Ticker details.** The line sits in the body of the details panel, under the profile lines. It shows the profile's classes and the company details' classes together (D628). The company details section tells the body its classes when they load. A run's identity serves no classes, so the section for a run's identity shows none; the run details screen shows that run's classes.
- **Comparison.** The line sits under the title row. It shows the classes of every cell and, after them, "Sources:" with the name of each provider that its runs used (D629). The names come from `GET /v1/info`; an id with no name shows as the id.
- **The Overview screen.** D624 leaves the Overview screen to the build. The screen shows watchlists, refresh outcomes and counts, and no value that a provider supplied, so it shows no line.
- **Required feature.** `license_classes` joins `REQUIRED_FEATURES` in `src-tauri/src/service.rs`. The pin stays at `0.2.0a15`.
- **PT9 check.** The desktop's own texts name no rate or filing figure. A converted price shows the engine's text, which names its source. The comparison now names its sources through the engine's `providers`, and no other screen shows a rate or an SEC figure of its own.
- **Real-engine test.** D630 recommends a real-engine test of a saved run's line. The engine's shipped sample holds no Yahoo data since the sample change (engine PT11), so a run in it has no personal-use class to assert, and no engine is installed where the build runs. The mocked browser tests cover each screen. A real-engine test is left to the first sample that holds provider data.
- **Fixtures.** The help fixture gains the five license terms. The run document fixture gains `license_classes`, which the engine always serves. The tests use no provider values.
