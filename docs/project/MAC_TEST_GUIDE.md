# Mac test guide

A step-by-step test of the Investment Analysis Desktop application on a Mac, for someone who has never seen the project. You need no programming tools. It takes about 45 minutes, most of it waiting. At the end you send back a short report and a few screenshots (see [What to send back](#what-to-send-back)).

The application is a desktop program for looking at investment-analysis results. The version you test is a test build: it is not signed with an Apple developer certificate yet, so your Mac will warn you before opening it. That is expected, and one of the things being tested.

Nothing here changes anything outside the application's own folders, and you can remove it all at the end ([Clean up](#clean-up)).

## What you need

- A Mac with macOS 13.5 (Ventura) or newer. To check: Apple menu (top left) > About This Mac.
- An internet connection that is not behind a work VPN that blocks downloads. The application downloads about 100 MB the first time it starts.
- About 2 GB of free disk space.
- The disk image file you were sent. There are two kinds, and you need the one for your Mac. To find out which: Apple menu > About This Mac. If it says **Chip: Apple M1** (or M2, M3, M4, and so on), you need the file whose name ends in `aarch64.dmg`. If it says **Processor: Intel**, you need the file whose name ends in `x64.dmg`. If you were sent only one, use it and tell the sender which chip your Mac has.

## Part 1: Install

1. Double-click the `.dmg` file in your Downloads folder. A window opens showing the application's icon and an `Applications` folder.
2. Drag the application icon onto the `Applications` folder in that window. Wait for the copy to finish.
3. Close the window, and eject the disk image: in Finder's sidebar, click the small eject symbol next to "Investment Analysis Desktop".

**Write down:** did the window look as described? Any error?

## Part 2: Open it for the first time (the warning)

An unsigned application is stopped by macOS the first time. Do this:

1. Open Finder > Applications and double-click `Investment Analysis Desktop`.
2. macOS shows a message that the application "cannot be opened" or "could not be verified". **Take a screenshot of this message** (press Shift + Command + 4, then Space, then click the message window). Click `Done` or `OK`.
3. Open Apple menu > System Settings > Privacy & Security. Scroll down to the Security section. You see a line saying `"Investment Analysis Desktop" was blocked to protect your Mac` with a button `Open Anyway`. Click `Open Anyway`, enter your Mac password or use Touch ID if asked, then click `Open Anyway` again in the next message.
4. The application opens.

If there is no `Open Anyway` button (macOS 13 and 14 sometimes skip it), instead hold the Control key, click the application in Finder, choose `Open`, and click `Open` in the message.

If that also fails, open the Terminal application (press Command + Space, type `Terminal`, press Return), paste this line, press Return, and then repeat step 1:

```
xattr -dr com.apple.quarantine "/Applications/Investment Analysis Desktop.app"
```

**Write down:** which of these ways worked, and your macOS version (Apple menu > About This Mac).

## Part 3: The first start (the engine setup)

The first time it opens, the application installs its analysis engine. You should see:

1. A screen titled `Setting up the analysis engine`, saying that the first start needs an internet connection and can take a few minutes.
2. A list of four steps (`Check the internet connection`, `Prepare what the engine runs on`, `Install the analysis engine`, `Check that it starts`), each marked `waiting`, `in progress` or `done`.
3. After a few minutes the screen disappears and the application's normal start screen appears.

Do this:

1. Take a screenshot of the setup screen while a step is `in progress`.
2. Note the clock time when the setup screen appeared and when the normal screen appeared.
3. Do not click anything while it works.

If the screen instead says `The analysis engine could not be set up`, take a screenshot, note which message it shows, click `Try again` once, and note what happens. If it fails twice, go to [What to send back](#what-to-send-back) and include the Terminal output described in Part 7.

**Write down:** how long the setup took, and whether it ended on the normal screen.

## Part 4: Start a long task (needed for the quit test)

The quit test needs the application to be busy. You create a list of companies and ask the application to refresh it.

1. In the application's left sidebar, click `Watchlists`.
2. Click `New watchlist`. In the `Name` field type `Mac Test` and click `Create`.
3. Click `Add entries`.
4. In the `Tickers` field type exactly this (one line, with commas):

   ```
   KO, MSFT, AAPL, SPY, JNJ, PG, XOM, WMT, IBM, INTC, CSCO, PFE, MRK, CVX, VZ, T, HD, MCD, NKE, DIS, BA, CAT, GE, F
   ```

5. Tick the `Momentum` checkbox only, and click `Add`. The screen says `Added 24 entries.`
6. Click `Refresh now`. A screen titled `Refreshing Mac Test` opens, with a line like `3 of 24 entries finished` that counts up.

If the refresh finishes before you can do Part 5 (the screen says `Refresh of Mac Test finished`), click `Watchlists`, open `Mac Test`, and click `Refresh now` again. If it still finishes within about 20 seconds each time, write that down and continue with Part 5 anyway, trying to quit as soon as the refresh starts.

## Part 5: Quitting while it is busy (the main test)

While a refresh is running, the application should ask before it quits: `A refresh is running. Entries that have not finished will not be saved. Close anyway?` with two buttons, `Keep open` and `Close anyway`. Test each way of quitting. Start a new refresh (Part 4, step 6) before each one.

**5a. Keyboard.** While the refresh runs, press Command + Q.
- Expected: the question appears; the application stays open.
- Click `Keep open`. The refresh goes on.

**5b. Menu.** While the refresh runs, click `Investment Analysis Desktop` in the menu bar at the top of the screen and choose `Quit Investment Analysis Desktop`.
- Expected: the same question appears.
- Click `Keep open`.

**5c. The red close button.** Click the red circle at the top left of the application window.
- Expected: the same question appears.
- Click `Keep open`.

**5d. The Dock.** Right-click (or Control-click) the application's icon in the Dock and choose `Quit`.
- Expected: the same question. It is possible that the application instead quits at once without asking: that is useful to know, so write down exactly what happened.
- If the question appears, click `Keep open`.

**5e. Really quit.** Press Command + Q again, and this time click `Close anyway`.
- Expected: the application closes within a few seconds.
- Then open Terminal and paste this line, press Return:

  ```
  ps aux | grep -i "[a]nalysis" | grep -v grep
  ```

  Expected: nothing is printed (no engine program is left running). If a line is printed, copy it for the report.

**5f. When nothing is running.** Open the application again. With no refresh running, press Command + Q.
- Expected: it quits at once without asking.

**5g. (Optional) Logging out.** Only do this if you do not mind logging out. Start a refresh, then choose Apple menu > `Log Out`. Do not click anything in the application. Write down whether the application asked a question, or just closed, and log back in. Then open Terminal and run the same `ps aux` line as 5e; copy any output.

## Part 6: The F1 key

1. Open the application, click `Watchlists`, open `Mac Test`, click `Add entries`.
2. Click a strategy checkbox (for example `Momentum`) so it has the keyboard focus.
3. Press the F1 key. If your Mac's function keys are set to special features, press fn + F1.
- Expected: a panel opens with the explanation of that strategy's term. No macOS help window or system dialog appears.
4. Press the Escape key. Expected: the panel closes and the checkbox has the focus again.

**Write down:** what appeared when you pressed F1.

## Part 7: Only if something went wrong at the start

If the setup screen failed (Part 3), run the application from Terminal so its messages are visible. Quit the application first, then paste this line in Terminal and press Return:

```
"/Applications/Investment Analysis Desktop.app/Contents/MacOS/investment-analysis-desktop" 2>&1 | head -100
```

Wait until the application shows the same failure, then copy everything Terminal printed (select it with the mouse, Command + C) into the report. These lines contain no personal information beyond your Mac's user name in file paths; you may replace it with `USER`.

## Clean up

To return the Mac to how it was:

1. Quit the application. Drag `Investment Analysis Desktop` from Applications to the Trash.
2. In Terminal paste these two lines, pressing Return after each:

   ```
   rm -rf ~/Library/Application\ Support/io.github.peterpontbriand.investment-analysis-desktop
   rm -rf ~/Library/WebKit/io.github.peterpontbriand.investment-analysis-desktop ~/Library/Caches/io.github.peterpontbriand.investment-analysis-desktop
   ```

3. If the tester is asked to repeat Part 3 (a fresh first start), do the same clean up first, then Parts 1 to 3 again.

## What to send back

Send one message to the person who gave you the file, with:

1. The filled-in report below, as plain text.
2. The screenshots: the first warning (Part 2), the setup screen in progress (Part 3), and the question dialog (Part 5a). Add a screenshot of anything that looked wrong.
3. Any Terminal output you were asked to copy.

```
Mac: model and year:
Chip (Apple M-something, or Intel):
macOS version:
File used (the .dmg name):

Part 1 install: worked / problem:
Part 2 first open: which way worked:
Part 3 setup: time it took (minutes):  ended on the normal screen: yes / no
Part 3 failure message, if any:
Part 5a Command+Q asked the question: yes / no
Part 5b menu Quit asked the question: yes / no
Part 5c red button asked the question: yes / no
Part 5d Dock Quit: asked / quit without asking / other (describe):
Part 5e Close anyway: application closed: yes / no   leftover engine lines: none / copied below
Part 5f Quit with nothing running: quit at once: yes / no
Part 5g logging out (if done):
Part 6 F1 key: what appeared:
Anything else that looked wrong or confusing:
```

Thank you.
