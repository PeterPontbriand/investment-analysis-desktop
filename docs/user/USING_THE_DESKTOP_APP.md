# Using the Desktop app

This guide explains each screen of Investment Analysis Desktop (the Desktop app): what you can do there and what it shows. The Desktop app explains the results of its analysis. It does not recommend buying or selling anything.

The Investment Analysis Engine (the Engine) does the analysis. It is a separate program in the same suite. The Desktop app asks the Engine for results and shows them. Select an underlined word anywhere in the app to read what it means. For the ideas behind the analysis, read the [Beginner Guide](help:documents/beginner-guide).

## Getting started

The first time the Desktop app starts, it asks for your [SEC identity](help:terms/sec-identity). This is your name and an email address. The SEC asks every program that reads its company filings to say who is asking. After that, the app opens **Getting started**.

**Getting started** lists the screens and what each one is for. It also offers the sample workspace, which lets you try the app with example data first. Read [The sample and Try it](help:desktop-guide#the-sample-and-try-it) before you start.

The sidebar on the left holds the main screens: **Overview**, **Analyze a ticker**, **Watchlists**, **Refreshes**, **Saved runs** and **Settings**. **Help** and **About** are there too. On the screens that explain themselves, a **Learn more** link opens the matching section of this guide.

## Watchlists

A [watchlist](help:terms/watchlist) is a list of [entries](help:terms/entry) that you analyze together. Each entry is a [ticker](help:terms/ticker) with one analysis strategy and, if you want, an "As of" date. Use a watchlist to run the same analysis again whenever you like.

- Select **New watchlist**, type a name and select **Create**.
- Open a watchlist to see its entries, its latest data and its refreshes.
- Select **Add entries**, type one or more tickers, choose one or more strategies and select **Add**. Each ticker is checked with its data source, so this can take a while.
- Select **Rename** to change the name, or **Remove** next to an entry to take it out. Removing offers choices: one entry, every entry for a ticker, or every entry for a strategy.
- Select **Delete this watchlist** to delete the watchlist and its entries. Your saved results stay.

Leave "As of" empty to use the latest data. A date makes the analysis use only what was known on that date.

## Analyze a ticker

Use **Analyze a ticker** to analyze one company without a watchlist. Enter the ticker, choose one or more [analysis strategies](help:terms/analysis-strategy) and select **Analyze**. Each result is saved as a [saved run](help:terms/analysis-run) that you can read as soon as it finishes.

To analyze several tickers together, build a watchlist instead.

## Refreshes

A [refresh](help:terms/refresh) runs every entry of a watchlist again with the latest data. Each entry produces one saved run.

- Open a watchlist and select **Refresh now** to start one.
- Select **Show progress** to follow a refresh while it runs. It shows how many entries have finished and the result of each.
- Stopping a refresh lets the entries being analyzed now finish and be saved. The others are not started.
- The **Refreshes** screen lists every refresh. Select **Open comparison** to see the results of one refresh side by side.
- Select **Schedule** on a watchlist to refresh it on chosen days and a time of day. A scheduled refresh runs while the computer is on and you are signed in to it, even when the app is closed. When the computer is off at the scheduled time, the refresh runs once when it is on again, if it is less than 24 hours late. Otherwise that refresh is skipped. Select **Save schedule** to keep a schedule or **Remove schedule** to end it.

Only one refresh runs at a time. Some actions, such as restoring a backup, wait until it ends.

## Overview

**Overview** is the first screen after the first start. It answers one question: did anything go wrong while I was away?

- **Recent refreshes** lists the latest refreshes with their outcomes and who started each one: you, a schedule or another program. Select **Show all refreshes** for the full list.
- **Watchlists to check** lists the watchlists whose latest refresh did not go as planned, and says why. Reasons include a refresh that was stopped, failed or interrupted, a scheduled refresh that did not run, and entries that failed, had an unexpected problem or were not started.

An "unavailable" or "not applicable" result is a valid outcome, not a fault. The Desktop app does not treat it as a problem.

## Saved runs and comparisons

**Saved runs** lists every saved analysis. Filter the list by ticker, strategy or outcome, and select **Clear filters** to start again. The "Saved by" column says whether a refresh or a direct analysis made the run.

Select **View run** to open one run. It shows what the strategy found, why, and the data behind it. Terms in the result are underlined: select one to read its meaning.

A comparison (from **Open comparison** on a refresh) shows one row for each ticker and the outcome of each run in that refresh. It helps you see which companies changed.

## Your data and backups

The Desktop app keeps your watchlists, saved runs and refreshed data on your computer. Settings has a **Your data** section for looking after them.

- A newer version of the Desktop app can need a one-time update of your saved data. A screen then says so. The app makes a backup first and then makes the update. Nothing is lost.
- Select **Make a backup now** at any time. Backups stay on the same computer as your data. They protect against mistakes and failed updates. They do not protect against a lost or damaged disk.
- Select **Restore** to return all your data to how it was when you made a backup. The app makes a backup of your current data first. Anything added since is lost.
- Select **Delete** to delete a backup. Your current data does not change.
- Select **Remove all my data** to remove everything the app keeps for you. You cannot undo this. Your backups stay unless you also choose to delete them.

## Settings

**Settings** holds the choices that you make once and rarely change. It has two groups: **Desktop settings** and **Engine settings**.

**Desktop settings** change only how the Desktop app looks.

- **Appearance**: the **Theme** choice. Choose **Use the system setting**, **Light** or **Dark**.

**Engine settings** change what the Engine does and keeps for you.

- **SEC identity**: your name and email address, as described in [Getting started](help:desktop-guide#getting-started). Strategies that read company filings need it. Without it, those analyses fail.
- **Sample workspace**: opens the sample, as described in [The sample and Try it](help:desktop-guide#the-sample-and-try-it).
- **Your data**: backups and removal, as described in [Your data and backups](help:desktop-guide#your-data-and-backups).
- **Engine status and controls**: shows the Engine's version, when it started, whether a refresh is running or waiting, the next scheduled refresh and the latest error. This panel shows only when the Engine keeps running after the app closes. There you can choose **Start the Engine when I log in**, **Restart the Engine** or **Stop the Engine**. A restart or a stop while a refresh runs or waits asks you first, because the running refresh is then recorded as interrupted and the waiting refreshes do not start. Scheduled refreshes do not run while the Engine is stopped. **Make a diagnostic report** saves a file on your computer. The app does not send it anywhere. Attach it to a problem report. **Connected applications** lists the other programs that use the Engine. For each one you can **Change permissions** or **Remove** it.

## The sample and Try it

The sample is a workspace of example watchlists and saved runs for well-known companies. It comes with the app, so opening it needs no setup, no internet and no SEC identity.

- Select **Open sample workspace** on **Getting started** or in **Settings**.
- The sample is a snapshot, so its figures are not today's.
- A banner on every screen says that you are in the sample. Anything you add there is not permanent and does not change your real data.
- Select **Back to my workspace** to return to your own data. The app discards what you added to the sample.

The **Try it** guide in the sidebar walks through six steps in the sample. The first four need nothing set up. The last two add an entry and refresh it, so they need an SEC identity and the internet.
