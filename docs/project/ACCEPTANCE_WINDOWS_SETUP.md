# Prepare the Windows check

This document is for the person who prepares and closes the Windows part of the [release acceptance](RELEASE_ACCEPTANCE.md) check. The tester does not need it. The tester follows the [Windows test guide](ACCEPTANCE_WINDOWS_GUIDE.md) in a new Windows user, and finds everything on that user's desktop.

## Step 1: read the CI result (3 minutes)

1. Open the run of the `Acceptance` workflow that the round's issue links. If the issue links no run, [start the workflow](RELEASE_ACCEPTANCE.md#starting-the-workflow).
2. Read the summary table of the `Windows` job. Every line must say Pass. Copy each result into the CI column of the issue.
3. Download the artifact `acceptance-windows` with the PowerShell command that the issue gives for it. The command uses `gh run download`, because the browser can crash on an artifact download. Open the `screenshots` folder in the download and look at each picture for a blank screen, cut-off text, a raw error or an odd layout.
4. If a line says Fail, write it in the issue and stop. A failed run needs a fix and a new release candidate.

## Step 2: prepare the test user (3 minutes)

The script [`prepare-windows-check.ps1`](../../tools/acceptance/prepare-windows-check.ps1) does the following:

- It makes the standard local user `acceptance-test`, which has no password.
- It puts the folder **Acceptance check** on the desktop, with the published suite installer, the test guide, the results document and an empty folder for pictures. The test user can change the files in it.
- It checks the installer against its checksum, and marks it as downloaded from the internet, so that Windows can show the warning that a user sees.
- It turns off the first-use pages of Edge and the privacy questions of Windows. Windows and other programs can still show other welcome screens.

1. In your own account, right-click the Start button and choose **Terminal (Admin)**.
2. Run these commands:

```powershell
$script = "$env:TEMP\prepare-windows-check.ps1"
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/main/tools/acceptance/prepare-windows-check.ps1 -OutFile $script
powershell -ExecutionPolicy Bypass -File $script
```

3. Wait for the line that starts with "Ready".
4. Press Windows+L. Choose the user `acceptance-test` and sign in. The first sign-in takes a few minutes. Give the PC to the tester, who opens the folder **Acceptance check** and then **Windows test guide**.

## Step 3: collect the results and clean up (2 minutes)

1. Sign in as yourself and open **Terminal (Admin)**.
2. Run these commands:

```powershell
$script = "$env:TEMP\prepare-windows-check.ps1"
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/PeterPontbriand/investment-analysis-desktop/main/tools/acceptance/prepare-windows-check.ps1 -OutFile $script
powershell -ExecutionPolicy Bypass -File $script -Remove
```

The script first copies the results and the pictures to the folder **Acceptance results** in your Documents, and prints the path. It then signs the test user out, and deletes the user with its files, the folder **Acceptance check**, and the settings that the script made. If Windows still holds a file, the script says so. Restart the PC and run the same commands again.

## Step 4: record the results (3 minutes)

1. Copy each result into the "Your PC" column of the round's issue. The parts of the guide match the items of the [checklist](RELEASE_ACCEPTANCE.md#the-checklist) like this:

| Part of the test guide | Checklist item |
| :--- | :--- |
| 1 | 1 |
| 2 | 2 |
| 3 | 3 |
| 4 | 4 |
| 5 | 5 |
| 6 | 6 |
| 7 | 8 |
| 8 | 9 |

2. For every Fail, open an issue in the [desktop issues](https://github.com/PeterPontbriand/investment-analysis-desktop/issues) with what the tester saw. A failure has an issue before the round closes.
3. Parts 6 to 8 are in the guide until CI covers items 6, 8 and 9. The pull request that adds such a CI check removes the part from the guide, from the results document and from the table above.
4. When the Mac round is due (once for each release series), send the Mac tester the [Mac test guide](MAC_TEST_GUIDE.pdf). The release's test build also carries it as an attached file.
