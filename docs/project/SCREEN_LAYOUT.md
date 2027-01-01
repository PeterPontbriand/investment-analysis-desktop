# Screen layout standard

How every screen of the application is laid out, so a person knows where to look for each kind of information. It applies to this application and is the reference for the other applications of the suite. The project owner set it on 2026-12-05.

## At a glance

A screen has up to five parts, always in this order from the top:

| Order | Part | What it holds | Appearance |
| :--- | :--- | :--- | :--- |
| 1 | Title row | The title, and the icon buttons for actions on what the title names | Title on the left, buttons on the right, one line; the buttons wrap under the title in a narrow window |
| 2 | Notifications | Something that just happened or needs attention | One tinted block with an accent bar, directly under the title row |
| 3 | Summary strip | Always-true facts about the thing the title names | One plain line, with outcome pills where they help; no block |
| 4 | Details | The less important facts about the thing | Behind a Details button in the title row, in the details panel |
| 5 | Content | Tables, forms and text | Each in a panel, a little lighter than the page |

The crumb trail is above the title row.

## What goes where

Ask one question: would this still be true tomorrow, and does it describe the thing the title names?

- If yes, it is a summary or a detail. The facts a person needs at a glance (counts, outcomes) are the summary strip. The rest (when the thing was created, how many entries it has) are details.
- If it reports something that just happened or needs a response, it is a notification: the result of an action ("Added 2 entries."), a warning for an entry, a failure, or a state that is running now (a refresh's progress, the progress of adding entries).

A state that is a notification while it lasts becomes a summary when it ends. The refresh progress screen shows its counts and outcome pills in the notification block while the refresh runs, and as the summary strip once it has ended. A summary never says a fact twice: when every entry finished, the outcome pills already add up to the entries, so the summary is the pills alone and the counts line appears only when some entries did not finish. The refresh comparison follows the same rule: its run count is shown only when the outcome pills do not add up to it. A failure, the entries that were not started, and the provider check stay notifications.

## Parts of the standard in the code

- Notifications use the `NoticeGroup` component. It is a live region unless another live region already announces the same text (`announce` off). Several messages share one block, one message to a line.
- Panels use the `panel` class from `src/styles/base.css` and the `--color-panel` token. A table, a form or a section is one panel.
- The title row uses the `heading-row` class. The title is as tall as the icon buttons (`--control-size`).
- Actions on the title are `IconButton`s: a symbol, with the full text as the accessible name and as a tooltip on hover and keyboard focus. A button whose meaning a symbol cannot carry, and any button inside a dialog or form, keeps its text.
- Details open in the one details panel (`useDetailsPanel`), from a Details button in the title row.
- A table's headers sort its rows where sorting means something. A header that is also a glossary term keeps its popup and gets a separate arrow button for sorting (`SortButton`). Sorting only orders what the engine sent.
- A field's glossary mark sits on the same line as its label (`label-line`).

## Header forms

A form that a person opens when needed, such as a filter or a name, opens from an icon button in the title row. It slides down over the content, so nothing under it moves (project owner, 2027-01-01, for all applications of the suite). `HeaderPanel` draws it; the title row and the panel sit together in an element with the `header-anchor` class.

- The same button and Escape close it. The button sets `aria-expanded`.
- A press outside closes a filter only. A form with an action and Cancel stays, so a stray press loses no typed values.
- With reduced motion, the panel shows and hides without the slide.
- One header panel is open at a time.
- A filter shows no separate button that removes it. Its button is highlighted while a filter is on.
- A form that is a screen's main content, such as Analyze, stays on the screen.
- A list that can be grouped has a "Group by" button that opens mutually exclusive choices. It is not a switch between two groupings.

## Rules

- A button, not a link, takes the person to another screen from below a panel, for example "Show all refreshes". Links stay for the names and times inside a table or text.
- Do not show a notification as plain text, and do not show a summary in the notification block. The two look different so they are never confused.
- A screen shows no notification block when it has no notification.
- A panel's title sits inside the panel, at its top (project owner, 2026-12-31, for all applications of the suite). `PanelSection` draws the panel, the title and the section's name together. A table is its own panel (`TableScroll`); inside a `PanelSection` it draws no panel of its own. A panel never sits inside another panel. A heading inside a panel is only a subheading of that panel's content, and a panel with a second heading is better split into two panels.
- A screen shows at most one notification block. Progress, results and warnings that are on screen together go in the same block, one after another.
- Progress that the engine cannot report (a request in flight) uses a moving bar, never a percentage. A count of steps the application itself knows, such as the strategy being added, may be shown exactly.
- Keep every piece of text in the message catalog, and keep animations off for people who ask for reduced motion.
