# The real console today (browse of 29 Nov 2026)

What the shipped console shows, screen by screen, so a concept redesigns the real thing. Names here are examples.

## Frame, on every page

- Header, one line: product name `CI Runners Shared Pool`; pool status `✓ 1 of 1 machine online`; `✓ live updates`; at the right a `Commands  Ctrl+K` button and the user button.
- Area menu, a text row under the header: Overview, Setup, Pool, Doctor, Analytics, Settings, Help. The current one has a pink underline.
- Page title (large, bold) and one lead sentence under it ("What runs, what waits and why. Nothing to configure here.").
- Sub-page row under the lead, same style as the area menu: see the menu in `src/data.ts` (`nav`).
- Sections are bordered panes with the title set into the top border line, like a terminal box, with a small number before the title (`¹Queue plan 7`) and each pane border in its own accent colour.
- A key-hint bar fixed at the bottom of the window: `/ search   Enter open   ? keys   j / k Move`.
- One primary button per page, bottom right, solid green (`Add a machine`, `Review the first change`).
- Black page, near-black panes, monospace everywhere, colours of the Dracula family (pink, cyan, green, yellow, purple, red).
- Phone: header wraps to three lines, the area menu becomes one `Menu: Overview` button, tiles go two by two, panes stack.

## Screens

- **Overview `/`**: four count tiles (Running, Starting, Queued, No runner fits); two savings tiles (Minutes saved today, Money saved today); pane "Best next change" (one sentence, one link to Analytics); one card per machine (CPU and memory bars in blocks, link to Pool > Machines); pane "Next to start" (three jobs with state, link to Queue Analysis); pane "Routing labels" (chips); pane "Jobs over time" (a wide chart, one row per job slot of each machine plus a waiting row, with scroll buttons and "Show as table").
- **Setup > Summary**: setup steps as a facts list; pool name with rename.
- **Setup > Machines**: search box, state chips (Online, Finishing jobs, Not taking jobs), table (Machine, System, Pool, Load budget, State), one "pool size" card per machine with bars and "Change the pool size"; primary "Add a machine".
- **Machine (setup) `/setup/machines/:id`**: nine sections on one very long page (about six screens tall): Facts, Uptime (a 50-row table), Service, When it works, Backends, Budget and slots, Disk, Pool size, Remove crsp.
- **Setup > Runners**: filters, select-all, table (Name, Type, Size, System, State, Current job, Managed, Action), grouped by machine. Runner detail: Runner, Dependencies.
- **Setup > Images and caches**: its own tab row (Images, Caches, Registry, Downloads).
- **Setup > Size and backends**: tables Size classes, Backends, Machines, Demand.
- **Setup > Pool setup**: four tiles (Machines, Runners, GitHub App, Repositories); a note; repositories as tick lists in two panes ("Using the pool 7", "Not using the pool 1") with a sticky action row (Add a repository, Turn on, Turn off); pane GitHub App (three facts); pane "Switch to crsp runners".
- **Pool > Overview**: the same four count tiles; "Queue plan" table (#, Job, Why it waits, Start, Machine and runner) where each row says why and shows `◷ Needs you`; "Running" (empty state sentence); "Routing labels in use" table.
- **Pool > Live**: Jobs over time chart; machine cards with a runner table.
- **Pool > Queue Analysis**: chips (All, Waiting for room, Reserved, No runner fits); table (Job, Repository, Why it waits, Labels, Waiting).
- **Pool > Jobs**: chips (All, Queue, Running, Done, Runs), filters pane, table (Job, Status, Machine, Start, Why), about 30 rows.
- **Pool > Machines** and **Machine (pool)**: read-only health: Key numbers, Disks, Memory and swap, Network and clock, Restarts, Versions and Docker, Heat and load, Job stats, Jobs over time. About six screens tall.
- **Doctor**: one pane "Findings"; nearly empty when all is well.
- **Analytics > Suggestions**: a second switch (Do next, Tests, Guardrails), repository chips, table "Suggestions, best first" (#, Change with a fix sentence under it, Sure?, Saves a week, Who decides), primary "Review the first change". Finding page: The fix, Path forward, Evidence, Estimate. Other sub-pages: Insights, Savings (Today, 7 days, 30 days, A range), Compare, Charts, Run elsewhere.
- **Settings**: Access (users table, add a user, GitHub App key, webhooks), Repositories (five long sections), Themes, Networking, Updates, Data, Audit log.
- **Help**: a numbered side list of 13 topics, a picture "How a job gets run", question cards.
- **Wizards** (Add a machine, Rename the pool, Review the change, about 14 in all): own page with a numbered step row (`1 Name  2 Review  3 Renaming  4 Done`) and a link back.

## What is weak today (facts a concept should answer)

1. Two menu rows plus title plus lead take about 280 px before any content; Analytics adds a third row.
2. The count tiles repeat on Overview and Pool; machines are under both Setup and Pool with two different detail pages.
3. "Needs you" hides inside table cells of Pool > Overview; Overview itself does not say that anything needs the user, while 7 jobs wait for a label no runner has.
4. Overview on a wide screen leaves most of its width empty beside the one machine card, then spends 900 px on a chart of empty slots.
5. Machine pages are six screens of stacked panes with no way to jump between sections.
6. Every pane has the same weight; pane border colours carry no meaning.
7. A healthy Doctor page and several Analytics pages are almost blank.
8. The terminal feel comes only from the font and the box titles. The key hints and the command palette are the most terminal-like parts and are the least visible.
