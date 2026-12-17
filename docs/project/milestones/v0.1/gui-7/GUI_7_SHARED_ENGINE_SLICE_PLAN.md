# GUI.7 — Shared engine slice plan

## At a glance

- **What this plan covers:** the move of the desktop onto the engine service that the engine shares with other applications: the shared engine folder, the client token, the minimum engine version, closing the application, schedules, and an Engine section in Settings.
- **What this plan excludes:** changes to the engine's API, which the engine's [SVC plan](https://github.com/PeterPontbriand/investment-analysis-engine/blob/main/docs/project/milestones/v0.2/service/SVC_CONTRACT_AND_SLICE_PLAN.md) owns; the MCP adapter's token until the engine's MCP decisions exist; and the Overview screen, which GUI.5j owns.
- **Rules:** [AGENTS.md](../../../../../AGENTS.md) and the [v0.1 implementation plan](../IMPLEMENTATION_PLAN.md) govern this work. The approved decisions D525 to D544 are in [Appendix A](#appendix-a--approved-decisions-2026-12-12).

## Sequence and status

| Unit | Scope | Status | Completed |
| :--- | :--- | :--- | :--- |
| GUI.7a | [Connect to the engine service](#gui7a-connect-to-the-engine-service) | Complete | 2026-12-13 |
| GUI.7b | [Schedules](#gui7b-schedules) | In progress | |
| GUI.7c | [The Engine section in Settings](#gui7c-the-engine-section-in-settings) | Planned | |
| GUI.7d | [The MCP adapter's token](#gui7d-the-mcp-adapters-token) | Planned | |

The units run in the table's order. GUI.7a and GUI.7b build on engine `0.2.0a13` (D544). GUI.7c waits for the engine release that closes [IAN issue 423](https://github.com/PeterPontbriand/investment-analysis-engine/issues/423). GUI.7d waits for the engine's MCP decision list.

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
- **Decision:** a Settings panel "Engine" with the status, the start at login switch, the diagnostic report, Restart and Stop, and the connected applications (D536 to D539).
- **Scope:** the panel and its tests. It needs the engine release that closes [IAN issue 423](https://github.com/PeterPontbriand/investment-analysis-engine/issues/423).
- **Branch:** set when the unit starts.
- **Detail:** ⚠ no slice plan yet.

### GUI.7d: The MCP adapter's token

- **Problem:** the engine's MCP adapter needs a token, and the desktop may be where the person gets it.
- **Decision:** waits for the engine's MCP decision list (D525).
- **Scope:** set by that decision list.
- **Branch:** set when the unit starts.
- **Detail:** ⚠ no slice plan yet.

## Scope limits

- The desktop changes no engine behaviour. Each gap goes to the engine as an issue.
- Development builds, `IAD_IAN_PATH`, `pnpm sandbox` and the real-engine tests keep the child `ian serve` and never touch the computer's real service (D526).
- No new dependency, Tauri capability or permission in GUI.7a or GUI.7b. GUI.7c adds the opener plugin's reveal permission (D537).

## Acceptance criteria

- A release build installed over an earlier build starts the engine service, and the earlier engine folder in the application's data is gone (D528, D543).
- The first start of the application does not change the start at login (D546).
- A refresh goes on after the application closes, and closing asks nothing (D534).
- An older running engine is replaced only after its refresh ends, or at Update now (D530).
- A refused token is replaced with a new registration, and the old client is removed (D532).
- Every request carries `IAN-Client: desktop/<application version>` (D533).
- Removing the application on Windows leaves a running engine service running, and leaves its start at login as it was (D546).
- The schedule dialog saves the days, the time and the time zone that the engine then serves, shows the engine's next refresh in local time, and removes the schedule after a confirmation (D540).
- The watchlists list shows each watchlist's next scheduled refresh (D540).
- A sample workspace shows no schedule button and no list column, only the line that schedules run only in the person's own data (D541).
- A scheduled refresh runs while the application is closed (D543, checked on the project owner's PC).

## Engine gaps

The engine issues that GUI.7 found (D544):

| Gap | Engine issue | Needed by |
| :--- | :--- | :--- |
| G1: a documented shared runtime folder and `ian service uninstall` | [IAN issue 421](https://github.com/PeterPontbriand/investment-analysis-engine/issues/421) | Removing the runtime at uninstall (D542) |
| G2: a stop that waits for no refresh | [IAN issue 422](https://github.com/PeterPontbriand/investment-analysis-engine/issues/422) | A safer update (D530) and Restart and Stop (D538) |
| G3: a help term for each permission | [IAN issue 423](https://github.com/PeterPontbriand/investment-analysis-engine/issues/423) | GUI.7c (D539) |
| G4: help terms for a refresh's origin | [IAN issue 424](https://github.com/PeterPontbriand/investment-analysis-engine/issues/424) | The Overview (GUI.5j) |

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

- **Recommended:** (D546 removed the stop and the disable: the uninstaller leaves the service alone.) The Windows uninstaller runs `ian service stop` and `ian service disable` from the runtime, so no engine starts at login after the desktop is gone. It keeps the runtime and every piece of data. Removing the runtime waits for the engine's `ian service uninstall` (G1). The macOS and Linux packages have no uninstaller; GUI.5e documents the commands. This changes the NSIS configuration in GUI.7a.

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
