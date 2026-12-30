# Using the Desktop app

This guide explains each screen of Investment Analysis Desktop (the Desktop app): what you can do there and what it shows. The Desktop app explains the results of its analysis. It does not recommend buying or selling anything.

The Investment Analysis Engine (the Engine) does the analysis. It is a separate program in the same suite. The Desktop app asks the Engine for results and shows them. Select an underlined word anywhere in the app to read what it means. For the ideas behind the analysis, read the [Beginner Guide](help:documents/beginner-guide).

## Getting started

The first time the Desktop app starts, it asks for your [SEC identity](help:terms/sec-identity). This is your name and an email address. The SEC asks every program that reads its company filings to say who is asking. To set it later in **Settings**, select **Skip for now**. After that, the app opens **Getting started**.

**Getting started** lists the screens and what each one is for. It also offers the sample workspace, which lets you try the app with example data first. To explore the sample first, read [The sample and Try it](help:desktop-guide#the-sample-and-try-it).

The sidebar on the left holds the main screens: **Overview**, **Analyze a ticker**, **Watchlists**, **Refreshes**, **Saved runs** and **Settings**. **Getting started**, **Help** and **About** are there too. On each main screen, a **Learn more** link opens the matching section of this guide. When you follow a link, the line that starts with **Back to:** at the top of the screen lists where you came from. Select a name in it to return there.

Some buttons show only a symbol. Point at one, or move to it with the Tab key, to read its name. This guide uses those names.

## Watchlists

A [watchlist](help:terms/watchlist) is a list of [entries](help:terms/entry) that you analyze together. Each entry is a [ticker](help:terms/ticker) with one analysis strategy and, if you want, an "As of" date. Use a watchlist to run the same analysis again whenever you like.

For how the Engine keeps watchlists, saved runs and refreshes, read the Engine guide [Watchlists, runs and refreshes](help:documents/watchlists-runs-and-refreshes).

- Select **New watchlist**, type a name and select **Create**.
- Select a watchlist's name to open it. The screen lists its entries, then its refreshes.
- Select **Add entries**, type one or more tickers, choose one or more strategies and select **Add**. Each ticker is checked with its data source, so this can take a while.
- When the Engine offers prices, the **Price** column shows the current price of each entry that has no "As of" date, and the closing price on or before that date for an entry that has one. A price is never converted to another currency. Select **Update prices** to ask for the current prices again.
- Select **Rename** to change the watchlist's name.
- Select **Remove** next to an entry to take it out. When other entries share its ticker or its strategy, you can choose to remove those entries too.
- Select **Delete** at the top of the watchlist to delete the watchlist and its entries. Its saved runs stay.

Leave "As of" empty to use the latest data. A date makes the analysis use only what was known on that date.

## Analyze a ticker

Use **Analyze a ticker** to analyze one company without a watchlist. Enter the ticker, choose one or more [analysis strategies](help:terms/analysis-strategy) and select **Analyze**. Each result is saved as a [saved run](help:terms/analysis-run) that you can read as soon as it finishes.

To analyze several tickers together, build a watchlist instead.

## Refreshes

A [refresh](help:terms/refresh) runs every entry of a watchlist again with the latest data. Each entry produces one saved run.

- Open a watchlist and select **Refresh now** to start one. The progress screen then shows how many entries have finished and the result of each. Select **View run** next to a result to open its saved run.
- Select **Stop refresh** on the progress screen to stop a refresh. This lets the entries being analyzed now finish and be saved. The others are not started.
- When a refresh has finished, select **Open comparison** on the progress screen to see its results side by side.
- The **Refreshes** screen lists every refresh. Select the time of a refresh to open its comparison.
- Select **Schedule** on a watchlist in your own workspace to refresh it on chosen days and a time of day. A scheduled refresh runs while the computer is on and you are signed in to it, even when the app is closed. When the computer is off at the scheduled time, the refresh runs once when it is on again, if it is less than 24 hours late. Otherwise that refresh is skipped. Select **Save** to keep a schedule or **Remove schedule** to end it.

Only one refresh runs at a time. While one runs, **Refresh now** is off, and **Show progress** beside it opens the running refresh. You cannot restore a backup or open the sample while a refresh runs.

## Overview

The app opens **Overview** each time it starts, except the first time. It answers one question: did anything go wrong while I was away?

- **Watchlists to check** lists the watchlists whose latest refresh did not go as planned, and says why. Reasons include a refresh that was stopped, failed or interrupted, a scheduled refresh that did not run, and entries that failed, had an unexpected problem or were not started.
- **Recent refreshes** lists the latest refreshes with their outcomes and what started each one, for example this app or a schedule. Select **Show all refreshes** for the full list.

An "unavailable" or "not applicable" result is a valid outcome, not a fault. It does not put a watchlist on this list.

## Saved runs and comparisons

**Saved runs** lists every saved analysis. Filter the list by ticker, strategy or outcome, and select the **Clear filters** icon beside the **Filters** heading to start again. The "Saved by" column says whether a refresh or a direct analysis made the run.

Select the time in the "Completed" column to open a run. It shows what the strategy found, why, and the data behind it. Terms in the result are underlined: select one to read its meaning.

A comparison shows the results of one refresh. It has one row for each ticker and a group of columns for each strategy, so you can compare the companies. Select a column's heading to sort by it, and select it again to reverse the order. To open a comparison, select the time of a refresh on the **Refreshes** screen.

## Your data and backups

The Desktop app keeps your watchlists, saved runs and refreshed data on your computer. **Settings** has a **Your data** section for looking after them. To use it, first leave the sample if it is open.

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
- **Your data**: backups and removal, as described in [Your data and backups](help:desktop-guide#your-data-and-backups). For where the Engine stores your data and how backups work, read the Engine guide [Your data and backups](help:documents/your-data-and-backups).
- **Engine status and controls**: shows the Engine's version, when it started, whether a refresh is running or waiting, the next scheduled refresh and the latest error. This panel shows only when the Engine keeps running after the app closes. There you can choose **Start the Engine when I log in**, **Restart the Engine** or **Stop the Engine**. A restart or a stop while a refresh runs or waits asks you first, because the running refresh is then recorded as interrupted and the waiting refreshes do not start. Scheduled refreshes do not run while the Engine is stopped. **Make a diagnostic report** saves a file on your computer. The app does not send it anywhere. Attach it to a problem report. **Connected applications** lists the programs that use the Engine, including this app. For each of the others you can select **Change permissions** or **Remove**.

## The sample and Try it

The sample is a workspace of example watchlists and saved runs for well-known companies. It comes with the app, so opening it needs no setup, no Internet and no SEC identity.

- Select **Open sample workspace** on **Getting started** or in **Settings**.
- The sample is a snapshot, so its figures are not today's.
- A banner on every screen says that you are in the sample. Anything you add there is not permanent and does not change your real data.
- Select **Back to my workspace** to return to your own data. The app discards what you added to the sample.

While the sample is open, the **Try it** guide in the sidebar opens a list of steps beside the screen you are on. The steps stay open until you select **Close steps**. The first four need nothing set up. Then the list has you check your Internet connection and set your SEC identity, because the last two steps add an entry and refresh it.
