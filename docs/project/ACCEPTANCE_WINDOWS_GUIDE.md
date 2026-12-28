# Windows check guide

This guide is for the project owner. It is the manual part of the [release acceptance](RELEASE_ACCEPTANCE.md) check on a real Windows PC. It takes about 15 minutes for each release candidate, plus about 4 minutes for the interim step 5 until CI covers it. CI does the install and launch items on a clean runner now, and the update, failure, recovery and removal items when its later steps exist, so this guide covers only what a person must judge: the first-run warning, the plain words of the messages, and whether the desktop looks and feels right.

Nothing needs to be installed before you start. A script puts the installer and this guide on the desktop of the test user, so that user does not have to download anything.

## Facts used below

- Download page: `https://peterpontbriand.github.io/investment-analysis-suite/`
- SEC identity to type when the desktop asks: name `Peter Pontbriand`, email `peter.pontbriand@gmail.com`.
- US ticker: `AAPL`. Linked Canadian ticker: `NTR.TO`. Strategy: Momentum.
- Unknown ticker for the failure check: `ZZZZ9`.
- The issue "Acceptance of `<version>`" holds the result table. The coordinator gives its link with the release candidate.

## Step 1: read the CI result (3 minutes)

1. Open the run of the `Acceptance` workflow that the issue links. If the issue links no run, open `https://github.com/PeterPontbriand/investment-analysis-suite/actions/workflows/acceptance.yaml`, select **Run workflow**, select the green **Run workflow** button, and open the new run when it appears. The `Windows` job takes about 2 minutes.
2. Read the summary table of the `Windows` job. Every line must say Pass. Copy each line's result into the CI column of the issue.
3. Download the artifact `acceptance-windows` from the run, open its `screenshots` folder, and look at each picture for anything that looks wrong: a blank screen, cut-off text, a raw error, an odd layout.
4. If a line says Fail, write it in the issue and stop. The next step starts only after CI passes, because a failed run needs a fix and a new release candidate.

## Step 2: prepare the test user (3 minutes)

A new local user starts clean, so nothing from an earlier round is on it. The script [`prepare-windows-check.ps1`](../../tools/acceptance/prepare-windows-check.ps1) makes the user `acceptance-test`. It downloads the published suite installer, checks its checksum, and marks it as downloaded from the internet, so that Windows shows the warning that a user sees. It also turns off the first-use pages of Edge and the privacy questions of Windows. Windows can still show other welcome screens.

1. In your own account, right-click the Start button and choose **Terminal (Admin)**.
2. Run these commands:

```powershell
$script = "$env:TEMP\prepare-windows-check.ps1"
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/main/tools/acceptance/prepare-windows-check.ps1 -OutFile $script
powershell -ExecutionPolicy Bypass -File $script
```

3. Wait for the line that starts with "Ready".
4. Press Win+L. Choose the user `acceptance-test` at the lower left and sign in. It has no password. The first sign-in takes a few minutes.
5. Open the folder **Acceptance check** on the desktop. Open **Windows check guide** in it, and do the rest of this guide as that user.

## Step 3: install (4 minutes) — items 1 and 2

1. Open the folder **Acceptance check** on the desktop. CI has already checked the download from the download page.
2. Open the file `Investment-Analysis-Suite-Installer-windows-x86_64-setup.exe` in it.
3. Windows shows "Windows protected your PC". Write down exactly what it shows in the "Your PC" column of item 1. It must match the SmartScreen warning that the release notes describe. Select **More info**, then **Run anyway**.
4. Finish the setup program, then open **Investment Analysis Suite Installer** from the Start menu. It lists **Investment Analysis Engine** and **Investment Analysis Desktop**.
5. Next to **Investment Analysis Engine**, tick **Start the Engine when I sign in to this computer**, then select **Install**. Wait for "The Engine is installed".
6. Next to **Investment Analysis Desktop**, select **Install**. Wait for "The Desktop app is installed".
7. Open **Investment Analysis Desktop** from the Start menu. When it asks for your SEC identity, type the name and email address given above and save.
8. Item 2 passes when the desktop opens and does not say that the Engine is missing.

## Step 4: look at the desktop (5 minutes) — items 3, 4 and 5

1. On **Getting started**, select **Open sample workspace**. Open the **Try it** guide in the sidebar and read its steps. Item 3 passes when the guide's words are clear and its steps work. Select **Back to my workspace**.
2. Go to **Watchlists**. Select **New watchlist**, type `Acceptance`, select **Create**, and open it.
3. Select **Add entries**. Type `AAPL`, choose **Momentum**, select **Add**. Repeat with `NTR.TO`.
4. Select **Refresh now**. Wait until both entries are finished.
5. Select **View run** next to each result. Read the concise view and the detailed view. Open **Overview**. Item 4 passes when `NTR.TO` shows its result without an error, no screen is blank, and the numbers and words make sense to you.
6. Select **Add entries**, type `ZZZZ9`, choose **Momentum**, select **Add**. The desktop says that the ticker is not known. Write the words down in the issue. Item 5 passes when the words are plain, with no raw error text, and the app stays usable.
7. Write anything else that looks wrong, reads badly or feels slow in the issue, even if small.

## Step 5: interim steps, until CI covers them (4 minutes) — items 6, 8 and 9

Do this step while the `Planned` cells in the [checklist](RELEASE_ACCEPTANCE.md#the-checklist) for items 6, 8 and 9 are not yet CI checks. Remove this step in the pull request that adds those CI checks.

1. Item 6: go to **Settings**, then **Engine settings**, then **Engine status and controls**. Select **Stop the Engine** and confirm. The desktop reports that the Engine stopped. Select **Start the Engine**. The status shows a new start time. Select **Make a diagnostic report** and open the report.
2. Item 8: close the desktop. Open **Investment Analysis Suite Installer** from the Start menu. Next to **Investment Analysis Desktop**, select **Remove** and confirm. Wait for "The Desktop app is removed". Select **Install** next to the desktop again and open it. The `Acceptance` watchlist is still there.
3. Item 9: in the desktop, open **Help**, open the user guide from it, and check that the pages show text. In the installer, select **Read the documentation**. The documentation website opens in the browser and shows a page.

Item 7 (update) is not part of this guide. See the checklist for how it is recorded.

## Step 6: clean up (1 minute)

1. Sign out of `acceptance-test`, and sign in as yourself.
2. Open **Terminal (Admin)**, as in step 2, and run these commands. They delete the test user with its files, the folder **Acceptance check**, and the settings that the script made:

```powershell
$script = "$env:TEMP\prepare-windows-check.ps1"
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/main/tools/acceptance/prepare-windows-check.ps1 -OutFile $script
powershell -ExecutionPolicy Bypass -File $script -Remove
```

## After the guide

1. Fill the "Your PC" column of the issue with Pass or Fail for items 1 to 5 (and 6, 8 and 9 while step 5 applies), and write what you saw where a step says so.
2. For every Fail, open an issue in the [desktop issues](https://github.com/PeterPontbriand/investment-analysis-desktop/issues) with what you saw, and tell the coordinator the number. A failure has an issue before the round closes.
3. When the Mac round is due (once for each release series), send the Mac tester the [Mac test guide](MAC_TEST_GUIDE.pdf). The release's test build also carries it as an attached file.
