# Release acceptance

This list is the clean-machine check that every desktop release candidate passes before a release. It follows decisions D689 to D693 in [Appendix Q of the GUI.5 plan](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#appendix-q-2026-12-22-decisions-for-gui5e). The check runs through the suite installer, so it tests what a user gets.

## How a round works

1. Make one issue for the release candidate, titled "Acceptance of `<version>`", for example "Acceptance of 1.0.0-rc.1". Copy the table below into it.
2. Prepare one clean machine for each platform (see [Clean machines](#clean-machines)). A machine is clean when it has no suite installer, no Engine and no desktop installed.
3. On the clean machine, run every item of the platform's column. Write Pass or Fail beside it, and write what the system showed where the item says so.
4. A round passes when every item passes, or when the project owner rules a failure non-blocking and the failure has its own issue. A failure that is not fixed has an issue before the round closes.
5. A fix makes a new release candidate. The new round re-runs only the items that the fix touches, plus items 1, 2 and 7.

Windows and Linux run once for each release candidate, run by the project owner. macOS runs one round, on `1.0.0-rc.2`, run by the Mac tester with the fillable [Mac test guide](MAC_TEST_GUIDE.pdf). A later release candidate gets a Mac re-check only for fixes that touch code specific to macOS. The Mac round also covers the items of [issue 85](https://github.com/PeterPontbriand/investment-analysis-desktop/issues/85) and the suite installer's Mac check.

Record the engine version, the desktop version and the suite installer version at the top of the issue. The desktop and the Engine of the release candidate must be the pair that will ship.

## Clean machines

| Platform | Machine | Reset before each round |
| :--- | :--- | :--- |
| Windows | Windows Sandbox. On Windows Home, which has no Sandbox, a new local Windows user account. | Close the Sandbox, or delete the test user, so nothing from an earlier round stays. |
| Linux | An Ubuntu Desktop LTS virtual machine. | Restore the snapshot taken right after the operating system install and its updates. |
| macOS | A new macOS user account on the tester's Mac. | Delete the test account after the round, with its folder. |

Linux virtual machine setup, done once:

1. Install a virtual machine program that the project owner already uses.
2. Install the current Ubuntu Desktop LTS release in a virtual machine with at least 4 GB of memory and 30 GB of disk, and run all updates.
3. Check that the machine reaches the internet and the project's download page.
4. Take a snapshot and name it "clean". Restore it before each round.

## The checklist

Each item has a column for each platform. Write Pass, Fail or n/a. The Windows and Linux columns are filled by the project owner, the macOS column by the Mac tester.

| # | Item | What to check | Windows | Linux | macOS |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Download and open the suite installer | Download it from the [download page](https://peterpontbriand.github.io/investment-analysis-suite/) and open it. Write down what the system shows: SmartScreen on Windows, Open Anyway on macOS, the executable bit on Linux. | | | |
| 2 | Install the Engine and the desktop | Use the suite installer. Open the desktop. It finds the Engine, and the Engine's service runs. | | | |
| 3 | SEC identity and the sample | Enter a name and an email address when the desktop asks. Open the sample workspace and follow the Try it guide to its end. | | | |
| 4 | A representative analysis | Make a watchlist with one US ticker and one linked `.TO` ticker. Run a refresh. Save a run. Open its concise view and its detailed view. Open the Overview. Look up a price. | | | |
| 5 | Failures | Turn off the network during a refresh. Add an unknown ticker. Each time, the desktop says what happened in plain words, and it does not show a blank screen or a raw error. | | | |
| 6 | Recovery | Stop the Engine (in the Engine panel, or with `ian service stop`). The desktop reports that it stopped, and starts it again. Make the diagnostic report in the Engine panel and open it. | | | |
| 7 | Update | Install the previous desktop release first. Add a watchlist. Update to the release candidate with the suite installer. The data and the watchlists are unchanged. Round 1 (`1.0.0-rc.1`) has no earlier desktop release, so write "n/a, first release"; the first round that runs this item is the one for `1.0.0-rc.2`. | | | |
| 8 | Remove and install again | Remove the desktop with the suite installer, then install it again. The data is kept. "Remove everything" keeps the data, as the suite installer says. | | | |
| 9 | Help and documentation | The Help screen, the user guide and the documentation website open. | | | |
| 10 | Engine start at login (macOS) | After a restart and login, the Engine's service is running. This item is the engine item of issue 85. | n/a | n/a | |
| 11 | Quit and focus items of issue 85 (macOS) | Dock Quit while a refresh runs. Dock Quit when idle. F1 after a clicked checkbox. | n/a | n/a | |
| 12 | Suite installer update (macOS) | The suite installer updates itself, as the suite installer's Mac check says. | n/a | n/a | |

## Result

Close the round's issue with one line: "Passed", or "Failed" with the list of the failed items and their issues. When the project owner rules a failure non-blocking, the issue says so and names the ruling.

Windows signing does not block `1.0.0`. The project owner decided on 2026-12-23 that the desktop and the suite installer `1.0.0` ship unsigned on Windows, and that signing comes in a later release ([D684](milestones/v0.1/gui-5/GUI_5_FIRST_RUN_AND_INSTALLER_SLICE_PLAN.md#d684-the-exit-if-signpath-refuses-or-does-not-answer)). Item 1 of each Windows round therefore records the SmartScreen warning that the release notes describe.
