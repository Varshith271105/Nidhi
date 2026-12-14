<p align="center">
  <img src="docs/logo.svg" width="800" alt="Nidhi: your money, kept safe on this phone">
</p>

# Nidhi

A private, offline money manager for Android. Track what you earn, spend and save, plan your bills,
and turn good habits into rewards. No account, no internet permission, no ads.

<p>
  <img src="docs/screenshots/daily.jpg" width="240" alt="Daily view with savings jars">
  <img src="docs/screenshots/stats-pie.jpg" width="240" alt="Spending by category">
  <img src="docs/screenshots/add-expense.jpg" width="240" alt="Adding an expense">
</p>

*All screenshots use made-up sample data.*

## Features

### Money tracking
- Income, expense, saving and transfer entries, with date, time, account, category and note
- One-tap suggestions for amounts and notes you use often, and bookmarks for repeat entries
- Daily, calendar, monthly, total and note views, with search and filters
- Cash, bank and card accounts with assets, liabilities and balance
- Your own categories, with colour icons or any emoji
- Budgets, and your choice of currency symbol

| Accounts | Categories and icons | Settings |
|---|---|---|
| <img src="docs/screenshots/accounts.jpg" width="240"> | <img src="docs/screenshots/icons.jpg" width="240"> | <img src="docs/screenshots/more.jpg" width="240"> |

### Visualisations
- Pie, bars, blocks, trend, stacked, income against expense, and calendar charts
- Weekly, monthly, yearly or custom periods, grouped the way you choose
- Insights on where you can cut back
- Save or share any chart as an image

| Pie | Stacked |
|---|---|
| <img src="docs/screenshots/stats-pie.jpg" width="240"> | <img src="docs/screenshots/stats-stacked.jpg" width="240"> |

### Monthly recap
Your month as a short story: what you spent, your top categories, your calm days and what you put away.
You can share it from the last slide.

| Top categories | Calm days |
|---|---|
| <img src="docs/screenshots/recap-top.jpg" width="240"> | <img src="docs/screenshots/recap-calm.jpg" width="240"> |

### Savings jars, rewards and unlocking
- Create a jar for a goal and watch it fill, with milestones along its own road
- A **calm day** is a day you open the app and spend nothing
- Every 3 calm days in a row earn 15 gold coins, and every 7 earn 100
- Weekly challenges, XP and levels
- 100 coins unlock the next collectible bot; there are 36, each drawn in code
- Every 4th bot opens the **treasure box**: money you set aside to spend with no guilt

| Jar milestones | Rewards |
|---|---|
| <img src="docs/screenshots/jar-road.jpg" width="240"> | <img src="docs/screenshots/rewards.jpg" width="240"> |

The bots, coins and the 3D journey road are drawn in code with [three.js](https://threejs.org) (MIT, see `app/three-LICENSE.txt`). After changing `web3d/`, rebuild with `node web3d/build.mjs <folder-with-node_modules>`, then redraw the bot pictures with `node web3d/stills.mjs`.

### Bills, tasks and reminders
- Recurring bills and subscriptions: tap **Paid** to record the expense and move to the next date
- To-do tasks with due dates
- A nightly "did you track today?" reminder, bill and task reminders, and a month-end recap notice

| Planner | Reminders |
|---|---|
| <img src="docs/screenshots/planner.jpg" width="240"> | <img src="docs/screenshots/reminders.jpg" width="240"> |

### Auto-capture (optional)
Nidhi can read payment notifications from your bank or UPI app and prepare draft entries.
Nothing is added until you approve it, and OTPs, passwords and chat apps are ignored.

<img src="docs/screenshots/auto-capture.jpg" width="240" alt="Drafts waiting for approval">

### Your data
- Back up to a file and restore it
- Import from Excel or CSV, with a template
- Download reports as Excel, PDF or CSV
- A recycle bin that keeps erased data for 30 days

## Privacy and security
- The app has **no internet permission**, so it cannot send your data anywhere
- Optional PIN lock, stored as a salted hash, with a wait after repeated wrong tries
- Android cloud backup is turned off
- A strict content security policy, and text from imported or restored files is never run as code

Limits to know: the PIN locks the screen but does not encrypt the data, and backup files are not encrypted,
so keep them private.

## Build it
Plain HTML, CSS and JavaScript in a small Java wrapper for Android. No frameworks and no Gradle.

You need a JDK and the Android SDK packages `platforms;android-36` and `build-tools;36.0.0`.
[INSTALL.md](INSTALL.md) walks through it.

```powershell
.\build-apk.ps1           # full app: dist\Nidhi.apk
.\build-apk.ps1 -Share    # without Auto-capture: dist\Nidhi-share.apk
```

Preview in a browser with `node serve.js`, then open http://localhost:5317.
Run the tests with `node --test tests/*.test.js`.

| Folder | Contents |
|---|---|
| `app/` | The app (HTML, CSS, JavaScript) |
| `android/` | The Android wrapper: notifications, reminders, sharing |
| `web3d/` | Source of the 3D bots and journey road |
| `tests/` | Unit tests |
| `docs/` | Screenshots |
| `site/` | Promotional website: `node site/build.mjs` writes it to `dist/site/` |

The signing key is created in `keys/` on your first build. Back it up and never publish it:
updates must be signed with the same key.
