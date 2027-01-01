# Release acceptance

This list is the clean-machine check that every desktop release candidate passes before a release. It follows decisions D689 to D693 in [Appendix Q of the GUI.5 plan](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-q-2026-12-22-decisions-for-gui5e), as changed by decisions RA1 to RA10 of 2026-12-26 (CI on clean runners) and by decision [D698](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#d698-windows-checks-use-a-prepared-test-user) of 2026-12-27 (a prepared Windows test user). The check runs through the suite installer, so it tests what a user gets.

## Platform tiers

- **Supported:** a person has tested the platform on a real machine for this release series, and CI passes. Windows and Linux are supported.
- **Preview:** CI passes on a clean runner, and no person has tested the platform. The project fixes problems that users report, but it does not promise that the platform works. macOS is a preview.

A platform is a preview until a person completes one Mac round. That round moves it to supported. A Mac round is optional, and a release never waits for it (decision MP10 of 2026-12-28). The Mac test guide stays as it is and is not rebuilt for each release. The macOS items that CI cannot check are in [issue 85](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/85), which gets no new items. When CI covers an item, that item moves out of the "Mac tester" column.

## How the check is split

A machine does the work that a machine can do. A person does only what needs a person.

| Who | What they check | Time for each release candidate |
| :--- | :--- | :--- |
| CI | The `Acceptance` workflow of the suite repository runs on a clean Windows and Ubuntu runner. A run adds a macOS runner only when asked (its `with_macos` input), and the macOS job never fails the run. It installs through the published installer and checks the items marked CI in the table below. | About 20 minutes, with no hands. |
| The Windows tester | A short look on a real Windows PC, in a new local Windows user, with the [Windows test guide](ACCEPTANCE_WINDOWS_GUIDE.md). It covers the wording that a machine cannot judge. The project owner prepares the user and collects the results with [Prepare the Windows check](ACCEPTANCE_WINDOWS_SETUP.md). | About 20 minutes, plus about 10 minutes to prepare and close. |
| The Mac tester (optional) | The items that need a Mac and a person, with the fillable [Mac test guide](MAC_TEST_GUIDE.pdf). Without this round, macOS stays a preview. | About 25 minutes, once for each release series. |

Linux has no manual round. The Ubuntu runner covers it. A manual Linux look is added only for a release that changes code specific to Linux, for example the menu entry or the AppImage behavior.

The Windows look uses a new local user on a real PC. A script makes that user and puts every file that the tester needs on its desktop (D698). A virtual machine is not used while this works.

Windows Sandbox is not used, because its WebView2 Runtime was faulty in an earlier round. The case "no WebView2 Runtime" is checked by CI.

## How a round works

1. Make one issue for the release candidate, titled "Acceptance of `<version>`", for example "Acceptance of 1.0.0-rc.3". Copy the table below into it.
2. Record the engine version, the desktop version and the suite installer version at the top of the issue. The desktop and the Engine of the release candidate must be the pair that will ship.
3. Start the `Acceptance` workflow on the release candidate (see [Starting the workflow](#starting-the-workflow)). Link the run in the issue. Copy its Pass or Fail for each item into the CI column.
4. The project owner prepares the test user, and the Windows tester follows the Windows test guide. The project owner then copies the tester's results into the "Your PC" column. The tester does not use GitHub.
5. The Mac tester is optional. When a Mac tester takes part, they run once for each release series, after CI has passed, and fill the "Mac tester" column. Without one, write "preview, CI only" in that column.
6. A round passes when every item of the supported platforms passes and CI passes on Windows and Ubuntu (macOS CI is advisory and is not waited for), or when the project owner rules a failure non-blocking and the failure has its own issue. A failure that is not fixed has an issue before the round closes.
7. A fix makes a new release candidate. CI runs again in full, because it takes no hands. The people re-run only the items that the fix touches.

The Mac tester runs a later release candidate only when the fix touches code specific to macOS.

## Starting the workflow

The workflow is named `Acceptance` and is the file `.github/workflows/acceptance.yaml` in the [suite repository](https://github.com/PeterPontbriand/investment-analysis-suite). Start it from the repository's Actions tab: choose **Acceptance**, then **Run workflow**. It has three jobs, `Windows`, `Ubuntu` and `macOS`. Each job writes a table of Pass and Fail results into the run's summary page, so the link to the run is the link to give. Give a run in which all three jobs ran in one attempt. A re-run of a single job replaces the run page's artifact list with the artifacts of that attempt only, so the other jobs' artifacts disappear from the page. Start a new run instead. Each job also uploads one artifact, `acceptance-windows`, `acceptance-ubuntu` or `acceptance-macos`, with the folders `screenshots` and `logs`. The `macOS` job installs, launches and checks that the Engine answers, and takes a screenshot.

A network step that fails will be run once more before it counts as a failure, because the SEC or Yahoo can be down for a short time. This applies from the step that adds network checks.

## What CI covers today

Step 1 of the workflow is live. Each job checks that the download page file and its checksum are right, that the installer installs and opens, that the Engine installs through the installer and its service runs, that the Desktop installs through the installer and shows its window, and that the Engine still runs after that. That covers item 1 (without the first-run wording) and item 2. On Windows and Ubuntu it also types the SEC identity into the Desktop, opens and leaves the sample workspace, shows a watchlist with `AAPL` and `NTR.TO` after a refresh, opens the Overview and the saved runs, adds the unknown ticker `ZZZZ9`, stops the Engine and checks that the Desktop says so and starts it again, and stops and starts the Engine in the suite installer and saves its diagnostic file. It opens Help and the Desktop guide, and refreshes with the data providers out of reach. That covers items 3 to 6 and 9 without the judgment of the words. The update check covers item 7. After it, CI removes the Desktop app through the installer, installs it again, checks that the watchlists are kept and shown, and checks the documentation website (items 8 and 9). The artifact also holds `results.json` and `summary.md`.

CI checks every item except those that need a person: the wording of items 3 to 5, which the Windows tester judges with the [Windows test guide](ACCEPTANCE_WINDOWS_GUIDE.md). A cell that says "Planned" is not yet a CI check. These items are not repeated on macOS. When a later step of the workflow adds a check, this document and the guides change in the same pull request as the workflow.

## The checklist

Each item names who checks it. Write Pass, Fail or n/a. A Fail has an issue before the round closes.

| # | Item | What to check | CI | Your PC | Mac tester |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Download and open the suite installer | Download it from the [download page](https://peterpontbriand.github.io/investment-analysis-suite/) and open it. The installer lists the Engine and the desktop. The first-run warning of the system (SmartScreen on Windows, Open Anyway on macOS) is worded as the release notes say. | Download, open and list | SmartScreen wording on Windows | The warning and Open Anyway on macOS |
| 2 | Install the Engine and the desktop | Use the suite installer. Open the desktop. It finds the Engine, and the Engine's service runs. | Yes: Engine, service, Desktop and window | Yes, in the short look | n/a |
| 3 | SEC identity and the sample | Enter a name and an email address when the desktop asks. Open the sample workspace and follow the Try it guide to its end. | Yes: identity saved, sample opens and closes | The Try it guide reads well | n/a |
| 4 | A representative analysis | Make a watchlist with one US ticker and one linked `.TO` ticker. Run a refresh. Save a run. Open its concise view and its detailed view. Open the Overview. Look up a price. | Yes: refresh, watchlist, Overview and saved run screens show results without a problem message | Yes, in the short look | n/a |
| 5 | Failures | Turn off the network during a refresh. Add an unknown ticker. Each time, the desktop says what happened in plain words, and it does not show a blank screen or a raw error. | Unknown ticker, and a refresh with the data providers out of reach: no problem message or raw error text, and the words are recorded | The words are plain | n/a |
| 6 | Recovery | Stop the Engine, and the desktop reports it and starts it again. In the Suite Manager, stop and start the Engine, then save the diagnostic file. | Yes: both apps | n/a | n/a |
| 7 | Update | Install the previous desktop release first. Add a watchlist. Update to the release candidate with the suite installer. The data and the watchlists are unchanged. The first release candidate has no earlier release: write "n/a, first release". | Yes: previous release to this one, name and watchlist kept | n/a | n/a |
| 8 | Remove and install again | Remove the desktop with the suite installer, then install it again. The data is kept. | Yes: CI removes the Desktop app through the installer, installs it again, and checks that the watchlists are kept and shown | n/a | n/a |
| 9 | Help and documentation | The Help screen, the user guide and the documentation website open. | Yes: the Help screen and the Desktop guide show text, and the documentation website answers | n/a | n/a |
| 10 | Engine start at login (macOS) | After a restart and login, the Engine's service is running. | n/a | n/a | Yes |
| 11 | Quit and focus items of [issue 85](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/85) (macOS) | Dock Quit while a refresh runs. Dock Quit when idle. F1 after a clicked checkbox. | n/a | n/a | Yes |
| 12 | Suite installer update (macOS) | The suite installer updates itself, as the suite installer's Mac check says. | n/a | n/a | Yes |
| 13 | No WebView2 Runtime (Windows) | On a Windows machine without the WebView2 Runtime, the installer shows its message and does not fail. | Yes: the job `Windows without WebView2` removes the runtime, runs setup, and checks that the runtime is back and the installer opens | n/a | n/a |

Item 13 is checked by the `Windows without WebView2` job of the `Acceptance` workflow, in every run. The job removes the runtime from the runner with its own uninstaller, runs the suite installer's setup, and checks that setup puts the runtime back and that the installed installer opens its window. If a runner image ever stops allowing the removal, the first check of that job fails with the reason, and the Windows tester checks item 13 by hand for a release that changes the installer's WebView2 code.

## What each person does not repeat

- The Windows tester does not install the previous release or cut the network. Stopping the Engine and removing the app are in the guide only until CI covers items 6 and 8.
- The Mac tester does not make a watchlist, run a refresh or read the documentation. CI does these on a macOS runner.
- The guides give the exact tickers to type. Each tester types their own name and email address as the SEC identity.

## Result

Close the round's issue with one line: "Passed", or "Failed" with the list of the failed items and their issues. When the project owner rules a failure non-blocking, the issue says so and names the ruling.

Windows signing does not block `1.0.0`. The project owner decided on 2026-12-23 that the desktop and the suite installer `1.0.0` ship unsigned on Windows, and that signing comes in a later release ([D684](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#d684-the-exit-if-signpath-refuses-or-does-not-answer)). Item 1 of each Windows round therefore records the SmartScreen warning that the release notes describe.
