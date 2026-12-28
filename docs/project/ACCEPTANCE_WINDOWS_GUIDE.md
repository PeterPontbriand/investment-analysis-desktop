# Windows test guide

Thank you for testing Investment Analysis Desktop. This test takes about 20 minutes. You install the app as a new user does, try its main screens, and write down what you see.

Everything you need is in the folder **Acceptance check** on the desktop:

- this guide;
- **Test results**, the document where you write your answers;
- the installer, `Investment-Analysis-Suite-Installer-windows-x86_64-setup.exe`;
- **Pictures**, an empty folder for pictures of anything that looks wrong.

You need an internet connection. You do not need an account on any website.

## Before you start

1. If Windows or another program shows a welcome screen, close it or skip it. It is not part of this test.
2. Open **Test results**. Keep it open next to this guide. After each part, write Pass or Fail in it, and what you saw. Press Ctrl+S to save it.
3. To take a picture, press Windows+Shift+S and select an area. Select the message that appears, then save the picture in the folder **Pictures**.

If a step fails, write down what you saw and go on with the next step. If you cannot go on, stop there and say so in **Test results**.

## Part 1: open the installer

1. In the folder **Acceptance check**, open `Investment-Analysis-Suite-Installer-windows-x86_64-setup.exe`.
2. Windows may show a blue window with the title "Windows protected your PC", because the installer is not signed yet. Write down whether you see it. If you do, select **More info**, then **Run anyway**.
3. Finish the setup program. Open **Investment Analysis Suite Installer** from the Start menu.

**Pass** if the installer opens and lists **Investment Analysis Engine** and **Investment Analysis Desktop**. Write down the version that it shows for each.

## Part 2: install the apps

1. Next to **Investment Analysis Engine**, tick **Start the Engine when I sign in to this computer**, then select **Install**. Wait for "The Engine is installed".
2. Next to **Investment Analysis Desktop**, select **Install**. Wait for "The Desktop app is installed".
3. Open **Investment Analysis Desktop** from the Start menu.
4. The app asks for a name and an email address. The U.S. Securities and Exchange Commission (SEC) requires them from everyone who downloads its data. Type your own name and email address, and save.

**Pass** if the app opens and does not say that the Engine is missing.

## Part 3: try the sample

1. On **Getting started**, select **Open sample workspace**.
2. Open **Try it** in the sidebar and follow its steps.
3. Select **Back to my workspace**.

**Pass** if the words are clear and every step works.

## Part 4: analyze two companies

1. Go to **Watchlists**. Select **New watchlist**, type `Acceptance`, select **Create**, and open it.
2. Select **Add entries**. Type `AAPL`, choose **Momentum**, and select **Add**. Do the same with `NTR.TO`.
3. Select **Refresh now**. Wait until both entries are finished.
4. Select **View run** next to each result. Read the concise view and the detailed view.
5. Open **Overview**.

**Pass** if both companies show a result, no screen is blank, and the numbers and words make sense to you.

## Part 5: type a wrong ticker

1. Go back to the `Acceptance` watchlist. Select **Add entries**, type `ZZZZ9`, choose **Momentum**, and select **Add**.
2. Write down the words that the app shows.

**Pass** if the app says in plain words that it does not know the ticker, and you can go on using it.

## Part 6: stop and start the Engine

1. Go to **Settings**, then **Engine settings**, then **Engine status and controls**.
2. Select **Stop the Engine**. The Engine stops at once. The app asks you first only if a refresh is running or waiting.
3. Select **Start the Engine**. Check that the start time is new.
4. Select **Make a diagnostic report**, then **Show the file**. Open the file.

**Pass** if the app says that the Engine stopped, the Engine starts again, and the report opens.

## Part 7: remove the app and install it again

1. Close Investment Analysis Desktop. Open **Investment Analysis Suite Installer** from the Start menu.
2. Next to **Investment Analysis Desktop**, select **Remove** and confirm. Wait for "The Desktop app is removed".
3. Select **Install** next to it again, and open the app.

**Pass** if the `Acceptance` watchlist is still there.

## Part 8: read the help

1. In the app, open **Help**, then open the user guide from it.
2. In the installer, select **Read the documentation**.

**Pass** if the help pages and the documentation website show text.

## Finish

1. In **Test results**, write down anything else that looked wrong, read badly or felt slow, even if it is small.
2. Save **Test results** and close it.
3. Open the Start menu, select your user picture, and select **Sign out**. Do not only lock the screen.
4. Tell the person who gave you this test that you are done. They collect your results from this PC.
