# Content: the words users see

> **Starter.** Every item in this file is a starter item. Keep, change or delete each one before v1 is approved.

Labels, messages and vocabulary live here (DOCSPEC R11.3). One word per action, in every app (UX-1).

## Action vocabulary

Each action has one word. The Never use column lists words that must not stand in for it.

| Word | Meaning | Never use |
|---|---|---|
| Save | Keep the changes made in a form. | Submit, Apply, Update |
| Cancel | Leave a form or question without doing anything. | Close, Back out, Discard |
| Add | Put a new item in a list. | Create, New, Insert |
| Edit | Change an item that already exists. | Modify, Change |
| Remove | Take an item out of a list. The item itself stays. | Delete, Clear |
| Delete | Destroy the item for good. | Erase, Trash, Remove |
| Clear | Empty a selection or a filter. | Reset, Deselect |
| Select all N | Select every item in the list. N is the count. | Check all, Pick all |
| Stop | End work that is running. | Cancel, Abort, Kill |
| Try again | Repeat something that failed. Also asks once more for a state. | Retry, Redo, Check again, Check now, Recheck |
| Refresh | Load the shown data again. | Reload, Update |
| Review | Open what waits for a decision, to look it over. Also the name of every looking-over step, and of the first of the last three steps of a wizard that changes something. | Check, Confirm, Summary |
| Hide | Stop showing something. It is kept. Also the x on a note. | Dismiss, Close |
| Show | Show something that was hidden. | Reveal, Unhide |
| Open | Go to an item to see it. | View, Go to |
| See all N | Go from a preview to the whole list. N is the count. | More, View all |
| Back | Go to the step before. | Previous |
| Next | Go to the step after, when it is not the last step. | Continue, Forward |
| Done | The last step of a wizard: what really happened, never the plan. Its one primary is the next action. | Finish, Finished, Complete, Result, OK |
| Search | Look for text in a list. | Find, Look up |
| Sort | Order a list by a column. | Order, Arrange |
| Sign in with GitHub | Start the GitHub sign-in. | Log in, Login |
| Sign in with GitHub again | The action of the needs-you message when the GitHub sign-in ended; starts the GitHub sign-in and returns to the same screen. | Log in again, Reconnect |
| Sign out | End the session. | Log out, Logout |
| Pause | Stop a machine or a runner taking new jobs; it keeps its place in the pool and the running jobs finish. A secondary button, with the hint line "Running jobs finish first. Resume takes jobs again." Question card title "Pause {machine}?"; busy word Pausing. The API and CLI keep the name drain for a machine. (CRSP712: replaces Stop new jobs.) | Stop new jobs, Drain, Disable, Suspend |
| Resume | Let a machine or a runner that was paused take jobs again. | Enable, Undrain, Unpause |
| Turn on | Let a repository use the pool. | Enable, Activate |
| Turn off | Stop a repository using the pool. | Disable, Deactivate |
| Copy | Copy a command or a value. It changes nothing. | Clipboard |
| Look for updates | Ask GitHub for a newer stable release now. It only looks: it never installs by itself, with Automatic updates on or off. A newer release opens the update dialog, which asks first. | Check for updates, Refresh |
| Update to {version} | The main button of the update window and dialog, on the right. Installs the newer release after the running jobs end; it stops none. N or {version} is the version. | Update now, Install now, Upgrade, Install, Yes |
| Restart the service | Stop and start the service after the running jobs end. | Reboot, Reset |
| Automatic updates | The switch that lets the regular check install a newer stable release by itself after the running jobs end. A look a person asks for never installs by itself. | Auto-upgrade |
| Not now | The other button of the update window and dialog, on the left. Changes nothing. Closing the window is Not now. | Later, Skip, No |
| What changed | The link of the update dialog to the release page of the new version. It changes nothing. | Release notes, Changelog |
| Quit tray | Close the tray icon only. The service keeps running. | Exit, Close |
| Export | Save every row of a table or list as a file, in the order shown (component 29). It changes nothing. | Download, Save as |
| Run checks again | Start the doctor now, on the Doctor page, as its one primary in the action bar. Before the first run it says Run checks. While it runs the button says Running the doctor. | Run the doctor, Scan, Check |
| Add channel | Open the form of a new notification channel. It changes nothing until the tab's Save. A normal button. | Add, New channel, Create |
| Widen the range | Show a longer time range when the range shown has nothing. | Expand, Zoom |
| Zoom in, Zoom out | Show a shorter or a longer time range on a time axis. | Narrow, Expand |
| Show earlier | Load the rows before the last one on a time axis. It is also loaded by itself as the end nears the screen. | More, Older |
| Wipe | Empty one cache of everything it holds, after the running jobs that use it end. The cache stays. | Clear, Purge, Empty, Flush |
| Rebuild | Build an image again after the running jobs end. The old image serves until the new one is ready. | Recreate, Refresh, Reinstall |
| Export config | Save the configuration as a file, without any secret. | Download config, Backup config |
| Exporting | The busy word of Export, while the controller builds the file. | Downloading |
| Load more | Read the next rows of a list that has more on the controller. | Show more, Next page |
| Send test | Send one clearly marked test notice through a channel and say what happened. It changes nothing else. | Test, Ping, Verify, Send a test |
| Pause for 1 hour, Pause until I resume | Hold a machine from taking new jobs for an hour, or until Resume. The running jobs finish. | Stop, Suspend, Disable |
| Resume | End a pause, and let the machine take jobs again. The machine page and the tray use it. | Unpause, Restart, Enable |

Add a row for each action the project needs. A new action gets a word that is not used above.

## Retired words

A retired word is not drawn as a label, button or message. The guard scans the source for each one. Do not list an approved word here.

<!-- retired-words:start -->

| Retired | Use instead |
|---|---|
| Submit | Save |
| Click here | (name the action) |
| Retry | Try again |
| Reload | Refresh |
| Abort | Stop |
| Dismiss | Hide |
| Check | Review (to look over, or to open what waits), or Try again (to ask once more for a state) |
| Check again | Try again |
| Check now | Try again |
| Recheck | Try again |
| Erase | Delete |
| Runner kind | Runner type |
| Kind (for persistent or ephemeral) | Runner type; Type alone where the page or step is already about runners (LOOK50) |

<!-- retired-words:end -->

## Wizard step names

A wizard that changes something ends with three steps (UX-30).

| Step | Name | Shows |
|---|---|---|
| First of the last three | Review | What will happen, in numbers and words. "Nothing has changed yet." |
| Second | The work, in the "-ing" form | Live progress: "Moving 3 of 12". |
| Third | Done | What really happened, what was left, and what failed. |

A step that only reads before Review is named by what it reads ("Reading files", "Reading folders"). It changes nothing. It is never called "Checking". The wait for the data of the current step is one line of the same words ("Reading machines"), shown in that step and beside its locked primary; it is not a step in the step row.

## Wizard progress words (CRSP474)

The state words of the progress list of a wizard (component 4). Every other word comes in through props.

| Word | Where |
|---|---|
| done, working, waiting, failed, skipped | The state word after a progress row, with its glyph (✓, ▍, ○, ✕, –). |
| Progress | Name of the progress list. |

## Wizard state words

Each word is used for one thing in a wizard (UX-30).

| Word | When to use it |
|---|---|
| Stop | Work is running and the user ends it. |
| Stopping | Stop was pressed and the work has not ended yet. |
| Pause | The work holds its place and can go on later. |
| Try again | A failed action is repeated. It repeats that action only. |
| Start again | The wizard has ended (Done or Stopped) and the user begins a new run. |
| Put back | Undo what the run changed, when that can be undone. |

## App health and left-installation words

The words of the App-gone banner on the Overview (github-integration R5.6) and the reason a repository left the installation (R5.22).

| Where | Word |
|---|---|
| Banner (problem) | The GitHub App is gone. {reason} crsp has stopped its GitHub work. Jobs that are running keep running. |
| Banner action | Run the setup wizard again |
| Reasons | GitHub does not know this App any more. / GitHub refused the App's key. / The App's key is not in this machine's secret store. |
| List word | left the installation (in the Last delivery column of a repository the controller turned off) |
| Repository fact | Why it is off: This repository left the GitHub App's installation, so its pool was turned off. |

## Message wording

A message is one or two short sentences in plain words. It names the thing, never a code or a path.

| Tone | Pattern | Example |
|---|---|---|
| Done | What was done, in the past tense. | Settings saved. |
| Note | A fact the user may want to know. No action is needed. | 3 items are hidden by the filter. |
| Needs you | What is waiting, and what the user can do. | The report needs a title. Add a title to go on. |
| Problem | What failed, why, and what next. | Could not save. The connection was lost. Reconnect, then try again. |

- Start with the subject, not with "Error" or "Oops".
- Say what happened first, then what to do.
- Use the same word for the same thing every time.
- Never blame the user.

## Audit log words

| Where | Word |
|---|---|
| Column heads | When, Who, What, On, Details, Result |
| On | What the change acted on: its kind, a space, its name. "repository luis-mc/app". |
| Details | The note of the change as plain text, with no key name before it. |
| Export | The word Export, at the end of the toolbar. |
| Lead | What people changed, newest first. crsp's own actions (cleaning, updates, new runners) are machine reports, hidden until you ask. |

## Restart and new build words

Used while the service restarts for an update and when an open page is older than the service (CRSP244; UX-6, UX-26, UX-28; CORE-1, CORE-7). Built from the shared Message, Loading, Failed and Button parts.

| Where | Words |
|---|---|
| Note over the last copy, or the loading line with no data | The service is restarting, back in a moment. |
| Route error page, new build (reloads once first: *The service has a new version. Refreshing*) | The service has a new version. Refresh to get the new version. |
| Route error page, any other fault | This page could not open. Refresh the page. If it keeps happening, the details are in the service log. |
| Button | Refresh |
| Note over the page when the service runs a newer version than the page (CRSP723) | crsp was updated to v{version}. Refresh to use it. |
| Fault page when a file of the old build is gone and one automatic refresh did not help | crsp was updated. Refresh the page to use the new version. |

The page refreshes by itself once on the next move to another page after the note shows, and once when a file of the old build is gone.

## Now page words (LOOK164)

- Title `Now`. Lead: `Nothing is running or waiting.` or `{n} job runs|jobs run, none waits|{n} wait(s), in {m} run(s). {n} failed in the last 15 minutes.|None failed in the last 15 minutes.`
- Idle line: `The pool is ready: {n} free slots on {m} machines ({names} offline). A new job shows here within about a second.` The pane `Last runs`. (The prototype says runners; the console says slots, Q-X5.)
- Tiles: `Running` (note `{busy} of {all} slots busy on {n} machines`, link `See them`), `Waiting` (note `{n} for {machine}, ...` or `nothing waits`, link `See why`), `Failed, last 15 min` (note `{job} in #{run}` or `none failed`, link `See the failures`).
- Panes: `Running and waiting`, `Finished in the last 15 minutes` with `and {n} more finished runs.`, `Machines` with the fold line `{n} of {m} take jobs, {names} draining, {names} offline. Fullest: {name}, memory {p}% of {budget}%.`
- Machine line: `{name} ({OS}, arm64|x64): memory 40% of 80%, CPU 30% of 90%, 2 of 4 slots busy.` or `offline since {HH:MM}, {why}.`
- Job lines: `Step 3 of 8: Build`, `Failed at step 5 of 8: {name}`, `All 8 steps passed`; queue line `2nd of 3 in line for {machine}; expected to start about {HH:MM}, in {n} min`; times `waiting 1 min 5 s`, `running 4 min`, `took 4 min`.
- Line to History: `Older jobs, with search and CSV export: History.`
- Load: `Loading the pool`, `Could not load the pool. {why} The console keeps trying.`, `Could not load the jobs that finished. The console keeps trying.`

## Header and area words (LOOK176)

- Areas, in order: `Now`, `Setup`, `Doctor`, `Analytics`, `Settings`, `Help`. Pool pages: `Now`, `History`, the layout's visual (its registry name), `Machines`.
- Status line: `{n} of {m} machines online.` or `{n} of {m} machines online, {k} draining.` (`machine` when m is 1; `no machines` when none).
- Update line: `v{current}, up to date.`, `v{x} is ready.`, `v{x} is ready, installs tonight {HH:MM}.`, `Updating to v{x}.`, `The update to v{x} did not finish.`, with the link `Updates`.
- Needs you: the count links to `/doctor` in every layout. Service banner button: `Start it`.
- Queue analysis page (`/analytics/queue`): title `Queue analysis`. Machines page: title `Machines`.

## Empty, failed and waiting states

- **Empty:** say what will appear here, and offer the action that fills it. "No reports yet. Add a report to start."
- **Failed:** say what failed, why, and what next.
- **Waiting:** name what is happening. "Loading 3 of 12 reports."

## Dates, times and numbers

| Kind | Format | Example |
|---|---|---|
| Date | Year-month-day. | 2026-11-02 |
| Time | 24-hour, local time. | 14:30 |
| Date and time | Today or Yesterday and the time when the day is today or yesterday; otherwise the date, a space, then the time. Always on one line (UX-78). The shared `DateTime` part and `formatDateTime` write it; a page never builds it (D202). | Today 14:05, Yesterday 09:10, 2026-11-02 14:30 |
| Short date and time | Today or Yesterday and the time for those two days; otherwise day, month name, time. Only where a cell is narrow (UX-72). The detail shows the full form above. | Today 13:28, 18 Nov 13:28 |
| Number | Digits, with a space for thousands. A dot for decimals. | 12 345.5 |
| Count | A number before the noun. The noun agrees with the count. | 1 item, 3 items |
| Size | A number and a unit, with a space. | 4.2 MB |
| Percent | A number and the percent sign, no space. | 45% |
| Full stamp | Date and time with seconds. Only in logs and exact moments. | 2026-11-02 14:30:05 |
| File stamp | Date and time for a file name, joined by dashes. | 2026-11-02_14-30-05 |
| Past moment | The exact time first, then how long ago. | 2026-11-02 14:30 (5 h ago) |
| Time left | Short words, never seconds. | about 2 min left |
| Sentence | Minutes only, and the time zone is never named. | Published 2026-11-02 14:30. |
| Duration | Short words, seconds kept, never negative. | 45 s, 4 min 12 s, 1 h 5 min |

## Images and caches words

The words of the images and caches screen (web-console 4.7).

| Where | Word |
|---|---|
| Tabs | Images, Caches |
| Add runners reason | Runners you add use these images and caches. (CRSP412, UX-4: the reason next to the primary) |
| Cache kinds | Tool cache, Rust build cache, Actions cache, Git mirror, Registry mirror, Dependency cache |
| Empty images | No images yet. A machine shows one here once it can run container jobs. |
| Empty caches | No caches yet. Caches show here when a runner has been added. |
| Question title | Wipe {cache}? Rebuild the image of {machine}, {OS}? |
| Wiping | Wiping {cache}, waiting for {jobs} |
| Last wiped, none | never |
| No cap | {size}, no cap |
| Over the cap | {size} of {cap} ({percent}), over the cap |
| Wipe failed | Could not wipe {cache}. {why} |
| Shared cache section | Shared cache; One shared cache on the controller, used by every runner of the pool. |
| Hub summary line | {n} caches — {n} on, {n} off |
| Hub tiles | Hit rate, Served, Used ({size} of {budget}), Warm machines |
| Budget section | One budget; All caches share this space. When it is full, the least recently used entries go first. Cache budget: {used} of {budget} used |
| Budget field | Budget; 1 to 4096 GiB. A smaller budget frees space at once. (a viewer reads Budget {n} GiB.) |
| Hub cards | Actions cache, Repository mirrors, Registry mirror, Package proxy; the switch Package proxy (npm, PyPI, crates, apt) |
| Hub card facts | Entries, Size, Last hit, Repositories, Refreshed, Covers: npm, PyPI, crates, apt |
| Receiver waiting | the receiver does not listen on the LAN yet (amber) |
| Warmth table | Warmth by repository: Repository, Hits, Misses, Warmth, Size; empty: No repository has used the cache yet. |
| Per-machine list title | Caches per machine |
| Rebuild failed | Could not rebuild. {why} The old image keeps serving. |
| Image state, before the first build | not built yet |
| Images list title and line | Images; Each machine has one Linux image. Its repositories' jobs run from it. |
| Image row status | Missing {layers} · needed by {repositories} (amber); Not built yet (quiet); Has what its repositories need |
| Image row note | {n} extra layer, {n} extra layers, base only |
| Image facts line | Built {time} · {size} · used by {repositories}; Not built yet. Choose layers now; it is built when its first runner starts. |
| Missing layers banner | {repository} needs {layer}; {repositories} need {layers}; Add it, Add them |
| Layers pane | Layers; Add what your repositories' jobs need. The basics are always included. |
| Layer purposes | for browser tests, for Windows builds from Linux, for MSI installers, for .deb and .rpm packages, for tests that boot a VM |
| Layer needed by | needed by {n} (amber when needed and not ticked) |
| Layers footer | Cancel, Save and rebuild (Save before the first build); Rebuilds after running jobs finish. The old image keeps working until then. |
| Folded part | What is inside this image; Always included: {tools}; Extra packages set by repositories: {repository}: {packages}; None; Rebuild |
| Layer line, read only | {layer} · on |
| Layers differ | The saved layers differ from the built image. Rebuild to use them. |

## Labels

- A button says what it does: "Save", not "OK".
- A headline says where the user is: "Reports", not "reports/list".
- A field name is a noun: "Title", not "Enter the title".
- Mark only optional fields, with "(optional)" after the name.

## Machine policy words

The words of the machine mode, the battery pause and the CPU cap (machines R5.61 to R5.64, tray R5.42, web-console R5.65). The tray and the console use the same words.

| Word | Where and meaning |
|---|---|
| When it works | The section title on the machine page. |
| Mode | The name of the one-choice list and of the tray submenu. |
| Automatic | A mode. Takes jobs. Pauses on battery and while you have paused it from the tray. |
| Always | A mode. Takes jobs on battery too. A pause from the tray still holds. |
| Paused | A mode, and a state word. Takes no new job. The jobs that run finish. |
| Takes jobs | The column of the machines list. |
| Finishing {n} jobs (up to {m} min) | State word of a machine that stopped new jobs and still runs jobs ({n} running jobs it waits for, {m} the time to finish running jobs; one job: "Finishing 1 job"). The list and the filter say "Finishing jobs"; the Overview says "finishing jobs". |
| Paused | State word of a machine that was paused from the console and has no running job (CRSP712; it was Not taking jobs). The filter says the same. A machine paused by its mode or from the tray has the same word with its own note. |
| Time to finish running jobs | The setting field (machine and pool defaults), in minutes. Help: "How long running jobs may take to finish when new jobs are stopped. crsp never cuts a job." (pool: "...when a machine stops new jobs.") |
| Waiting for jobs to finish | Section title of the job that holds a machine that stopped new jobs. |
| Pause {machine}? | Question card title. Lines: "Running jobs finish first, for up to {m} min." and "Nothing is removed. Resume undoes it." Primary: Pause (CRSP712; it was Stop new jobs on {machine}?). |
| Taking jobs | State word: the machine takes new jobs and runs none. |
| Busy, a machine that runs jobs | State word of a machine that takes new jobs and runs at least one job (as the prototype). It has no note. |
| Paused, On battery | State words: why the machine takes no new job. |
| Busy | State word: the machine runs jobs, or its load is over the budget so a new job waits (the note says which). The tray header does not say it. |
| Needs a base image, Disk low | State words: a backend it may use has no runner base image on the machine; the disk is almost full. |
| You stopped new jobs from the console. The jobs that run finish. Resume takes jobs again. | The note under Now for Not taking jobs. |
| The mode is Paused. It takes no new job. The jobs that run finish. | The note under Now for Paused by the mode. |
| It was paused from the tray. It takes no new job. The jobs that run finish. | The note under Now for Paused from the tray. |
| New jobs are stopped. Resume takes jobs again. | The hint under Resume in the page header. |
| Now | The facts line with the state word. |
| Paused until | The end of a pause from the tray with a timer. A date and time (Dates, times and numbers). |
| Until you resume | The value of the fact Paused for a pause from the tray that has no end. |
| Power | The facts line. Values: On battery, On mains. Shown only when the machine's battery state is known. |
| Pause on battery | The switch. Saved at once. |
| Always ignores the battery. | The reason beside the Pause on battery switch in Always; the switch is off and disabled. |
| Off: the machine keeps taking jobs on battery. | The note under the switch when it is off. |
| On: Automatic takes no new job while the machine runs on battery. | The note under the switch when it is on. |
| CPU for runners | The name of the CPU cap list. Values: 25%, 50%, 75%, 100%. |
| The most CPU the runner processes may use. The load budget stays as it is. | The help under the CPU cap list. |
| Not supported on macOS yet. The runners use all the CPU. | The help under the CPU cap list on macOS. |
| Not supported on macOS yet. | The reason on each CPU cap value on macOS. |
| The CPU cap was not set. {why} | Problem message when the agent could not set the cap. |
| Setting the CPU cap. | Note while the agent has not yet reported the result for the chosen value. |
| It takes no new job. The jobs that run finish. | Note under the state when the machine is paused. |
| It takes no new job while it runs on battery. The jobs that run finish. | Note when the machine is on battery. |
| Its load is over the budget. A new job waits until the load drops. | Note when the state is Busy. |
| Could not save. {why} | Problem message when a change was not saved. |
| Could not save your look. {why} | Problem message when a look choice (layout, theme, mode, text size, graphs) was not saved; the choice stays on screen (CRSP469). |
| Could not change the mode. Could not pause. Could not resume. | Titles of the tray notice when a menu change failed. |
| This service cannot change the mode. Open the console and go to Machines. | Tray notice for a service that does not report a policy. |
| waits because its machine is paused, waits because its machine runs on battery | Job wait reasons on the jobs screen. |

## Tray menu words

The words of the tray menu (tray R5.1, R5.42; owner decision D10, TRAY3). No entry is bold.

| Word | Where and meaning |
|---|---|
| Open console | The tray entry that opens the console, signed in. |
| Open Doctor | The tray entry that opens the console Doctor page. |
| Open weekly digest | The tray entry that opens the newest weekly CI run insights digest, a draft file on this machine (feature ci-run-insights R5.38; CIX23). Shown only when a digest was written. |
| Pause | The tray submenu. Its items are "for 1 hour" and "until I resume". |
| Paused until {time} - Resume now | The tray entry in place of Pause while a timed pause holds. {time} is hours and minutes. Pressing it resumes. |
| Paused - Resume now | The same entry for a pause with no end. |
| Mode: {mode} | The tray submenu; {mode} is Automatic or Always. It holds those two modes only. |
| Running - {n} jobs - {m} runners | The tray status line. Pressing it opens the console Jobs page. Reads "Running - no runners yet" before the first runner. |
| ↑ Update to {version} | The tray entry for a newer release. It opens the update dialog, which asks first. |
| Not allowed: link this tray to a console admin first. | The notice the tray shows when Install, Cancel update, Mode, Pause or Resume is refused because the tray is not linked to a console admin or owner (tray R5.9). |
| Not allowed: link this tray to the console owner first. | The same notice for a call that needs the owner. |
| Not allowed: link this tray to a console user first. | The same notice for a call that needs any console user. |
| Not allowed: open the console from your own desktop session to set it up. | The notice when the one-time setup link is asked for by a caller that is not the person at this PC (tray R5.9). |

## Tray link words

The page that asks whether to link a tray to the signed-in console user, and the list of links (tray R5.9; CRSP446).

| Word | Where and meaning |
|---|---|
| Link this tray | Title of the page. |
| Link the tray of the account {account} on this PC to your console user {login}? That tray can then open the console as you and run the update and machine actions your role allows. | The question. {account} is the account name of the PC's own account that asked. |
| Account on this PC | Fact name: the account that asked. |
| Console user | Fact name: the user who is signed in. |
| Link | The primary action; busy word Linking. It is the only thing that writes the link. |
| Cancel | The other action: drops the request and links nothing. |
| Linked. The tray now opens the console as you. | Done. |
| Not linked. Nothing was changed. | After Cancel. |
| Open the console | The action after the answer. |
| Could not load the link request. {why} Try again. | The page when the request is old, was used or belongs to another sign-in. |
| Open the console from the tray again. | The end of the problem message when Link or Cancel was refused. |
| Linked trays | Section title in Settings, Access. Hint: The trays of this PC that open the console as a user. Link one from the tray menu, Open console. |
| Account on this PC, Console user, Actions | The columns of the list; the action of a row is Remove, behind a question card. |
| Remove the link of {account}? | Title of the question card. |
| The tray of {account} no longer opens the console as {login}. | The line of the question card. |
| No tray is linked to a console user. | The empty list. |

## Connect GitHub words

The words the Connect GitHub step shows when GitHub sends the person back with an error (github-integration R5.3, web-console setup screens). The page picks the message by the error code in the address and then clears the code from the address.

| Word | Where |
|---|---|
| GitHub made the App, but crsp could not save it. Open the App on GitHub and delete it (App settings, Advanced, Delete GitHub App). Then start again. | Problem message when the App exists at GitHub and nothing was kept. |
| Open the App on GitHub | The button that opens the half-made App in a new tab. |
| GitHub App names are unique across GitHub. If GitHub says the name is taken, delete the old App or choose another name. | Help under the App name field. |
| crsp could not save the App because the OS secret store is not available. See the doctor. Then start again. | Problem message, code unavailable. |
| GitHub could not be reached. Nothing was changed. Try again. | Problem message, code github_unavailable. |
| The link back from GitHub did not work. It ran out or was used already. Start again. | Problem message, code bad_request. |
| An App is already set up. | Problem message, code conflict. |
| The App was not created. Start again. | Problem message, any other code. |

## Notification words

The events, severities and channel kinds of the notifications feature, as people read them (notifications R5.1, R5.4). The stable type names stay in the API and in webhook bodies; the screen shows these words.

| Word | Meaning |
|---|---|
| Machine offline | A machine's agent link has been down longer than the grace time. |
| Job waiting | A queued job has waited longer than the set time. |
| Disk low | Free space on a machine's work disk is below the threshold. |
| Runner outdated | A runner's version is older than the pinned version. |
| Doctor finding | The doctor reports a new finding. |
| Update available | A newer stable release exists. |
| Info, Warning, Error | The lowest severity a channel gets. |
| Email, Webhook, Desktop | The kinds of channel. |
| Channel | One way of being told: an email address, a webhook or a desktop notice. |

## Why a job waits

The words of the list "Why jobs wait" (scheduling R5.48). The gate's own line with its numbers goes after the colon; the reason alone gives the plain sentence.

| Reason | Words |
|---|---|
| Section title | Why jobs wait |
| Table caption | Waiting jobs |
| Column | Why it waits |
| Empty | No jobs are waiting. |
| No machine for the OS or labels | No machine has this OS and these labels. |
| Over the budget | Over the load budget: {numbers}. (Over the memory or CPU budget.) |
| No free slot | No free slot: {n} ahead in the queue. |
| Parallel limit | The repository is at its parallel limit. |
| Machine drained | The machine is not taking jobs. |
| Load not measured | Load not measured yet. The machine cannot read its load, so the job waits. Run the doctor to see why. |
| Reason not known | Waiting. The reason is not known yet. |

## Component words

The words of the shared components (`design_system.py components`). A project changes a word here and passes it to the component through its `labels` prop. `{min}`, `{max}`, `{n}`, `{unit}` and `{pattern}` are filled in by the component.

| Word | Component |
|---|---|
| Previous month | Date picker |
| Next month | Date picker |
| Month | Date picker |
| over budget | Meter, Segment meter (after the level words when the level is past its `budget`: `70%, over budget`) |
| (live) | Spark (after the label in the text alternative when `live` is set) |
| Year | Date picker |
| Or type the date | Date picker |
| Type the date as {pattern}. | Date picker |
| Pick a date from {min} to {max}. | Date picker |
| Hours | Time picker |
| Minutes | Time picker |
| Seconds | Time picker |
| More {unit} | Time picker |
| Fewer {unit} | Time picker |
| Morning or afternoon | Time picker |
| Quick picks | Time picker |
| {n} hours | Time picker |
| {n} minutes | Time picker |
| {n} seconds | Time picker |
| Delete last digit | Number keypad |
| Type a number. | Number keypad |
| The lowest is {min}. | Number keypad |
| The highest is {max}. | Number keypad |
| Type all {n} digits. | Number keypad |
| From {min} to {max}. | Number keypad |
| Drop the file here, or | File field |
| Choose a file | File field |
| Change | File field |
| Remove {name} | File field |
| Choose a {pattern} file. | File field |
| Full error | Table: the button of a failed runner's long reason |
| Details | Table: the button of any other long text (Doctor, Jobs) |

## Pool size words

The words of the Pool size section on a machine's page (machines R5.58, LOOK22). It is a plain section of the page's one form; there is no wizard and no Save of its own (UX-71).

| Where | Word |
|---|---|
| Section | Pool size |
| Fact names | Pool size now, Room for the pool, CPU budget |
| Not set | not set |
| Budget not known | Budget: not known yet; the three choices say The budget is not known yet. |
| Choice name | New pool size |
| Choices | Recommended: half of the free room ({memory}, {cpus}); Recommended: three quarters of the free room ({memory}, {cpus}); Custom |
| How computed (line under a recommended choice) | Half of the {room} free for the pool, rounded down to whole GiB. CPUs: the same share of the CPU budget ({budget}), at most one per 1.5 GiB. (Three quarters: the same with Three quarters.) |
| Custom | Choose the memory and the CPUs yourself. Fields: Pool memory (help: Memory the pool may use on this machine, in GiB.), Pool CPUs (help: CPUs the pool may use on this machine.) |
| Mistakes | The pool needs at least {n} GiB. The pool needs at least {n} CPUs. |
| Reading | Reading the budget of {machine}. |
| Check line, fits (done) | This size fits the budget of the machine. |
| Check line, little left (needs you) | This size fits, but leaves {left} for this PC. (Shown when less than 3 GiB of the room is left.) |
| Check line, lower size (needs you) | This lowers the pool size. Jobs that need more than the new size wait or fail to start. |
| The tick | Yes, lower the pool size |
| Check line, does not fit (problem) | This size does not fit the budget. {reason} The nearest sizes that fit: {sizes}. (memory over the room: see Too big) |
| Too big (memory over the room) | {requested} is too much: only {room} is free for the pool right now (other programs use {used}). Use {fit memory} and {fit cpus}? |
| Too big, button | Use {fit memory} and {fit cpus} (applies both sizes to the fields; it does not save) |
| Too big, CPU reason | {fit cpus}: each CPU needs about 1.5 GiB. (shown when the CPUs change with the memory) |
| Too big, room note | The room moves with what else runs on this PC. |
| Cannot check | The size cannot be checked yet. {why} Try again when the agent has reported. |
| Reasons beside the page's Save | Reading the budget. The size cannot be checked yet. This size does not fit. Change the pool size. Tick the box to confirm lowering the pool size. |
| Measured basis (fact, Windows) | What the PC uses: Windows and your apps use up to {memory} (p95, 7 days) |
| Measured basis (fact, Linux and macOS) | What the PC uses: This PC and its programs use up to {memory} (p95, 7 days) |
| Measuring (fact) | What the PC uses: measuring, {n} h of 24 (n is the whole hours measured, at most 23) |
| How the room is sized (line under the choices) | Room for the pool: {total} of memory, times the budget, less what the PC uses ({p95}) and {margin} to spare. While measuring: Until 24 h are measured, the room is the budget less what the PC uses now. |
| Check line, leaves the PC less than it uses (needs you; a warning, not a block) | This size fits the budget, but leaves {left} for this PC, less than the {p95} it uses (p95, 7 days). (On a lower size this is a note under the lowering line.) |
| WSL cap (shown only when the pool runs in WSL2) | Fact names: WSL memory cap now, Recommended WSL memory cap. Cap now: {memory}, or not set (WSL takes half of the PC). Code block label: Recommended .wslconfig lines, with the button Copy. |
| WSL cap, note | Copy these lines into .wslconfig in your user folder. crsp does not change that file. WSL must restart for a change to apply: run wsl --shutdown, with no job running. |
| WSL cap, warning (needs you) | The WSL memory cap ({cap}) is more than the PC can spare after what it uses ({p95}). |
| Changed while editing | The pool size changed to {size} while you edited. Nothing was saved. |
| Not saved | The pool size was not saved. {why} Try again. |

## Extra packages words

The words of the extra packages form on a repository's page (runners R5.51).

| Where | Word |
|---|---|
| Section | Extra packages |
| Field | Extra packages (optional) |
| Help | Distribution packages added to the pool image, one name per line. |
| Note | A changed list builds a new image aside. Running jobs keep the old image until they end. |
| Mistake | Line {n}: {name} is not a package name. Use letters, digits and + - . only, and do not start with -. |
| Buttons | Save packages (busy word: Saving), Cancel (puts the saved list back) |
| Done | Extra packages saved. |
| Failed | Could not save the packages. {why} |

## Theme words

The words of Settings, Appearance (UX-60).

| Place | Word |
|---|---|
| Choice label | Theme |
| Choice help | The colours of the console. The choice is saved at once. |
| Theme choices | Phosphor, Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice, Terminal btop, Terminal Dracula, Terminal Mocha |
| Graphs label | Graphs |
| Graphs choices | Blocks, Dots |
| Text size label | Text size |
| Text size choices | 80%, 90%, 100%, 110%, 120%, 130% |
| Theme names | Phosphor, Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice, Terminal btop, Terminal Dracula, Terminal Mocha |
| Mode label | Mode |
| Display section (LOOK361) | Display; help: System follows your device. The choice is saved at once.; rows CRT, Graphs, Text size, Mode |
| Mode choices | System, Dark, Light |
| Passing message | Saving the mode. |
| Failure | Could not save the mode. |
| Key-hint bar | `/` search, `j k` move, `Enter` open, `?` keys |

## Demand and webhook words

The words of the doctor findings `demand.quiet` and `github.webhook` (github-integration R5.37, doctor R5.16).

| Where | Word |
|---|---|
| Quiet, ok | The demand source sees the queued jobs of {repository} |
| Quiet, warn | {repository} has {n} jobs queued for the pool and the demand source has seen none |
| Quiet, first detection | Quiet since {time}. |
| Quiet, restarted | Quiet since {time}. The controller restarted the demand loop once, at {time}, and it is still quiet. |
| Quiet fix, first | The controller restarts the demand loop once by itself. Run the doctor again in a minute. |
| Quiet fix, restarted | Restart the controller service. If it stays quiet, check that GitHub is reachable and the App can read Actions (github.app.permissions), then read the controller log for "poll queued jobs". |
| Webhook, ok | Webhook deliveries arrive ({n} in 24 hours, {n} failed) |
| Webhook, idle | No webhook delivery in 24 hours, and no job is open |
| Webhook, failed | {n} of {n} recent webhook deliveries failed |
| Webhook, none | No webhook delivery arrived in 24 hours while jobs are open |
| Webhook fix | Check that GitHub can reach the controller (the webhook address in the App settings). The polling fallback is in use meanwhile. |

## Hosted fallback words

The words of the hosted fallback on a repository's page, the list and the Overview (github-integration R5.42 to R5.46).

| Where | Word |
|---|---|
| Section | Hosted fallback |
| Choice | When no crsp machine can take these jobs |
| Choices | Wait for a crsp machine, Run on GitHub-hosted runners |
| Help | Waiting costs nothing. Jobs stay queued on GitHub for up to 24 hours. |
| Reason, public | A public repository never runs on GitHub-hosted runners. |
| Fields | Monthly cap of hosted minutes (help: 0 means no cap. Once the cap is reached this month, jobs wait again.), Hosted label for {os} (optional; help: Blank uses {default}.) |
| Note | GitHub may bill these minutes for a private repository. crsp switches back as soon as a machine is up. |
| Button | Save fallback (busy word: Saving) |
| Question card | Title: Run on GitHub-hosted runners? Lines: GitHub may bill the minutes that run on GitHub-hosted runners for a private repository. / Jobs of {repository} run there only while no crsp machine can take them. crsp switches back as soon as a machine is up. Action: Turn on (busy word: Saving) |
| Done | Saved. |
| Column and fact | Jobs go to: crsp machines, GitHub-hosted runners, waiting for a machine, pool off |
| Why | A crsp machine is up. / No crsp machine for {os} is up, so jobs run on GitHub-hosted runners. / No crsp machine for {os} is up. Jobs wait for one. / No crsp machine for {os} is up. Jobs move to GitHub-hosted runners if none comes back soon. / The monthly cap of hosted minutes is reached. Jobs wait for a crsp machine. / A public repository never runs on GitHub-hosted runners. Jobs wait for a crsp machine. |
| Fact | Hosted minutes this month |
| Overview line | {n} repository runs on GitHub-hosted runners because no crsp machine is up. / {n} repositories run on GitHub-hosted runners because no crsp machine is up. |
| Doctor, waiting | Jobs of {repository} wait: no crsp machine is up for {os} |
| Doctor, on hosted | Jobs of {repository} run on GitHub-hosted runners ({os}) |

## Joining a machine, idle and busy, and webhook health words

The words of the Add a machine wizard (machines R5.3a, R5.4a), the runner states (web-console R5.23) and the webhook health of a repository (github-integration R5.50).

| Where | Word |
|---|---|
| System choice | System of the new machine (help: Pick the system it has.): Linux, macOS, Windows |
| Join choice | How the machine joins: Run a command, This PC (only while the controller PC is not in the pool), Over SSH, Installer file |
| Join code line | The join code is made when you go on. It works once and runs out after 15 minutes; then crsp makes a new one for you. |
| System note | Linux: Needs Docker and a user that may use sudo. / macOS: Needs Apple silicon; crsp installs Tart for macOS jobs. / Windows: Run it in an Administrator PowerShell. Jobs run as native Windows services. |
| Add a machine buttons | Next, then Get the command / Download the installer / Connect and install (busy: Waiting for the machine); This PC: Add this PC. Done: Back to Pool |
| Add a machine place | Pool > Add a machine; lead: Run one command on the computer. It joins the pool, crsp makes its runners and the machine shows up in Pool. |
| Windows note | Copied command: Run the command in an administrator terminal. / Over SSH: A Windows machine needs the OpenSSH server, and the user must be an administrator. |
| SSH fields | Host, User, SSH port, then User and password (help: Kept in memory for this join only, used for sudo too, never stored.) or SSH key file (help: Paste the content of the private key file. crsp uses it once for this join and never keeps it. The user needs sudo without a password. On Windows: the user must be an administrator.) |
| SSH errors | Enter the host name or address. / Enter the user name. / Type the password. / Paste the SSH key file. |
| Sign in refused (CRSP823) | Shown as the problem line of the Sign in step; the form keeps the user and the host. Wrong password: The user name or password is not right for {name}. / Wrong separate sudo password: The sudo password is not right for {name}. / A key file the machine does not accept: The key file is not accepted by {name} for {user}. / Not an administrator (Linux, macOS and Windows; nothing ran): {user} is not an administrator on {name}. Sign in as one. |
| Review facts | System, How it joins (A copied command / Over SSH as {user} on {host} / A downloaded installer), Join code (Lasts 15 minutes and works once) |
| Review lines | crsp signs in once with your key, runs the install command and signs out. The key is not stored. / Next you get one command with the join code in it. Run it on the machine. / Next you get an installer file for this system with the join code in it. Open it on the machine, then delete the file. |
| No command | The controller gave no command for this system (CRSP818). The line is the controller's reason in plain words, or: The controller could not make a command for this system. Then: Go back and pick Installer file or Over SSH. The primary Get the command is off and shows the reason. The controller's reasons: This controller build has no agent installers, so it cannot give a command for a PC without crsp. Use the installer file or Over SSH. / The installer for {Windows, Linux or macOS} could not be found. Check that the controller can reach the release, or use the installer file or Over SSH. / The installer information for {system} is not valid, so no command is given. Use the installer file or Over SSH. / This controller has no certificate fingerprint to pin the installer download to. Use the installer file or Over SSH. |
| Sign in over SSH (LOOK379, D668) | The pane that holds the SSH fields. Host (help: A name or an IP address the controller can reach, for example build-box.lan or 192.168.1.20.), User (help: An account on the machine that may use sudo without a password. On Windows: An administrator account on the machine.), SSH port (help: 22 unless the machine's SSH server uses another port.), SSH key file (help: Paste the content of the PRIVATE key file, for example ~/.ssh/id_ed25519. It starts with the line BEGIN OPENSSH PRIVATE KEY. The matching public key must be in that user's authorized_keys file. crsp uses the key once for this join and never keeps it.) The password way is described under Sign in fields (LOOK391, CRSP823). |
| Joining: the command (LOOK379, D668) | Steps. Linux and macOS: On the machine, open a terminal as a user that may use sudo. / Paste the command below and press Enter. It asks for the sudo password. The code in it shows once. / Wait. The agent installs and connects, and this page moves on by itself. Windows: On the machine, open PowerShell as administrator: right-click PowerShell and choose Run as administrator. / Paste the command below and press Enter. The code in it shows once. / the same last step. When the controller gave no command: the controller's reason in plain words, then Go back and pick Installer file or Over SSH. |
| Joining: the installer (LOOK379, D668) | Steps. Find the file {name}. This page saved it when you pressed Download the installer. / Copy it to the machine, for example with a USB drive, a file share or scp. / Windows: On the machine, double-click it and accept the administrator prompt. macOS: On the machine, open it. If it does not open, run it with sh in Terminal. Linux: On the machine, open a terminal and run it with sh. It asks for sudo. / The join code inside works once and lasts 15 minutes. Delete the file after you use it. This page moves on by itself. |
| Done: the machine first (LOOK379, D668) | Under the Done banner: Name, System (Linux, macOS or Windows, then the architecture), CPU, Memory, Backends found, as plain facts in the body text size. Then what needs a decision. |
| Join command | crsp ran the install command over SSH. Waiting for the agent. |
| Installer saved | The installer is saved as {file name}. It holds a one-time join code, valid 15 minutes. Delete the file after you use it. Then, per system: Windows: On the machine, double-click it and accept the administrator prompt. Waiting for the agent. / macOS: On the machine, open it. If it does not open, run it with sh in Terminal. Waiting for the agent. / Linux: On the machine, run it with sh. It asks for sudo. Waiting for the agent. |
| Installer wait | Making the installer (the wait text while the file is made) |
| Installer failure | Could not make the installer. {reason} |
| Join steps | Waiting for the agent, Agent connected, Runners created, Machine ready; each says done, in progress or not yet |
| SSH question card | Title: Is this the host key? Line: Host {host} shows the key {fingerprint}. Action: Yes, sign in (busy word: Signing in) |
| SSH failure | Could not join over SSH. {reason} |
| Runner state | idle, busy |
| Runner counts | Idle, Busy, Not ready |
| Runner job | {repository} {job}, running {duration} |
| Repository column and fact | Last delivery: no delivery yet, delivered, delivery failed, delivery missed, no webhook, pool off; Last webhook delivery; Jobs are learned by: webhooks, polling |
| Webhook notes | The GitHub App of this controller has no webhook, so GitHub tells crsp nothing. crsp finds jobs by polling GitHub every 15 seconds, and jobs still run. Nothing needs fixing unless you want jobs to start at once. / GitHub did not tell crsp about a job; crsp found it by polling, so it ran a little late. The webhook of the GitHub App cannot reach this controller. In the GitHub App settings, check that the webhook address is public and starts with https, and look at Recent Deliveries for the red mark. |
| Polling notice | GitHub deliveries to this repository failed {n} times in a row, so crsp now polls GitHub for its jobs. Jobs still run, but they start a little later. |
| Polling button | Switch back to webhooks (busy word: Switching) |
| Polling failure | Could not switch back. {reason} |

## Agent recovery words

The words of the Recovery section and the State word of a machine whose agent needs recovery (operations R5.44, web-console R5.33).

| Word | Where and meaning |
|---|---|
| needs recovery | State word in the State column and in the facts of a machine whose agent needs recovery. |
| Recovery | The section title on the machine page. |
| The agent on this machine is too old to work with the controller. | Problem message when the reason is an old protocol. |
| The agent on this machine was asked to update an hour ago and did not. | Problem message when the agent is stuck on an old version. |
| Agent has, Agent needs, Since | The facts: the version the agent runs, the version the controller runs, and since when (a past time, Dates, times and numbers). |
| Recover | The one action. Admin only (busy word: Recovering). Locked after it worked. |
| Recovery is ready. The agent gets the update on its next call. | Done message after the call, and for a machine that is already armed. |
| Could not start recovery. {why} | Problem message when the call is refused or fails. |

## Offline runner cleanup words

The words of the action that deletes the registration of an offline runner whose machine cannot remove it (github-integration R5.33, web-console 4.5).

| Word | Where and meaning |
|---|---|
| Delete registration | The row action of a managed runner whose state is offline (Runners), and the action of its question card. Admin only (busy word: Deleting). |
| Delete {runner}? | The title of the question card. |
| The registration of offline runner {runner} on GitHub. | First line of the card: what goes. |
| Its record here, and its folder if its machine answers. | Second line of the card. |

## Registration lost words

The words of a runner whose registration GitHub deleted (runners R5.152, R5.153). crsp registers such a runner again once by itself; when that fails it shows the reason and the button.

| Word | Where and meaning |
|---|---|
| registration lost, registered again | The reason on the State of an idle runner that crsp registered again by itself. A note, not a problem. |
| GitHub deleted the registration of this runner | The reason on the State not registered of a runner whose listener says its registration is gone and that GitHub does not list. |
| registration lost, could not register again: {reason} | The reason on the State failed when crsp could not register the runner again, or GitHub deleted the registration again at once. {reason} is the plain reason of the step that failed. |
| its set-up did not finish; remove it and add it again | The reason on the State failed of a runner that stayed in creating with no set-up running. |
| could not be set up again: {reason} | The reason on the State failed when a new release tried once more to set up a runner whose set-up failed or did not finish, and that failed too (runners R5.155). |
| (crsp {version}) | Ends a failed reason that crsp wrote when it tried by itself: the release that tried. That release does not try again by itself; a newer one tries once. |
| registering this runner again failed | The reason the pool container keeps for a runner whose register again failed after its old files were removed; it shows as not registered until it is registered again. |
| Register again | The row action (Runners) of a managed runner that is not registered, failed with a lost registration or a set-up that did not finish, or whose pool registration failed, and on its page. Admin only (busy word: Registering). |
| Could not clean up. {why} | Problem message under the list or the page when Clean up now is refused or fails. |
| Could not register again. {why} | Problem message under the list or the page when the press is refused or fails. |
| Start | The row action (Runners) of a managed runner whose service is stopped, and on its page next to the reason. Admin only (busy word: Starting). |
| Could not start. {why} | Problem message under the list or the page when the start is refused or fails. {why} is the reason the runner service gave, for example that it started and stopped again at once (runners R5.156, R5.157). |

## Device Flow words

The words of the one GitHub App setting that `crsp login` needs (github-integration R5.116).

| Word | Where and meaning |
|---|---|
| Device Flow is off for the GitHub App, so crsp login cannot sign anyone in. Turn on "Enable Device Flow" in the App settings on GitHub. | Needs-you message on the Overview while GitHub says the setting is off. |
| Open the App settings | The button of that message. It opens the App's settings page on GitHub in a new tab. Absent while the App's slug is unknown. |
| Device Flow is off for this controller's GitHub App. Turn on "Enable Device Flow" at {url}, then run crsp login again. | The CLI error of `crsp login` (exit 1). Without a link, {url} is replaced by: in the App's settings on GitHub (Settings, Developer settings, GitHub Apps). |

## GitHub App key words

The words of Settings, GitHub App, where the owner replaces the App private key (github-integration R5.7).

| Word | Where and meaning |
|---|---|
| GitHub App | The tab. |
| GitHub App key | The section title. |
| New private key file | The file field. Help: The file you download from the App's page at GitHub. crsp checks it with GitHub first and keeps the old key if GitHub refuses it. |
| Replace key | The one action. Owner only (busy word: Replacing). |
| Choose the private key file from GitHub. | Mistake when no file, an empty file or a file over 16 KiB is chosen. |
| The new key is in use. | Done message after the controller stored the key. |
| Could not replace the key. {reason} | Problem message when the call is refused or fails. The reason never holds the key. |

## Pool per organization words

The words of the section on the repositories screen (github-integration R5.21).

| Where | Word |
|---|---|
| Section | Pool per organization |
| Lead | Organization runners work in one runner group that only the repositories with the pool on can use. Only an owner of the organization on GitHub can turn this on. Personal accounts keep repository runners. |
| Columns | Organization, Runners, Runner group, Repositories in the group, Org runners |
| Switch | Organization runners for {organization} (the switch saves at once; words On and Off) |
| Status | organization runners, repository runners |
| Reason, not available | The pool per organization is not available here. / the reason the controller names, for example that the App lacks the organization runner permission |
| Failure | Could not change the pool. {reason} |
| Refusal | you are not an owner of the {organization} organization in GitHub. |

## Images on a machine words (IMG9)

The section *Images on {machine}* of the Images tab (caches R5.55, web-console R5.197). Built from the shared Section, Table, Status, Button, Cluster, Stack, Message, Empty and Text parts; no rule, token or component changed.

| Where | Word |
|---|---|
| Section title | Images on {machine} |
| Column heads | Image, Layers, crsp version, Size, State |
| Layers cell | {layer names}; base only |
| Version cell | {version}; unknown |
| State: in use | In use |
| State: building | Building · {elapsed} (for example Building · 2 min 5 s) |
| State: ready | Ready; Ready · switches when idle |
| State: cached | Cached |
| State: stale | Stale |
| State: failed | Failed (the reason opens under the row button Why) |
| Row button | Why |
| Buttons | Rebuild now (busy: Rebuilding, or Building while a build runs); Delete unused (busy: Deleting) |
| Reason, no unused image | Every image is in use or the newest. |
| Reason, machine | The machine is offline or its agent is too old to do this. |
| Note while a build runs | The new image builds beside the running one. The pool switches to it when it is idle. |
| Empty | Nothing built on this machine yet. The first runner builds its image. |
| Action failed | Could not do that. {why} |

## Image profile words (CRSP457)

The words of the pane *Image profile* on a repository's page (registry R5.77, R5.78; owner decision D197).

| Where | Word |
|---|---|
| Pane title and field | Image profile |
| Help | The tools the pool image of this repository starts with. |
| First row | Let crsp decide, with the line: The profile of the stack, or {base profile title}. |
| Row line | Adds {tools with versions, then layer names, comma separated}. (Go 1.24.0, Node 22.11.0, pnpm 10.34.5, Python 3.13.0, Rust 1.84.0; an unknown tool keeps its own name.) |
| Row line, base profile | Adds nothing. |
| Services line (note under the choice) | Starts {service name} ({image}), comma separated. |
| Services line, none | Starts no services. |
| Action | Use this profile; busy: Saving |
| Off reason, nothing changed | Pick another profile first. |
| Done | Image profile saved. The pool image builds again with its layers. |
| Failure | Could not save. {reason} |
| Load failure | the image profile |

## Image profile per repository words (LOOK236)

The words of the pane *Image profile per repository* on the Profiles tab of Images (`/pool/configuration/images?tab=profiles`); it replaces the fold *Image for each repository*. The row is the shared setting row.

| Where | Word |
|---|---|
| Pane title | Image profile per repository (with the count of repositories) |
| Row name and select label | the short repository name (ci-runners for luis-mc/ci-runners) |
| First choice, and the default | Let crsp decide |
| Default line | Default: Let crsp decide |
| Mark, same | (nothing; LOOK330: a value at its default adds no line) |
| Mark, different | Use the default (button) |
| Row button, opens the extra packages | Extra packages |
| Extra packages dialog | Title: Extra packages of {repository}; field Extra packages; help: System packages, one for each line, for example ffmpeg. Add packages only when a job needs one the workflows do not install.; Save packages (busy word: Saving) |
| Action bar | Nothing changed yet. / Unsaved changes ({n}); Cancel; Save profiles (busy word: Saving) |
| Empty | No repository yet. Add one to choose its image profile. |
| Failures | Could not save the profiles. {why}; Could not save the packages. {why}; load failure: the repositories |

## Runs-on pull request words

The words of the pane *Switch to crsp runners* on the Repositories list and on a repository's page (github-integration R5.113, web-console R5.123).

| Where | Word |
|---|---|
| Pane title | Switch to crsp runners |
| Lead, one repository | crsp opens one pull request on this repository. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges. |
| Lead, all | crsp opens one pull request on each repository with the pool on. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges. |
| Action | Switch to crsp runners (one repository), Switch all to crsp runners (all); busy: Reading the workflows |
| Open | Open the pull request (one), Open the pull requests (several); busy: Opening |
| Preview line | {n} file changes in {repository}. / {n} files change in {repository}. / Nothing to change in {repository}. / Could not read {repository}. {reason} |
| Code block label | Change in {repository}: {file} / Change to copy in {repository}: {file} (copy mode) |
| Skipped | Not changed (runs-on is not on one line): {jobs} |
| No repository | No repository has the pool on. |
| Done | Pull request opened on {repository}. / A pull request is already open on {repository}. / Nothing to change in {repository}. / the reason the controller sent, as a needs-you message, never Done (CRSP707) |
| Nothing to switch (LOOK117) | All jobs run on crsp. (a quiet line on a repository's page, in place of the pane, when no runs-on line is on a GitHub-hosted runner) |
| Link | Open on GitHub |
| Failure | Could not read the change. {reason} / Could not open the pull request. {reason} |
| Mode choice (CRSP707) | How the change reaches {repository} (label); Open a pull request / Show the change to copy (the two choices) |
| Copy mode | This repository is set to show the change to copy by hand. Choose the pull request first. (one repository, a needs-you message) / {n} of {m} repositories show the change to copy, so Switch all opens no pull request on them: {repositories}. (all) |
| Choose | Choose the pull request / Choose the pull request for {n} repositories; busy: Saving |
| Mode failure | Could not save the choice. {reason} |
| Permission missing (CRSP640) | crsp needs permission to change workflow files. Give the GitHub App Workflows, Contents and Pull requests at write, and accept them on the installation. (a needs-you message with the grant guide beside it; Open the pull request is off with the reason *crsp needs permission to change workflow files*; the guide's own words are the grant words) |

## First machine words

The words of the setup step "Add the first machine" when a machine is already in the pool (machines R5.1, web-console 4.1).

| Word | Where and meaning |
|---|---|
| This PC, {host name}, is in the pool. | Done message when the controller's own machine is in the pool. |
| Add the first machine is done. | Done message when a machine is in the pool and it is not the controller's own. |
| Add another machine | The one action. It opens the Add a machine wizard for other computers. |

## Half-registered runner words

The Remove button of two Doctor findings: a GitHub runner no machine runs, and a runner record GitHub does not list (doctor R5.50, runners R5.94). Remove here takes only that one registration or record away, and the card says so.

| Word | Where and meaning |
|---|---|
| Remove | The one button of each finding and the action of its card. Admin only (busy word: Removing). |
| Remove {runner} from GitHub? | Title of the card for a GitHub runner no machine runs. |
| No machine runs this runner. Only this registration is removed from GitHub. | Intro of that card. |
| The registration of runner {runner} on GitHub | The line the card lists for it. |
| Remove the record of {runner}? | Title of the card for a record GitHub does not list. |
| GitHub does not list this runner, so it cannot take jobs. Its record is removed from crsp. | Intro of that card. |
| The record of runner {runner} in crsp, and its service and folder on the machine | The line the card lists for it. |
| {runner} on GitHub belongs to no machine | Title of the first finding. |
| {runner} is not registered on GitHub | Title of the second finding. |
| {runner} cannot write its shared tool folders | Title of the finding that a runner user cannot write cargo-target, cargo-home, rustup-home, xwin or the tool cache (doctor R5.51, caches R5.57). Its fix is a command shown as text. |
| {runner} can write its shared tool folders | The same finding when it is fine. |

## Runner state words

The state word of a runner on the Runners screen (web-console R5.23, runners R5.79; UX-19). A word other than idle or busy shows its reason in a muted line under it.

| Word | Meaning and reason line |
|---|---|
| idle | GitHub lists the runner online and not busy, and its service runs. No reason line. |
| busy | GitHub says the runner has a job. No reason line. |
| not registered | GitHub does not list a runner with this name. Reason: "GitHub does not list a runner with this name". |
| stopped | The service of the runner is stopped or missing. Reason: "its service is stopped" or "its service is not on the machine". |
| offline | GitHub lists the runner offline. Reason: "GitHub reports it offline". |
| unknown | GitHub could not be read. Reason: "GitHub could not be read, so the state is not known". |
| failed | The runner did not start. The reason line is the reason of the failure. |
| offline, with "Waiting for GitHub to release the old session, until {time}" | After a hard restart GitHub still holds the runner's old session for a few minutes. A wait, never a failure (runners R5.95). The reason line ends with the time the wait is over. |
| offline, with "GitHub still holds the old session of this runner after the wait window; look for a second listener or another machine that uses this runner name" | The wait is over and GitHub still refuses the session (runners R5.95). |
| Remove | The action on the row of a failed runner (busy word: Removing). Asks first in the question card, which names the runner (UX-9, UX-62). |

## Linux on a Windows machine words

The words of Add runners and the machine list for a Windows machine whose container engine runs Linux containers (runners R5.47, machines R5.18).

| Word | Where and meaning |
|---|---|
| Windows, runs Linux containers | The System column of the machine list for a Windows machine with Docker Desktop on WSL2. |
| Linux runners on this Windows machine run in containers, through Docker. The container backend must be allowed on the machine. | Note in Add runners when the chosen machine runs Windows and the system is Linux. |
| The container backend is not allowed on this machine. Linux runners here need it. | Problem on Add runners step 1 when the system is Linux, the machine runs Windows and the container backend is off. It is also the reason Next is disabled. |
| Allow it on the machine | The button beside that message; it opens the machine page. |
| Nothing would be added with these choices. Change them and try again. | Problem on Add runners step 1 when the plan has no step, so Review is not reached. |
| {reason}. | A refusal of the plan, shown on Add runners step 1 with a full stop, so the user changes a choice. Try again after a failure goes back to step 1 with the reason in the same place. |
| This machine runs windows, not linux. | The reason a machine is greyed for a system it cannot run (also for a Windows machine without Linux containers). |
| WSL is installed but not ready; run wsl --install | Backend reason, shown only when WSL2 does not work and Docker does not run on it. It is written once. |

## List toolbar words

The words of the shared list toolbar (components 11 and 12, CRSP132).

| Word | Where and meaning |
|---|---|
| All | The first choice of a segmented filter. It shows every item. |
| {n} selected | In the toolbar, after Select all N and Clear, when something is selected. |
| {n} repository, {n} repositories | The count in the Repositories toolbar. The same pattern for machine, runner, image, cache and user. |
| Search images, Search caches, Search users | The labels of the search fields of Images, Caches and Users and roles. |
| Pool on, Pool off | The two choices of the Pool filter (with All). |

## Public repositories words

The words of the setting that lets the pool serve public repositories, and of the screens that show it (web-console R5.68 to R5.70, CRSP131).

| Word | Where and meaning |
|---|---|
| Enable for public repositories | The switch in Settings, Repositories. Off by default. |
| Off: the pool serves private repositories only. Keeping repositories private is safer. | Line under the switch while it is off. |
| On: the pool can serve public repositories you turn it on for. Jobs from forks stay refused. | Line under the switch while it is on. |
| Are you sure? | Title of the question card for both directions. |
| Turning this on lets the pool serve public repositories. | Intro of the question card when turning on. |
| Anyone can open a pull request on a public repository. / A self-hosted runner runs that code on your machines. / Jobs from forks stay refused. / Secrets, caches and files on the machine could be reached. / Keeping your repositories private is safer. | The five lines of the question card when turning on. Primary: Turn on. Busy word: Turning on. |
| Turning this off stops the pool for public repositories. | Intro of the question card when turning off. |
| {n} public repositories use the pool now. Their runners are drained and removed, and their pool is switched off. The settings are kept. | The line of the question card when turning off ({n} is public_on_pool; the singular uses repository, uses, Its and its). Primary: Turn off. Busy word: Turning off. |
| No public repository uses the pool now. Nothing is stopped. | The line of the question card when turning off and none is on the pool. |
| The pool was switched off for {n} public repositories. Their settings are kept. | Done message after turning off. |
| Types: Private (default) / Types: Private & Public | The line near the title of Repositories. The value links to the setting. |
| Visibility, Private, Public, Internal | The column and its values. |
| Public repositories are off, so the pool does not serve this one. | The reason in a greyed public row. Link: Turn on public repositories. |
| Use pool | Primary action of the action bar on Repositories, for the ticked repositories. Also the action on a repository's page. |
| Stop using pool | Primary action of the action bar on Repositories when every ticked repository already uses the pool. Also the action on a repository's page. |
| Nothing selected | Status line of the action bar on Repositories while nothing is ticked. |
| {n} selected | Status line of the action bar while {n} rows are ticked. |
| Tick the repositories that should use the pool. | Reason of the disabled Use pool while nothing is ticked. |
| Discard changes? | Title of the question when the person leaves an edit screen with unsaved changes. Body: You changed this page and did not save. If you leave now, the changes are lost. Answers: Keep editing, Discard. |
| Changed | The mark on a field whose value differs from what is saved. |
| Unsaved changes ({n}) | Status line of the action bar on an edit screen while {n} things differ from what is saved. |
| Nothing has changed yet. | Reason of the disabled Save in the action bar while nothing differs from what is saved. Read out for a screen reader; not drawn beside the button (LOOK114). |
| Saved | Status of the action bar after a save that left nothing changed; shown a few seconds, then quiet (LOOK114). |
| Change a setting to save. | Reason of the disabled Save on a machine's page while nothing differs from what is saved. |
| Public repositories are off. Turn them on in Settings first. | The reason of a disabled Use pool, and of a repository that Add runners cannot choose. |
| Public repositories are off: {names}. Turn them on in Settings first. | The reason of the disabled Turn on N repositories when the selection holds a public one. |
| {n} public repositories are not listed: public repositories are off. Turn them on in Settings to use the pool there. | Note in Turn on the pool. Action: Open the setting. |
| Fix it | The link in the list from a repository with a Problem to its page. |
| Turn on public repositories, Turn off the pool | The two actions of the Problem of a public repository that uses the pool while the setting is off. |

## First run in the console words

The words of the first-run fixes (web-console 4.1 and 4.3, CRSP124). The console does everything; no step sends the user to a terminal or to GitHub's settings.

| Word | Where and meaning |
|---|---|
| First run: step {n} of 3, {what}. | The guide bar (LOOK446, D812). Replaces "First run is not finished. Next: {step}." See "First run checklist and guide bar, LOOK446". |
| Add a repository | The button that opens GitHub's install page for the App in a new tab (Repositories, Turn on the pool). Busy word: Opening GitHub. |
| Install the App on an organization | The same button in Add runners, when the App is on no organization. |
| GitHub is open in a new tab. Pick the account and the repositories there, then come back to this tab. The list refreshes by itself. | Note under the install button after it opened GitHub. |
| GitHub saved the App installation. The list below is read again. Tick the repositories you want and press Use pool. | Done message on Repositories after GitHub's return with setup_action install or update. Action: Use pool. |
| GitHub sent the install request to an owner of the account. The repositories show here when they approve it. | Needs-you message after the return with setup_action request. |
| No repository is waiting. Install the App on a repository to turn the pool on for it, or open Repositories to see the ones that already use it. | Needs-you message in Turn on the pool when no repository is free. |
| {n} runners failed. The State column says why. Tick one and press Delete, then add runners again. | Needs-you message in Runners. |
| {n} runners failed. The State column says why. Press Register again on its row, or tick it and press Delete, then add runners again. | Needs-you message in Runners when every failed runner offers Register again. |
| {n} runners failed. The State column says why. Press Register again on a row that offers it. Tick any other one and press Delete, then add runners again. | Needs-you message in Runners when only some failed runners offer Register again. |
| {ready} of {total} runners ready | Pool status in the header when a machine is online but a runner cannot take a job. Failed tone at 0 ready, waiting tone else. |
| See why | Link beside the pool status, to the Doctor. |
| The container engine on {machine} does not answer. | Under the State of an offline container runner whose machine is online and reports no container engine. |
| Fix the engine | Link under that sentence, to Get this machine ready on the machine. |
| The doctor is looking at the pool now. | Doctor, while its first run goes. |
| {machine} did not answer in time. Its container engine does not answer. Restart Docker Desktop on {machine}, or start the engine, then press Try again. | Get this machine ready, step Look, when the check gets no answer in 60 seconds. |
| The container engine does not answer. | Detail of the engine item when the machine could not read its engine in time; the offer is Start Docker. |
| {finding title}. {fix text} | Overview, the worst finding of the Doctor (failure first), with Open. |
| Clear search and filter, Clear search and filters | The action of the "hidden by the search" note in Machines and Runners. |
| Runners list columns and filter groups (LOOK71) | Columns: Name, Type, Size, System, State, Current job, Managed (the value `yes` or `no`, never a button), then the row action column. Select all N and Clear sit in the filter row; `N selected`, `Delete N runners` and the primary `Add runners` sit in the foot action bar (CRSP426). Type, Size and System are tags (`Tag`): Type is the isolation word (container, VM, microVM, persistent), Size is small, medium, large or xl (*not set* without one), System is Linux, Windows or macOS. Filter groups, each named by its label: System (Linux, Windows, macOS), Isolation (container, VM, microVM), Kind (persistent, ephemeral), Size (small, medium, large, xl). The runner page shows Labels and Created. |
| Tick {backend} | The action that ticks an installed backend that is not turned on (machine page). |
| {backend} is installed and works on this machine, but is not turned on. Tick it and press Save so this machine can run its runners. | Needs-you message on the machine page. |
| {backend} is installed on this machine but not turned on. Open the machine, tick it and press Save to let it run runners. | Needs-you message on Done of Add a machine. Action: Open the machine. |
| Remove this machine | The section of the Remove button, with: "Removing takes the machine and its runners out of the pool. Jobs that run there finish first. The agent stays installed on the machine." |
| Open Machines | The one primary on Done of Add a machine when it is not part of the first-run checklist. |
| Runners are added to one repository. An organization appears here when the App is installed on one. | Note in Add runners when the App is on no organization. |

## Docker disk words

The words of the Docker disk section on the machine page (caches R5.51 to R5.54, machines R5.66). The section shows only for a machine whose agent found a Docker Desktop disk file, or whose choice is On or Off.

| Word | Where and meaning |
|---|---|
| Docker disk | The section title on the machine page. |
| Make Docker's disk smaller | The name of the one-choice list. Values: Automatic, On, Off. Saved at once. |
| On for a Windows machine with a Docker Desktop disk file. Off for the others. | Help under Automatic. |
| Makes the disk smaller when the numbers below say so. | Help under On. |
| Never makes the disk smaller by itself. | Help under Off. |
| Start when this much can be reclaimed | The name of the number field, in GiB. The default is 30. |
| Wait until the machine has been idle for | The name of the number field, in minutes. The default is 30. |
| No job runs or waits for its runners. | Help under the idle field. |
| It starts at any hour, once the machine has been idle for that long and that much can be reclaimed, and at most once a day. New jobs wait in the queue while the disk is made smaller. No job is stopped. | The note at the end of the section. It says when the compact runs. |
| Now | The facts line with the state word. |
| Disk file, Docker uses, Can be reclaimed, Last time | The other facts lines. Sizes as in Dates, times and numbers. Last time is a date, a time and the sizes, or the failure. |
| Making the disk smaller | State word while the compact runs. |
| Off | State word: the policy is off for this machine. |
| Done today | State word: it ran in the last 24 hours. |
| Waiting: the machine is offline | State word. |
| Waiting: the machine is paused or not taking jobs | State word. |
| Waiting for the agent to look at the disk | State word before the first report. |
| Waiting: less than the limit can be reclaimed | State word. |
| Waiting: jobs run or wait here | State word. |
| Waiting: not idle long enough | State word. |
| Waiting: another change is running | State word. |
| Cannot: the agent has no administrator rights | State word, shown as a failure. |
| Not looked at yet | State word when no look was made. |
| The agent on this machine does not run as administrator, so it cannot make Docker's disk smaller. Install the agent again from an administrator window, or turn this off. | Problem message under the facts. |
| Turn off | The action beside that message. Saves Off. |
| Could not save. {why} | Problem message when a change was not saved. |
| Make the disk smaller now | The button that starts the compact by hand (caches R5.58). Busy label: Making the disk smaller. Disabled with the reason when the agent has no administrator rights or the compact is running. |
| Make Docker's disk smaller on {machine}? | Title of its question card. |
| The machine is drained first. The disk is made smaller when the running jobs have ended. | Intro of the card. |
| Can be reclaimed: {size} | First line of the card: the file size minus what Docker uses. |
| New jobs wait in the queue; no job is stopped | Second line of the card. |
| Docker restarts, and the machine takes jobs again when it is done | Third line of the card. |
| Make smaller | The confirm button of the card. Busy label: Starting. |
| {machine} is making Docker's disk smaller ({size} on disk, {size} used). New jobs wait in the queue and start again when it is done; no job is stopped. | Notice to the projects, before. |
| {machine} made Docker's disk smaller: {size} to {size}. Jobs take the machine again. | Notice to the projects, after. |
| {machine} could not make Docker's disk smaller: {why}. Jobs take the machine again. | Notice to the projects, on a failure. |

## GitHub grant words

The words of the shared part that guides a missing App permission or repository access (github-integration R5.86, web-console R5.93, CRSP139). Permission words: Secrets (write), Variables (write), Administration (write), Actions (read), Contents (read), Metadata (read), Organization runners (write).

| Word | Where and meaning |
|---|---|
| The GitHub App needs {permissions}. Nothing is lost: do the steps below, one at a time. | Needs-you message above the step list. |
| Install the App on the account | Label of the install step. Text: Pick the account and the repositories on GitHub. Done: The App is installed. |
| Ask for {permissions} on the App page | Label of the ask step. Text: On the App page, under Repository permissions, set the access to Read and write. Done: The App asks for it. |
| Accept the new permissions on the installation: {permissions} | Label of the accept step. Text: On the installation page, press Accept new permissions. Done: The installation accepted it. |
| done, missing | The state word of a step. |
| Do this after the step above. | Text of a missing step that is not next. |
| Install the App on GitHub, Ask for it on GitHub, Accept it on GitHub | The one primary action; it opens the page of the next missing step in a new tab. |
| GitHub is open in a new tab. Do the step there, then come back to this tab. It checks again by itself. | Note after the action is pressed. |
| Checking GitHub. | Note while it reads GitHub. |
| Could not check GitHub. {reason} | Problem when the check fails; the next check tries again. |
| Ready. {permissions} granted. | Done message when everything is granted. |

## Update dialog words

The dialog the tray opens when a newer stable release is found (tray R5.43, operations R5.87, CRSP147). It stays until answered. The buttons are Not now and Update to {version}, and the link is What changed (action vocabulary).

| Word | Where and meaning |
|---|---|
| Updated to {version} | Tray notice, once per version, after a successful update. |
| CI Runners Shared Pool {version} is the newest stable release. | Tray notice when Look for updates finds nothing newer. |
| Update to {version} waits for the {n} running jobs to finish. It stops none. | Line of the dialog when jobs run; names how many. |

## GitHub error words

The words of the repositories page when the list is the last copy because the read from GitHub failed (github-integration R5.89 and R5.89, web-console, CRSP148). Say what GitHub really said (UX-28).

| Word | Where and meaning |
|---|---|
| Your GitHub sign-in ended. Sign in with GitHub again to refresh the list. | Needs-you message; the sign-in is memory-only and ended, GitHub itself is fine. |
| GitHub could not be reached. | Needs-you message when no answer came. |
| GitHub refused ({status}): {message}. Grant the permission in the guide below. | Needs-you message when a permission is missing. |
| GitHub answered {status}: {message}. | Needs-you message for any other GitHub error, with GitHub's own status and words. |
| The list could not be refreshed. | Needs-you message when no reason is known. |
| The list is the last copy, from {when}. | Second sentence of each message above; without a time: The list is the last copy. |

## Network words

The words of Settings > Console > Network and of the dialog that chooses the controller address (operations R5.90, OPS14).

| Word | Where and meaning |
|---|---|
| Network | Section title. |
| Choose an address | Primary action in the section and in the Needs-you box; opens the dialog, and is its title. |
| Use this address | Primary action of the dialog; busy word Saving, then Restarting. |
| Listening on | Fact: the address the controller listens on now. |
| Chosen, after the next restart | Fact: the stored choice is not yet the running address. |
| This PC's network address | Choice (recommended), with its address on line 2; description: Runners and machines on your network, and containers on this PC. |
| Docker and WSL on this PC only | Choice: containers and WSL on this PC, no other machine. |
| Another address | Choice: opens the box Address as host:port. |
| Address as host:port | Box label; help: an address of this PC, port 8460 unless written. |
| The controller restarts once when you press Use this address. Running jobs finish first. | Line in the dialog. |
| Waiting for running jobs to finish, then the controller restarts on {address}. No job is stopped. This page reopens here when the controller answers. | Note while it waits. |
| The controller answers on {address}. It also keeps 127.0.0.1 for this console and the tray. | Done. |
| This address is set by CRSP_LISTEN_ADDR on this PC, so it cannot be changed here. | Note when the environment decides. |
| Could not use this address. {reason} | Problem when the address is refused. |
| The controller did not listen on the new address. {reason} | Problem when it restarted but could not bind. |
| Add this sign-in address to your GitHub App | Title of the guided step, in the dialog before the switch (github-integration R5.8, OPS16). |
| GitHub only signs people in on addresses the GitHub App knows. It does not know this one yet. Add this callback URL to the App: copy it, open the App's settings on GitHub, and under Callback URL choose Add Callback URL. | Text of the guided step, with the box Callback URL (Copy) and the action Open the App on GitHub. |
| Callback URL | Label of the copyable box. |
| Open the App on GitHub | Link button to the App's settings page, github.com only. |
| When you have added it, press Try again. The controller then tries a sign-in for {address} and switches to it. Until then it stays on {address}. | Line in the guided step; Try again is the primary action, busy word Asking GitHub. |
| GitHub does not know this address yet. Pressing Try again before you added it changes nothing. | Note in the guided step. |
| Could not check the address. {reason} | Problem when GitHub could not be asked. |
| Sign-in does not work on {address} yet. Open the console on the PC that runs it at http://127.0.0.1:8460, or add this address to the GitHub App. | Needs-you message on the sign-in page; the guided step follows and the action is Try again. |
| {login} is not on the list. Ask the owner to add you. | Problem message on the sign-in page, code not_allowed (github-integration R5.11, OPS17). |
| The sign-in took too long or was already used. Try again. | Problem message on the sign-in page, code state_missing (github-integration R5.8, OPS17). |
| The sign-in started on another address. Try again from this address. | Problem message on the sign-in page, code state_mismatch (github-integration R5.8, OPS17). |
| Sign-in does not work on this address. Use https, or http://127.0.0.1 on the PC that runs the controller. | Problem message on the sign-in page, code address_refused (github-integration R5.8, OPS17). |
| GitHub did not accept the sign-in. Try again. | Problem message on the sign-in page, code exchange_failed (github-integration R5.8, OPS17). |
| GitHub did not say who you are. Try again. | Problem message on the sign-in page, code user_failed (github-integration R5.8, OPS17). |
| The controller could not start your session. Try again. | Problem message on the sign-in page, code session_failed (github-integration R5.8, OPS17). |
| The sign-in could not return to the address you started on. Try again. | Problem message on the sign-in page, code handoff_failed (github-integration R5.8, OPS17). |
| This controller has no GitHub App yet. Open the setup page to create it. | Problem message on the sign-in page, code no_app (github-integration R5.8, OPS17). |
| The OS secret store is not available. See the doctor. | Problem message on the sign-in page, code secret_store_unavailable (github-integration R5.8, OPS17). |
| Sign-in failed. Try again. | Problem message on the sign-in page, code sign_in_failed (github-integration R5.8, OPS17). |

## Repositories list: groups and inactive types

The words of the Repositories screen when the list is grouped by owner and hides repositories of an inactive type (web-console, LOOK5; owner decisions LOOK D15 and D16). Active types today: Private.

| Word | Where and meaning |
|---|---|
| {owner} | Group heading row, with a tick box that selects the whole group. |
| {n} repositories · {m} use the pool | Under the owner; `1 repository` when n is 1. |
| {n} public repositories are not listed: the pool serves private repositories only. | Note line above the list while public repositories are not an active type. |
| List them too | Link in the note: shows them, in grey, in their groups. |
| Change active types | Link in the note: opens the active-types setting. |
| {n} public repositories are listed in grey: the pool serves private repositories only. | The note line while they are listed. |
| inactive type | Tag after Public on a listed public repository that is not an active type (UX-70). |
| Hide them | Link in that line: lists private repositories only again. |
| {n} private repositories | Count beside the toolbar; `{n} private & public repositories` when public is active or listed. |

## Chart words

The fixed words of the waterfall, job graph and charts (components 50 to 55, RES15). Every other word comes in through props.

| Word | Where |
|---|---|
| Show as table | The folded section under every chart that holds its text alternative. |
| now | Waterfall: the line and its legend ("now: 4 min"). |
| critical path | Waterfall and job graph: said in words for a job on the critical path. |
| Name, Detail | Waterfall table heads. |
| Job, Stage, after, Detail | Job graph: table heads; "Stage {n}" heads a stage; "after: a, b" under a job. |
| Series, When, Value, Range, Note | Trend chart table heads. |
| Day, Total, Busiest hour | Heatmap table heads. |
| Mon, Tue, Wed, Thu, Fri, Sat, Sun | Heatmap day labels on the grid (the narrow column); the table under it keeps the full weekday. |
| forecast, actual, forecast = actual | Forecast chart axes and the diagonal's legend; table heads. |
| inside the forecast range, outside the forecast range, no range | Forecast chart: said for each job. |
| lowest, highest, last, values | Chart and sparkline text alternatives ("5 values, last 4 s"). |
| no data yet | A sparkline, heatmap or forecast chart with nothing to draw. |

## Timeline words

The fixed words of the slot timeline (component 77, LOOK58). Every other word comes in through props.

| Word | Where |
|---|---|
| running, waiting for a runner, waiting for room, reserved, forecast, no runner fits, timer ran out, done, failed | The nine states: each with its glyph in the legend, on the bars and in the table. |
| States | Name of the legend list. |
| now {time} | The label of the now line on the axis. |
| ● Auto | The Auto button while the chart follows now (pressed). |
| ○ Auto — paused at {time} | The Auto button after the reader scrolled; {time} is the end of what is shown. Pressing it follows now again. |
| {time}–{time} of {n} h | The range of the chart that shows, after the track. |
| Loading older jobs | Note while older jobs load. |
| Showing the last 24 hours | Note when no older jobs exist. |
| Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast. | The key hint under the chart (read with the chart). |
| Slot, Job, State, Start, End or forecast | Table heads under *Show as table*. |
| now, about {time}, about {time} to {time} | The End or forecast cell of a running job and of a forecast. |
| {slot}: no jobs, {slot}: {job}, {state} | What a screen reader says for one line of the text form (CRSP474). |

## Scroller words

The fixed words of the horizontal scroller (component 93, UX-97). The range text comes in through props.

| Word | Where |
|---|---|
| Scroll left, Scroll right | The names of the arrows `◂` and `▸`. |
| Scroll position: {area} | The name of the track for a screen reader. |
| Code, Table, Diagram | The names of the scroll areas of running text. |
| Command log lines | The name of the terminal body's scroll area. |
| slot 1 | A slot row of the slot timeline, under the machine's heading (UX-99). |

## Ordered list words

| Word | Where |
|---|---|
| Move {item} up | Name of the icon button ↑ on a row. |
| Move {item} down | Name of the icon button ↓ on a row. |
| {item} moved to place {n} of {total}. | Live line after a move. |

## Account menu words

The words of the account menu at the top right and of the Users and roles intro (web-console R5.95, LOOK15).

| Word | Where and meaning |
|---|---|
| GitHub sign-in: active until {HH:MM} | Menu line while the GitHub sign-in holds; the time is local. |
| GitHub sign-in: active | The same line when no end time is known. |
| GitHub sign-in: ended | The same line, amber status, after a restart or the 8 hours. |
| Sign in with GitHub again | Action in the menu when ended: signs out, then asks GitHub, then returns to this page. |
| Opening GitHub | Busy word of that action. |
| GitHub sign-in ended | Accessible label of the amber dot on the account button. |
| Who may use this console. Your own GitHub sign-in is in the {login} menu at the top right. | Intro line of Users and roles. |

## Update page words

The words of the small update page the tray opens (tray R5.43, web-console R5.96). The page is the shared wizard (component 4); the steps follow UX-30.

| Words | Used for |
|---|---|
| Updates | The Settings tab after Networking (LOOK43). It holds the Updates pane. |
| Update | Title of the page and name of the wizard. |
| Version {version} is ready. Running jobs finish first; the service restarts (about 1 min). | The Review line. It is also the text of the native fallback box. |
| Update to {version} | The primary on Review. Busy word: Updating. |
| Not now | The left button on Review: nothing starts. |
| Running jobs are safe. | Line under the progress bar while the update works. |
| Hide | Closes the window while the update goes on. It stops nothing. |
| Downloading, Waiting for jobs, Installing, Restarting | The work steps, in the order the service goes through them. |
| Downloading {n}%, Waiting for running jobs to end, Installing {n}%, Waiting for another installer, Restarting the service | The live line of the current step. |
| The service is restarting. This page waits for it. | Note while the service is down for the install. |
| Updated to {version}. | The Done message. |
| Close | The primary on Done, and the left button after a failure. |
| Open Updates | The left button on Done: opens Settings, Updates. |
| The update did not finish. {reason} The running version stays. The log is {path}. Open the log folder from the tray menu. Then try again. | The failure message. |

## Native update window words

The words of the native update window on Windows (tray R5.46 to R5.49). The steps and buttons follow UX-30 and UX-71; the web page of the same update is in Update page words.

| Words | Used for |
|---|---|
| Update - CI Runners Shared Pool | The title of the window. |
| Update to {version} | The heading on Review. |
| Version {version} is ready. You run {version}. | First line on Review. |
| Running jobs finish first, then the service restarts (about 1 min). No job is stopped. | Second line on Review. |
| Not now, Update to {version} | The two buttons on Review. Update to {version} is the main one and the default. |
| Starting the update. | The line between pressing Update to {version} and the first answer. |
| Downloading {version} | The heading while it downloads; the bar shows {n}%. |
| The update is checked against its checksum and signature before it installs. | The line under the download bar. |
| Waiting for jobs | The heading while the machine drains. |
| {n} jobs run now. The update starts when they are done. | The job line; one job reads `1 job runs now. The update starts when it is done.` and none reads `The jobs on this machine are finishing. The update starts when they are done.` |
| This machine takes no new jobs meanwhile. No job is stopped. | The note while it waits. |
| Hide | Closes the window; the update goes on. The default while it works. |
| Cancel update | Stops the update while it downloads or waits for jobs. Busy word: Cancelling... |
| Installing {version} | The heading while it installs; the bar shows {n}% when the service knows it. |
| This cannot be cancelled. You can hide this window; the update goes on. | The note while it installs. |
| Waiting for another installer | The heading while another program holds Windows Installer (TRAY11). Indeterminate bar; the button is Hide. |
| {name} is installing. Windows installs one program at a time; this update starts when it finishes. | The note under it. {name} is the other installer; without a name it reads `Another program`. |
| Restarting the service | The heading while the service is replaced. It shows only once the installer has finished. |
| The service is replaced and starts again. This window waits for it. | The note while the service is down after the installer finished. |
| Updated | The heading on Done. |
| Now running {version}. | The Done line, and the body of the toast after an automatic update. |
| Close | The button on Done, Failed and Cancelled. |
| The update failed | The heading on Failed. |
| Still on {version}. | The line after the reason on Failed and after a cancel. |
| Log: {path} | The last line on Failed. |
| Update cancelled | The heading after Cancel update. |
| Up to date | The heading when nothing newer exists: the service says it is already the newest, or the version offered is not newer than the one that runs. Also the title of the tray notice. |
| Now running {version}. This is the newest stable release. | The line under Up to date; the button is Close. |
| Nothing changed. Still on {version}. | The line after a cancel. |
| CI RUNNERS SHARED POOL | The name in the band and in the installer bitmaps (capitals: the art is drawn in a 5 by 7 pixel font). |

The web window of macOS and Linux (TRAY7, tray R5.55) shows these same words on the same steps; nothing is added to the list above for it.

## First-start window words

The words of the first-start window of macOS and Linux (tray R5.56, owner decision D20): Welcome, Your choices, All set. The steps follow UX-30 and the buttons UX-71.

| Words | Used for |
|---|---|
| Welcome - CI Runners Shared Pool | The title of the window. |
| Step 1 of 3, Step 2 of 3, Step 3 of 3 | The small line above the heading. |
| Welcome to CI Runners Shared Pool | The heading on Welcome. |
| This computer can now run the jobs of your GitHub repositories. A small icon in the {where} shows how it is doing. | First line on Welcome. {where} is `menu bar` on macOS and `system tray` on Linux. |
| Two quick choices, then you are done. | Second line on Welcome. |
| Not now, Next | The two buttons on Welcome. Next is the main one and the default. Not now closes the window. |
| Your choices | The heading on the choices step. |
| Start at login | Tick box, on at the start. |
| The icon comes back every time you sign in. | The line under Start at login. |
| Open the console | Tick box, on at the start. |
| Sign in and set up your pool in the browser. | The line under Open the console. |
| Back, Save choices | The two buttons on the choices step. Save choices is the main one and the default. |
| All set | The heading on Done. |
| Click the icon in the {where} for the menu. Look for updates is there too. | First line on Done. |
| Start at login is on. Start at login is off. | The line on Done after the choice was applied. |
| Start at login did not change: {reason} | The line on Done when the entry could not be written. |
| The console is opening in your browser. | The line on Done after Open the console. |
| The console did not open: {reason} Use Open console in the menu. | The line on Done when the link could not be made. |
| menu bar, system tray | The place of the icon, by OS. |
| Close | The button on Done. |

## Shared Pool and Jobs words

The words of the seven-item menu, Shared Pool and the Jobs sub-sections (owner decisions D24, D29, D31 to D34, LOOK31). "Runners" stays "runners" (D29).

| Word | Where and meaning |
|---|---|
| Shared Pool | Menu area and page title: the one pool of machines and their runners. |
| Summary, Machines, Runners, Images and caches, Size and backends | The tabs of Shared Pool. |
| All, By repository, By machine, By runner type, By job type, Wait and duration | The tabs of Jobs. |
| One pool across your machines. Set it up here, then choose the repositories that use it. | Lead of the Shared Pool summary. |
| Set up the pool | Title of the first-run guide. |
| Three steps. A step opens when the one before it is done. | Hint of the first-run guide. |
| 1 Add a machine / 2 Set runners / 3 Choose repositories | The steps of the guide; each shows `done, {n} ...` when finished. |
| Add a machine first. | Reason on a step or button that cannot start yet. |
| {n} machines, {m} runners, {k} busy | The pool totals above the runner list and on the summary. |
| Runners serve every repository that uses the pool. | The one line on Add runners, in place of the Repository question. |
| How a job gets run | The first-run pane of the Overview: the picture of Help (component 64), replacing the old *How crsp works* strip (LOOK44). |
| Open Help | Button of that pane that opens Help. |
| Hide this | Button that hides the pane for good in this browser. |
| Showing the last 100 finished jobs. | Note above the finished jobs when more exist. |
| See all | Button that pages in the earlier finished jobs. |
| Done, failed and the averages count the last 200 finished jobs. | Quiet line under a grouped Jobs table. |
| not placed yet | Group name of a job that has no machine or runner yet. |

## Runner service words

The words of a runner service that did not start (runners R5.89, web-console R5.98, tray R5.44, doctor R5.45). The agent has already given the service account the right to log on as a service again and tried twice.

| Where | Word |
|---|---|
| Banner (problem) | {runner} on {machine} did not start. {reason} |
| Banner and Doctor action | Start. It asks that machine's agent to give the account the right again and start the service. Busy word: Starting. Disabled for a user who is not an admin, with the reason. |
| Tray notification title | A runner did not start |
| Tray notification text | {runner} did not start. {reason} Open the console and press Start. |
| Doctor finding, the right is missing | The account {account} of {runner} cannot log on as a service |
| Doctor finding, the service is stopped | The service {service} of {runner} is not running |
| Doctor finding, fine | {account} can log on as a service and {runner} runs |
| Doctor fix | Press Start. The agent gives the account the right to log on as a service again and starts the service on {machine}. |

## Webhook settings words

The words of Settings > Access > Webhooks and the link on the repository page (github-integration R5.51, web-console R5.99, OPS25).

| Word | Where and meaning |
|---|---|
| Webhooks | Section title; the name of the state line. |
| on / off / failing | Status words of the state: on, off, failing (the newest delivery failed or was missed). |
| Real webhooks | Check box. Help: "Clear it and Save to find jobs by polling GitHub again." |
| Public https address | Field name; help: "The address that forwards to this controller, for example https://hooks.example.com. crsp sends a signed test to it before GitHub is changed." |
| With webhooks GitHub tells crsp about a job the moment it is queued, so the job starts at once. Without them crsp asks GitHub for new jobs every 15 seconds, so a job can start up to 15 seconds late. Webhooks need an address GitHub can reach: a tunnel or a reverse proxy with a real certificate. A LAN address or a self-signed certificate does not work. | The explanation at the top of the section. |
| Testing the address | Busy word of Save while the address is tested; Turning off is the busy word when the box was cleared. |
| Webhooks are on. GitHub now tells crsp about jobs at once. | Done line after Save. |
| Webhooks are off. crsp finds jobs by polling GitHub again. | Done line after turning off. |
| Could not save the webhook. {reason} | Problem line; the reason is the controller's own plain words. |
| The address must start with https://. GitHub does not send webhooks to plain http. | Mistake in the list. |
| {host} is a local address. GitHub can only reach a public address, such as a tunnel or a reverse proxy with a real certificate. | Mistake in the list. |
| Write the public address that forwards to this controller. | Mistake when the field is empty. |
| This is not a web address. Write it like https://hooks.example.com. | Mistake. |
| Write the address without a user name, a query or a #fragment. | Mistake. |
| The App does not listen for workflow jobs yet. On GitHub, open the App's permissions page and under Subscribe to events tick Workflow job, then save. Jobs are learned by webhooks once you have done that. | Guided step; its button is Open the App on GitHub. |
| Turn on webhooks | Link at the end of the repository note "no webhook"; goes to Settings > Access > Webhooks. |

## Runner kind words

The words of Add runners step 1, the Runners list, the runner page and the Repositories page for the kind of a runner (runners R5.89 to R5.92, github-integration R5.60, web-console R5.101, R5.102; owner decisions D93, D94, D95, 2026-11-18).

**Retired by the runner model (CRSP820, owner decisions D88, D651), removed from the console in the runner model's code release:** the rows Kind, Persistent, Ephemeral, the three *is chosen because* lines, the greyed-kind reasons, the container-backend note, Most at once, Allow {n} ephemeral runner(s), the Isolation third line *Persistent. Keeps dependencies*, Runner kind, Ephemeral only (default), the public *Any runner* warning and *No ephemeral runner capacity*. The keep-dependencies rows (Keep downloaded dependencies, Saved, Temporary files..., Dependencies, Dependency cache size, Clear now and its line, not clean) stay, for kept runners. The default names row stays for Windows and macOS and a kept Linux runner. The new words are in *Runner model words (CRSP820)*.

| Word | Where and meaning |
|---|---|
| Kind | The label of the one-choice list on Add runners step 1. |
| Persistent | Choice. Line under it: Keeps its tools and caches between jobs. Starts jobs faster. |
| Ephemeral | Choice. Line under it: A fresh container for every job. Nothing carries over. Recommended for public repositories. |
| Ephemeral is chosen because a public repository uses the pool. | The one line under Kind while no one has picked and a public repository has the pool on. |
| Persistent is chosen because no public repository uses the pool. | The same line when no public repository has the pool on. |
| {Kind} is chosen because {Other kind} is not offered here. | The same line when the preferred kind cannot run on the machine for the system. |
| Ephemeral needs the container backend, which is not allowed on this machine. | Reason of the greyed Ephemeral choice. "which does not work on this machine" when the backend is allowed but not usable. |
| Persistent Linux runners on this Windows machine need the container backend, which is not allowed on this machine. | Reason of the greyed Persistent choice for Linux on a Windows machine. |
| Ephemeral runners are not available for Windows yet. Windows runners are persistent. | Reason of the greyed Ephemeral choice for Windows. The same for macOS with its name. |
| The container backend decides which kinds this machine offers. | Note with the button Allow it on the machine, shown while a kind is greyed for the container backend. |
| Keep downloaded dependencies | Check box on Add runners step 1 for a persistent runner (on by default) and on the runner page. On the runner page it saves when clicked, with no action bar (CRSP654). |
| Saved | Message under that check box on the runner page after the click is stored. A failed save puts the box back and says Could not save, with the reason. |
| Temporary files of each job are always removed. | Help line of that check box. Not a setting. |
| Most at once | Label of the count for an ephemeral runner (CRSP813; before it read Most ephemeral runners at once). Help: The pool makes a fresh container for each job, up to this many at the same time. See Add runners count words. |
| Allow {n} ephemeral runner(s) | The primary of Review for ephemeral runners (busy word: Registering). |
| {n} persistent runner(s) on {machine}. | Review text, then the dependency sentence: Downloaded dependencies are kept between jobs. / Downloaded dependencies are removed after each job too. / Each job gets a fresh container (ephemeral: Up to {n} ephemeral runner(s) at once on {machine}.). |
| Persistent. Keeps dependencies: yes | Third line of the Isolation cell in the Runners list. Ephemeral shows Ephemeral only. |
| System | Head of the column of the Runners list that names the system of each runner: Linux, Windows or macOS. |
| {Machine}-pool-{n}, {Machine}-win-{n}, {Machine}-mac-{n} | The default name of a new pool runner: it carries its system (Linux, Windows, macOS), so a name of a removed runner of another system is never reused. Runners that exist keep their names. |
| Dependencies | Section of the runner page for a persistent runner. |
| Dependency cache size | Fact of the runner page. Not measured yet when the controller has no size. |
| Clear now | Button of the runner page (busy word: Clearing). |
| A job is running. Clearing waits for it to finish. | Line under Clear now while the runner is busy. |
| not clean | State word of a runner whose clean-up failed. |
| Not clean: {reason}. It takes no new job until it is clean. | The runner's problem on its page and the full text of the State cell. |
| Runner kind | Column of the Repositories list, fact and field of a repository. Choices: Use the default ({Ephemeral only or Any runner}), Ephemeral only, Any runner. |
| Ephemeral only (default) | Value while the owner has not chosen; the default is Ephemeral only for a public repository, Any runner for a private one. |
| Jobs from a public repository can then run on a persistent runner, which keeps files between jobs. Anyone who can open a pull request may reach it. | Warning under the field when a public repository is set to Any runner, and the body line of the question card Let public jobs use persistent runners? (answer Allow). |
| No ephemeral runner capacity: jobs would wait. | Line in the Runner kind column and a Problem on the repository page with the button Add runners, while the pool has no machine that can make an ephemeral runner. |

## Jobs section words

The words of the new Jobs section (web-console 4.6, proposed). A wait names what is happening (UX-29); a status is a word, a glyph and a colour (UX-58); a chart has a text equivalent (UX-41, UX-17).

| Word | Where and meaning |
|---|---|
| Queue, Running, Done | Tabs and pane titles of the three lists. |
| One row per run, One row per job | The count slot of the Jobs list toolbar: says what a row is in the chosen view. |
| By repository, By machine, By runner, By runner type, By job type, Charts | The sub-section tabs. |
| Order | Column: the job's place in the queue, 1 is next. |
| Workflow and job, Branch, Runner and machine, Waited, Ran, Forecast, Starts, Doing now, Progress | Column heads. |
| Why it waits | Column: the wait reason in words (UX-29), a long one behind Details. |
| not placed yet | A queued job has no runner. |
| (worktree {name}) | After the branch, only when the job reported a worktree or task. |
| not reported | Fact value when the job did not report a worktree or task. |
| Show 25 more | Button of the Done pane; adds 25 jobs up to 100. |
| Only the last 100 done jobs are kept. Older ones are not shown. | Note under the Done list at the limit. |
| Showing {n} of {m} kept done jobs. | Note under the Done list. |
| Showing only jobs of {filter}. / Show every job | Note and button when a group row opened a filtered list. |
| about 6 to 9 min, about 40 to 55 s | A forecast or ETA range. |
| not enough history yet | No forecast: fewer than 5 runs. No number is made up. |
| median of the last {n} runs on {machine} | The basis of a forecast; also "of the jobs of this workflow" and "of this repository". |
| changed lately, so the last 10 runs count | Added to the basis when the median moved by more than a quarter. |
| in about 3 to 4 min / now | When a queued job should start; "(a forecast, not a promise)" on the job page. |
| Open the run on GitHub | The one primary of the job and run pages. |
| Open the commit, Open the pull request | Secondary buttons on the job page. |
| Open the whole run | Button to the run page. |
| Project and code, Run and attempts, Steps, Runner, Times, Forecast, History of this job | Pane titles of the job page. |
| Job graph, Timeline, Jobs | Pane titles of the run page. |
| Job, Stage, Needs, Status, Runner, Waited, Ran, Forecast, Critical path | Column heads of the Jobs table of the run page: every job once, one line a row. Needs says "nothing" for a job that needs none; Critical path says "critical path" or "no"; a job with no runner says "not placed yet"; a time not known says "not yet". |
| Every job of the run once, with the critical path marked. | Hint of the Jobs pane. |
| The table under Jobs says the same in words. | Last sentence of the hints of the Job graph and the Timeline: the text alternative of both (UX-41). |
| This run has 1 job; the job has steps. | Lead of the run page for a run of one job; "This run has {n} jobs; each job has steps." for more. |
| persistent, state kept between jobs / ephemeral, fresh for every job | Runner type (UX-61). |
| warm, the caches were ready / cold, the caches were rebuilt | Cache state of a job. |
| Run time and wait per day, Jobs per day, Forecast against actual, Busiest hours | Chart pane titles. |
| {n}% of {m} finished jobs ran inside their forecast range. The aim is about 80%. | Line over Forecast against actual. |
| {n}% of {m} finished jobs ran inside their forecast range. This chart is a sample of {total} finished jobs. The aim is about 80%. | Line over Forecast against actual when the controller sent fewer points than jobs (`forecast_sampled`); {total} is `forecast_total`. |
| Median wait, Median run, Slow end of run, Jobs failed, Weight, Light, Heavy, Backend, Runner type | Column heads of the grouped tables and the Done runs list; the slow end is the run time 9 in 10 jobs stay under. |
| Steps are no longer kept for a job this old. / This job reported no steps. | Steps pane of the Job page: older than 30 days, or GitHub sent none. |
| This repository is not on the list of repositories, so no run belongs to it. | A list filtered by a repository the controller does not know. |

### Runs first (RES16, owner decisions of 18 Nov 2026)

| Word | Where and meaning |
|---|---|
| Runs, Jobs | Switch above Queue, Running and Done: one row for each workflow run, or the flat job list for filtering by runner, machine and kind. |
| Place, Starts | Queue run row: the smallest place of its queued jobs, and the start range ("in about 4 to 7 min"). |
| starts in about 4 to 7 min, 3rd in line | Start range and place of a queued job; the reason it waits (UX-29) is beside it. |
| Jobs done, Jobs queued | Column: "7 of 9". |
| Total time, Time so far, Ends | Columns of a done run, of a running run, and the end forecast of a running run (one number: "in about 7 min"). |
| Slowest job, Running now | Columns: the job that took longest, the job that runs now. |
| Commit, Event | Columns of a run: the 7-character commit ("a1b2c3d"), and what started it ("push", "PR #52", "schedule"). The Run page keeps one line, Commit and event: the commit and the event word ("a1b2c3d, push"), never the pull request number, which is the fact Pull request. The Worktree fact is left out when it equals the branch. |
| Result | Column of a run: success, failure, timed out, cancelled, running or waiting. |
| (task RES15) | After the branch, when the branch starts with a task id. A worktree shows as "(worktree {name})" only when the job reported it, otherwise "not reported". |
| Task, Worktree | Facts of the Job and Run pages. "none in the branch name" and "not reported" are their empty words. |
| Last 7 days, Last 30 days, Last 90 days | Range switch of Done. |
| Show 25 more | Adds 25 runs or jobs up to 100 a page; older ones by range and filter. |
| Export CSV, Export daily summaries (CSV) | Buttons of Done and of Charts. |
| crsp keeps steps for 30 days, jobs for 90 days and daily summaries for 400 days. | Footer of Done, Charts and the group tables. |
| 7 days, 14 days, 30 days | Range switch of Charts; 14 is the first. |
| Backend, Weight | Columns of By runner type (docker, wsl2, hyperv) and By job type (Light, Standard, Heavy badge). |
| about 7 min | One number in a table. A range ("about 6 to 9 min") with its basis ("median of the last 20 runs") is for the Job and Run pages. |
| not enough history yet (workflow typical about 4 min) | A job with fewer than 5 runs: no number is made up; the workflow's or the repository's typical time is named and labelled. |
| Step times are from GitHub. | Hint of the Steps pane. |
| expands at run time | Marks a matrix job or a reusable workflow in the job graph. |
| Arrows come from the workflow file at commit {sha} (read once per commit and kept). | Line over the job graph. When the file cannot be read: "no arrows are drawn: jobs that ran at the same time are shown side by side. This is a guess from timing, not from the workflow." |

### One-line row words (CRSP210, UX-72)

The short forms a one-line table shows; the whole line is the hover text and sits under the row's button (*Why*, *Details*). A workflow is its file name (`ci.yml`), the run number is the *Run* column (`#44723830522`, `, attempt 2`).

| Wait reason | Short form |
|---|---|
| free slot | waits for a slot |
| load over budget | machine load too high |
| no runner with labels | no runner with its labels |
| repository parallel limit | repository limit |
| machine drained | machine not taking jobs |
| load not measured | load not measured yet |
| paused | machine paused |
| on battery | machine on battery |
| unknown | reason not known yet |

### Row action words (RES17, UX-72)

One word set for the button at the end of a table row. The guard reads this table: a label not listed here fails the `rowActionWords` guard of `e2e/tests/web-console/ux-routes.spec.ts` and the Jobs rows spec `e2e/tests/web-console/ux-jobs-rows.spec.ts`.

| Word | Where and meaning |
|---|---|
| Open {name} | Row action of an Issues or Doctor row that crsp cannot fix by itself (LOOK483, UX-126): opens the page of the thing the row is about, by its own name (*Open GameRoomPC*, *Open moobable*). Never *Open Runners*, *Open Machines*, *Open Repositories* or *Open Doctor* on a page that lists the same rows. A link. |
| Open run | Row action of a run row (Queue, Running, Done): opens the Run page. |
| Open | Row action of a group row (By repository, machine, runner, runner type, job type). The group's name is already in the row. |
| Why | Row action of a job row in the Jobs list (Pool > Jobs): opens the inspector of the job beside the list. A press, not a link. |
| Open job | Row action of a job row (Jobs view of Queue, Running, Done): opens the Job page. |
| Remove | Row action of a failed runner (Runners): removes it from the pool after a question and does not open a page. A press, not a link. Admin only (the question card owns the busy word: Removing). CRSP712: it was Delete. |
| Pause | Row action of an idle or busy managed persistent runner (Runners): it keeps its registration and takes no new job; a running job finishes. A press. Admin only (busy word: Pausing). |
| Resume | Row action of a paused runner (Runners): it takes jobs again. A press. Admin only (busy word: Resuming). |
| Start | Row action of a managed runner whose service is stopped (Runners). A press. Admin only (busy word: Starting). |
| Register again | Row action of a managed runner that is not registered (Runners). A press. Admin only (busy word: Registering). |
| Clean up now | Row action of a persistent runner that needs clean-up (Runners), and on its page next to the reason. A press. Admin only (busy word: Cleaning up). |
| Edit | Row action of a user (Settings, Access): opens the change of its role. A press, not a link. Admin only. |
| Replace | Row action of an unmanaged runner (Runners): replaces it with one the pool manages, after a question. A press. Admin only (busy word: Replacing). |
| Delete registration | Row action of an offline managed runner (Runners): deletes its registration on GitHub, after a question. A press. Admin only (busy word: Deleting). |
| Copy line | Row action of a job size (Repository page, Job sizes): copies the line for `.crsp.yml` and says what it copied. It changes nothing. A press. |
| Copy | The button of a code block in a cell (Doctor, a finding's command): copies the text and says Copied. It changes nothing. A press. |
| On, Off | The word of a switch in a cell (Repositories, the pool for a repository): it shows the state; pressing it changes the state. Admin only. |
| Rebuild now | Row action of a machine image (Images, Builds tab, Image of each machine): rebuilds it after a question; the old image serves until the new one is ready. A press. Admin only (busy word: Rebuilding). |
| Build again | Row action of an image build that is done or failed (Images, Builds tab): rebuilds the image of its machine after a question. A press. Admin only (busy word: Building). |
| Clear | Row action of a cache of a machine (Images, Caches tab): empties it after a question. A press, danger. Admin only (busy word: Clearing). |
| Why, Details | Button inside a cell that has a long text, to read it whole. Not a row action. |
| Pick | Row action of a place in the Find list of Add a machine (This PC, a network machine, the AWS machine row): chooses where the new machine will be. A press. Off with a reason when it cannot be chosen. |
| Apply | Row action of an open suggestion whose change crsp can make (Analytics, Suggestions; CRSP746): starts the plan of the change. A press. Admin only (busy word: Applying). |
| Show again | Row action of a hidden suggestion (Analytics, Suggestions; CRSP746): it comes back now. A press. Admin only (busy word: Showing). |
| Keep on the pool | Row action of a job that Cloud overflow sent to GitHub-hosted runners (Analytics, Run elsewhere; CRSP746): opens the Cloud overflow settings. |
| Move to the pool | Row action of a job that ran off the pool because of its labels or its repository (Analytics, Run elsewhere; CRSP746): opens the pull request with the runs-on change. Off until the controller can open it; the row detail says why. A press. |
| Allow {permission} | Row action of a problem that needs the owner on GitHub to allow an App permission (Doctor, repository page; LOOK241): *Allow Actions write*, or *Allow 3 permissions* when several are missing. Opens the GitHub installation page in a new tab; the row then says *I did this, check again* (busy word: Checking). Not a fix, so Fix all skips it. A press that opens a page. |
| Why, Details, Full error | Button inside a cell that has a long text, to read it whole (Full error: the Issues tab of Runners, CRSP767). Not a row action. |
| Apply to all machines | Row action of a setting row (Machines, Default settings; prototype D306): writes the default into every machine, and asks first which machines to overwrite when some differ. A press. Admin only (busy word: Applying). CRSP767. |
| I did this, check again | Row action of a problem crsp cannot fix by itself, when no page fixes it (Doctor, Machines Issues; LOOK237): runs the check again. A press. Admin only (busy word: Checking). |
| Open Runners, Open Machines, Open Repositories, Open Pool configuration, Open Shared services, Open Settings | Row action of a problem crsp cannot fix by itself (Doctor, Machines Issues; LOOK237): opens the page where it is fixed. The page's name follows *Open*. A press that opens the page. |
| Turn on, Turn off | Row action of a repository (Pool Repositories, Setup Repositories; LOOK353): Turn on opens the Turn on wizard for a repository the pool does not serve (a link); Turn off, quiet and never danger, opens the Turn off wizard for one it serves (a press). Admin only. |

## Jobs redesign words (LOOK40, concept A, owner decisions of 20 Nov 2026; feature ci-run-insights)

The words of the Jobs Overview, its new tabs and parts (UX-74 to UX-77, components 58 to 63). A word of a UX rule is not repeated here.

| Word | Where and meaning |
|---|---|
| Overview, Live, Done, Run elsewhere, Run insights, Charts | The six tabs of Jobs, in this order (D9 to D13, D20, D7, D8). Overview is first and the landing. *Live* replaces the tabs Queue and Running. |
| Group by | Choice above the Done list, with None, Repository, Machine, Runner, Runner type, Job type. It replaces the five *By* tabs (D11). |
| All, Queue, Running, Done | The one state filter of the list of Live, Done and Run elsewhere (LOOK41, owner decision of 20 Nov 2026; it replaces the chips *Queued, Running, No runner*). |
| Waiting now | KPI tile: how many jobs wait, with the oldest wait as its second line. |
| Wait slow end (p90) | KPI tile: the wait that 9 in 10 jobs stay under. Hint: *9 in 10 jobs wait less than this.* |
| Jobs that passed | KPI tile: the share of finished jobs that passed, with the flaky count. |
| Pool busy | KPI tile: the share of runner time spent running jobs. |
| vs the previous 7 days | The change line of a tile; *vs the previous 14 days*, *vs the previous 30 days* follow the range. 7 days is the default range. |
| better, worse, same | The word of a change, beside its glyph and colour (UX-58). A fall in *Waiting now* is *better*. |
| Needs you | Title of the strip of the top 3 findings by minutes saved a week. |
| Nothing needs you now. | Empty strip. |
| about {n} min a week | The minutes a finding saves. |
| sure, likely, a guess | The confidence words of a finding (D16, UX-76): *sure* means the data proves it, *likely* means the data points to it, *a guess* is an estimate. |
| How we know | Fold of a finding: the data behind it. |
| Show the jobs behind it | Link of a finding: opens the filtered list. |
| Dismiss, Restore | Buttons of a finding in Run insights only (UX-52). Busy words: Dismissing, Restoring. |
| To do, Done, Dismissed | The three lists of Run insights. |
| Where the time goes | Card and chart: waiting and running time per day (stacked). |
| Wait parts | Chart: the parts of waiting (GitHub, queue, slot hold and start, cleanup). |
| Busiest repositories | Card: a bar list of repositories by wait and run minutes. |
| Failed and flaky | Card: failed jobs and jobs that passed on a rerun of the same commit. |
| Runner timeline | Card and part title: lanes per runner on a time axis. On a machine page the title is *Runner timeline of {machine}*. |
| idle while queued | Legend and table word of a stretch where a runner stood idle while a job queued. |
| no jobs | A lane with no job in the range. |
| No runner has worked in this range. | Empty runner timeline. |
| Nothing to rank in this range. | Empty bar list. |
| Open the {n} jobs of {name} | Link of a bar list row; *Open the {n} jobs of that day* for a chart column. |
| Open the jobs that wait now | Link of the Waiting now tile. |
| Loading | Value area of a tile that is loading. |
| Run elsewhere | Tab: jobs GitHub gave to a runner that is not crsp; each row names that runner and its state follows GitHub (D7). |

## Jobs list words (LOOK41, owner decision of 20 Nov 2026; feature ci-run-insights)

The words of the one search list of Live, Done and Run elsewhere (component 67) and of the Overview built from it.

| Word | Where and meaning |
|---|---|
| State | Name of the state filter (All, Queue, Running, Done). |
| Search jobs, Search runs, Search run elsewhere | Names of the search box. Placeholder: *Search, or repo: state: runner: branch: job:*. |
| repo:, state:, runner:, branch:, job: | Search words that narrow one field; a plain word matches any text of a row. |
| Show details, Hide details | Name and tooltip of the details button (an icon button); *Hide details* while the panel is open. |
| Details: {row}, Close details | Name of the details panel and its close button. |
| Nothing matches. Clear the search or choose All. | Empty list after a search or a state choice. |
| Waits for or runs | Column of the All list: the wait reason of a waiting run, the job a running run does. |
| When | Column of the All list: when a run starts, ends or ended. |
| Starts, Ends, Finished | Fact names of a run in the details panel: by state. |
| Runner type | The word for persistent against ephemeral runners (owner rule); never *kind* in text a user sees. |
| Open run, Open job | The button of the details panel that opens the page; the row action keeps its words (UX-72). |
| Wait slow end (p90) | Overview tile (see Jobs redesign words). |
| Failed jobs | Overview card: how many of the finished jobs of the last 7 days failed; it opens the finished jobs. |
| Each number is compared with the 7 days before. | Line under the Overview cards. |
| Showing {n} of {m} finished {runs or jobs} in the last {days} days. | Note under the list when it holds finished rows. |

## Jobs list as approved words (LOOK62, owner decision of 23 Nov 2026)

The words of Pool > Jobs as the owner approved it: the Jobs list first, the open Filters pane, and the inspector beside the list.

| Where | Word |
|---|---|
| Columns | Job, Status, Machine, Start |
| Button | Why (row action, Row action words) |
| Filters pane | Filters; open; {n} set; Open the filters; Close the filters |
| Fields | Range (Last 7 days, Last 30 days, Last 90 days), Group by (No grouping, Repository, Machine, Runner, Runner type, Job type), Repository (All repositories), Machine (All machines), Runner type (Any, Persistent, Ephemeral), Branch (Any branch) |
| Tags of a closed pane | State: {state}, {range}, Group: none, {filter}: {value} |
| View switch | Jobs, Runs (label: Show runs or jobs) |
| Start | Starts about {hh:mm}; since {hh:mm}; finished {hh:mm}; Start not known |
| Machine | the machine name, or an em dash when no runner has the job yet |
| Inspector | title `{job}: {status}`; the facts; the reason line; Open job; Close details |
| Reserved | Status: Reserved. Reason: waits for the room another job holds on its machine. Short: room held for it. |

## Runner leftover words

The words of the Doctor finding that lists runner services, folders, accounts and downloads no controller owns, and removes them (doctor R5.48, web-console 4.8, OPS33). Here Remove takes the leftover off the machine for good, and the card says so.

| Word | Where and meaning |
|---|---|
| Remove | The one button of the finding, and the action of its question card. Admin only (busy word: Removing). |
| Remove these leftovers from {machine}? | The title of the question card. |
| Each item below is removed from this machine. This cannot be undone. | The line above the items of the card: what happens. |
| Service, Folder, Account, Download | The kind word that starts each leftover. |
| {kind} {name} ({size}) | One leftover in the card: its kind, its name and its size when it has one. |
| {kind} {name} ({size}), account {account}. {why} | One leftover in the finding. |
| Removed, Already gone, Refused, Failed | The result word of each item after the call. A reason follows Refused and Failed. |
| {kind} {name}: {result}. {reason} | One line of the result list in the finding. |
| Runner leftovers on {machine}: {kind} {name} removed, ... | Done message when every item went and the finding is gone. |
| The agent has no administrator rights. Run it as a service with rights. | The reason beside a disabled Remove when the finding says the agent needs rights. |

## Registry words (RES20, owner decision D18 of 19 Nov 2026; REG5)

The words of the Registry tab under Images and caches: the registry of ready-made job images that is part of crsp and not public. A row action there is `Open` (Row action words).

| Where | Word |
|---|---|
| Tab | Registry |
| Sections | Disk, Recommendations, Images in the registry, Where it came from, Layers shared with other images, Pulls by day, Machines that hold it, What is in it, Delete, Registry budgets, Budgets, Cleanup rules |
| Cards | Standard images, Custom images, Last 7 days, Where it runs |
| Facts | Pulls, Builds avoided, Time saved, Machine, Folder, Free on the disk, Next cleanup, Shared layers, Only this image holds, Last pulled, Software, Known vulnerabilities, Signed by crsp |
| Columns | Image, Key, Kind, Arch, Repos, Size, Pulls, Last pulled, State, Frees, Decided by |
| Kinds | Standard, Custom |
| States | in use, current, newer one found, superseded, unused {n} days, variant of {branch} |
| Decided by | your yes, crsp on {date} |
| Buttons | Edit budgets, Review the newer image, Review the unused image, Review the budget, Review the replacement, Replace the image, Delete |
| Replace wizard | Replace an image; steps Compare, Review, Replacing, Done; Keep the old image for {n} days; Open the registry |
| Budget fields | Standard images, Custom images, Suggest deleting an image unused for {n} days, Keep a replaced image for {n} days |
| Delete question | Delete {profile} {key}?; {size} freed; the layers shared with other images stay |
| Refusal | A runner uses this image. The registry refuses to delete it until that job ends. |
| Add runners | Pulling the job image from the registry on {machine}, {done} of {total} GB, about {time} left; The registry has key {key}, signed by crsp |
| Note words | crsp never deletes what you may still want without your yes. Layers two images share are stored once. |
| Banners | The registry is not running. {reason}; The registry is cleaning up. Machines can pull; new images wait until it ends. |
| Empty | Nothing to recommend. The registry is within its budgets.; No images yet. The first machine that builds a job image pushes it here. |
| Image page | Repositories that use it, Shared layers, Time saved this week, Layer, Shared, only here, {n} other images, no copy, used now, holds a copy, Not scanned yet. The result shows here when the scan ends., Go back to this one, Going back, Open the image, Open the registry, Open the variant, Open the cleanup |
| States (image page only) | staged, refused; The registry has not checked this image yet. It is offered to machines when it passes.; The registry refused this image. It stays in staging until the next cleanup. |
| Recommendations | {image} is a newer version of an image the registry holds; {image} was replaced and its days to go back are over; {image} was made for a branch that is gone; {image} is unused; The {kind} images are over their budget; Layers no image uses; {image} belongs to a profile that was removed |
| Budgets page | Together the two may be at most {size}, half the free disk.; Mirror of upstream images; Open the mirror |
| Mirror page | Mirror of upstream images; Mirror upstream images; Upstreams; Budget; Check a tag again after {n} minutes; Separate registries with commas. |
| Replace wizard (live) | Go back to the old image; Pointers already moved stay moved.; The base image changed too, so the new image is built on a newer base. |
| Add runners, Review | The registry has key {key}, {size}. A machine without a job image pulls it instead of building. |
| Add runners, pulling | Waiting for the controller to send the job image to {machine}. The pull goes on when it answers.; The job image could not be pulled, so no runner was added. Nothing was changed on {machine}.; Build it here instead |

## Registry job-log words (REG13)

The lines the agent writes to the job log while it asks the controller for a job image, waits, pulls, builds and pushes (`apps/controller/internal/backend/container/ensure.go`, `images.go`). People read them in the job log, so they are user words. `{n}` is a number, `{reason}` is the cause in plain words. `apps/controller/internal/backend/container/words_test.go` builds each line from the code and fails when a line and its row differ, or a row has no line. A change of a word here changes the Go string in the same branch.

| Where | Line |
|---|---|
| Waiting for the controller, under a minute | Waiting for the controller to say whether the image is in the registry (waited {n} s) |
| Waiting for the controller, a minute or more | Waiting for the controller to say whether the image is in the registry (waited {n} min {n} s) |
| The registry is busy, under a minute | The registry is busy; asking again in {n} s |
| The registry is busy, a minute or more | The registry is busy; asking again in {n} min {n} s |
| Pull starts, size not known | Pulling the job image from the registry |
| Pull goes on | Pulling the job image from the registry, {n} of {n} GB |
| Pull goes on, little time left | Pulling the job image from the registry, {n} of {n} GB, less than a minute left |
| Pull goes on, more time left | Pulling the job image from the registry, {n} of {n} GB, about {n} min left |
| Pull did not finish | The pull did not finish; trying again |
| Pull failed | The pull from the registry failed ({reason}); building the image here instead |
| Push failed | The image stays on this machine; it was not pushed: {reason} |
| Push done | Pushed the image to the registry staging |

## Run insights words (CIX22, owner decisions D7 and D8 of 20 Nov 2026)

Run insights is a tab of Jobs, placed before Charts. Estimates always say *estimate* or *about*. `{n}` is a number, `{x}` a value, `{time}` a time.

| Where | Words |
|---|---|
| Jobs tab | Run insights |
| Segments | Do next, Waits, Timeline, Tests, Guardrails |
| Filter chip, Queue and Running | Run elsewhere |
| Run elsewhere, empty | No job runs on another runner. |
| Run elsewhere, runner column | Runner and labels; "{runner} (group {group}; labels {labels})" |
| Do next, table | What to do, Project, Area, Saves ("about {n} min a week"), Since; row action Open |
| Do next, project of a pool finding | the pool |
| Do next, empty | Nothing to do. crsp found no waste in the last 7 days. |
| Do next, not enough data | Not enough finished jobs yet to rank anything. crsp needs a few days of CI. |
| Do next, digest fold | Weekly digest, {week} |
| Finding, panes | The fix, Evidence, Estimate |
| Finding, primary | Review the change |
| Finding, normal button | Open the workflow on GitHub |
| Overview line | {n} things to do next, about {m} min a week |
| Waits, panes | Wait, hold and run per day, By repository, By job |
| Waits, columns | Wait, middle; Wait, slow end; Hold, middle; Hold, slow end; Run, middle; Run, slow end; Holds over the cap |
| Timeline, notes | idle while {n} job(s) waited; after-merge work |
| Timeline, empty | No runner took a job in this range. |
| Tests, segments | Slowest, Flaky, Duplicated, No assertions |
| Tests, over the limit | {x} s, over the {kind} limit of {n} s |
| Tests, empty | No test reports found. crsp reads JUnit, Playwright, vitest, go test, nextest and TRX reports your CI uploads. |
| Guardrails, states | ✓ pass, ✕ break {n}, – off ({reason}), ◷ unknown |
| Guardrails, source | guard report of {date}, crsp check |
| Waiting on GitHub | Waiting for GitHub's hourly limit until {time}; {n} jobs not read yet. |
| Action wizard, steps | Review, Changing, Done |
| Action wizard, buttons | Make the change, Not now |
| Job page, fact | Runs on: "crsp runner {runner} on {machine}", "Another runner: {name} (group {group}; labels {labels})", "GitHub-hosted runner ({label})", "not known yet" |
| Job page, steps source | Steps from GitHub events. / Steps read from GitHub. |
| Job page, checked | Last checked with GitHub {ago}. |
| Job page, pane | CPU and memory; CPU, peak; CPU, slow end (p95); Memory, peak; Memory, slow end (p95) |
| Run page, pane | Savings |
| Run page, notes | This run was superseded; This commit ran twice; This code was tested again; This run went on after its first failure |
| Size and backends, section | Demand; columns Labels, Slots, Busy, Jobs an hour, Wait, middle, Wait, slow end |
| Size and backends, estimate | {labels}: with {n} more slot(s) the p95 wait would be about {x} (now {y}). An estimate from the last 7 days. |
| Size and backends, queue grows | The queue grows: at least {n} more slots are needed. |
| Repository page, panes | CI checks, Guardrails, Job slots |
| Repository page, CI checks | ✓ pass, ✕ fix, – skipped; columns Status, Rule, Job, Line, Fix; "Checked {time}." |
| Repository page, Job slots | No advice: the limit of this repository did not hold jobs back while slots were free. |

## Run insights follow-up words (CIX23, owner decisions D17 to D21 of 20 Nov 2026)

| Where | Words |
|---|---|
| Finding, secondary action | Hide for 7 days. Busy word: Hiding. After it, disabled with the reason "This finding is hidden for now." |
| Finding, after hiding | Hidden until {time}. It comes back then if it is still true. |
| Finding, hiding failed | Could not hide this finding. {reason} |
| Settings, Data, section | CI run insights |
| Settings, Data, period field | Update period. Help: How often crsp looks at your CI again. A slower period uses less CPU, memory and disk. |
| Settings, Data, period choices | After every CI run, After every few CI runs, Once an hour |
| Settings, Data, number field | Runs between updates ({n} runs, 2 to 50), shown only for After every few CI runs |
| Settings, Data, saved | CI run insights saved. |
| Settings, Data, refused | Runs between updates must be from 2 to 50. |
| Do next, cost warning, title | Analysing CI runs costs more than it should: {what is over, such as CPU 6.2% (limit 5%), memory 320 MB (limit 300 MB), disk 1.10 GB (limit 1 GB)} |
| Do next, cost warning, fix | Choose a slower update period in Settings: analyse after every 5th CI run, or once an hour. (After every few CI runs: once an hour. Already once an hour: Lower the days or the size of the CI data kept in Settings, or ask for a bigger machine.) |

## Measured peak words (OPS66, observability R5.60 to R5.63)

The measured block of the Job page, in the CPU and memory pane. `{n}` is a number, `{x}` a value, `{runs}` the good runs read (at most 30).

| Where | Words |
|---|---|
| Job page, measured block, title | Measured on this run |
| Job page, measured block, facts | Measured peak CPU ("{x} cores", 1 decimal); Measured peak memory ("{x} GB", 1 decimal); Samples ({n}); Measured for ({duration}) |
| Job page, measured block, killed for memory (Needs you) | This job was killed for memory. A run like this is not used for sizing. |
| Job page, measured block, cut short (Note) | This run was cut short. A run like this is not used for sizing. |
| Job page, job key, measured | Typical peak of this job, p90 of the last {runs} runs: {x} cores, {x} GB |
| Job page, job key, not measured | Not measured yet: {runs} of 5 good runs. |
| Job page, job key, no good run | No good run yet. |

## Restart the service and Gate maximum wait words (CRSP235; machines R5.81, R5.82)

The Service section of the machine page, the Restart the service wizard of an agent machine and the field Gate maximum wait. Built from the shared Section, Button, Cluster, Wizard, Facts, BulletList, Message, Text and NumberField parts. The action word is Restart the service, as in the action vocabulary; the same button is on Settings, Updates for the controller's own service.

| Where | Words |
|---|---|
| Machine page, section title | Service |
| Machine page and Settings, Updates, line | Stop and start the service after the running jobs end. No running job is stopped. |
| Button | Restart the service |
| Button, locked for an offline machine | The machine is offline. |
| Wizard name and page title | Restart the service |
| Wizard steps | Review, Restarting, Done |
| Review text | Restart the service of {machine}. This machine takes no new jobs, waits for the running jobs to end (up to {n} minutes), then restarts its service. No running job is stopped. |
| Review, jobs | These jobs run now and are waited for: |
| Review, no job | No job runs on this machine now. |
| Restarting, State | Waiting for {n} running jobs to end; Waiting for running jobs to end; Restarting the service |
| Restarting, facts | State; Jobs still running; the jobs as rows with the value running |
| Restarting, progress | {State}: {n} jobs left |
| Restarting, console not answering | The console is not answering. This page waits for it. |
| Paused (page reloaded while it runs) | Paused. The page closed while the service restarted. It goes on without this page. Start again to follow it. |
| Offline, first run | {machine} is offline. Its service can restart only while it is connected. Try again when it is back. |
| Offline, busy word | Looking |
| Looking | Looking at {machine}. |
| The controller's machine, stopped | Stopped. Nothing changed: {machine} is the controller. Its service restarts from Settings, Updates. |
| Failed | The restart did not finish. {reason} The service keeps running. Try again. |
| Failed, reasons | The service could not restart. Resume the machine, then try again. The service did not come back within 5 minutes. |
| Done | The service of {machine} restarted. |
| Done, facts | Version; Jobs stopped: 0 |
| Done, next action | Open the machine |
| Field label | Longest wait for a slot (was Gate maximum wait, CRSP500) |
| Field unit | min |
| Field help | The longest a job waits for a free slot, in minutes. Never more than 2. |
| Field mistake, on Save | Longest wait for a slot must be from 1 to 2 minutes. |
| Field note, a saved value above 2 | Saved as {n} minutes. The hook cuts the wait to 2. Set 2 or less and press Save. |
| Doctor fix | On the machine page set Longest wait for a slot to 2 minutes or less. (The Open button goes to the field.) |

## Budget and slot words (CRSP500)

The fields Memory budget, CPU budget, Job slots and Longest wait for a slot, on the machine page (section Budget and slots) and, for the first three, on Settings, Budgets. One source in the code (`apps/controller-console/src/screens/budgetWords.ts`), so both screens say the same. Each field has one plain help line: what it limits and what happens at the limit. Built from the shared NumberField part (its `anchorId` keeps the Doctor deep link `#gate-max-wait` on the field's own box, so the field stays in the grid).

| Where | Words |
|---|---|
| Memory budget, help | The share of memory that jobs may use. At the limit, new jobs wait. |
| CPU budget, help | The share of processor time that jobs may use. At the limit, new jobs wait. |
| Job slots, help | How many jobs run at once. When every slot is busy, new jobs wait. |
| Longest wait for a slot, label | Longest wait for a slot (the unit shows as "2 min") |
| Longest wait for a slot, help | The longest a job waits for a free slot, in minutes. Never more than 2. |
| Mistakes on Save | Memory budget must be from 1% to 100%. CPU budget must be from 1% to 100%. Job slots must be at least 1. Longest wait for a slot must be from 1 to 2 minutes. |

**Changed by the runner model (CRSP820, owner decisions D646, D103, UX-125):** Memory budget and CPU budget (help and mistakes) leave with the percent budget in the runner model's code release; the CI budget words in *Runner model words (CRSP820)* replace them. Job slots and Longest wait for a slot stay.

## Pool size, the tick beside Save (CRSP500)

When lowering the pool size needs a tick, the tick sits in the action bar beside Save (shared EditBar part, `confirm`), not up the page. Words unchanged: the tick is "Yes, lower the pool size"; the reason of the held Save is "Tick the box to confirm lowering the pool size." (UX-22, UX-38, UX-62).

## Disk floor words (OPS86, runners R5.83)

The free disk a machine keeps before it starts a job or a VM, on the machine page under Disk (the Save bar saves it). `{x}` is a number of GB (1 decimal at most).

| Where | Words |
|---|---|
| Machine page, section title | Disk |
| Field | Free disk to keep (unit " GB", 1 to 2000) |
| Field help | Under this much free space new jobs wait (disk_low). Running jobs finish. |
| Line under the field | {x} GB free now. |
| Fact when config.toml turned the floor off | Free disk to keep: Off |
| Note when config.toml turned the floor off | The floor is off in config.toml on this machine. It cannot be changed here. |
| Mistake when the value is out of range | Free disk to keep must be from 1 GB to 2000 GB. |

## Help words

The words of the Help page and of the ? beside a term (LOOK44, owner pick I of 20 Nov, D57). English only. *Slot* is a shown word. *Runner type* is the word for persistent or ephemeral; Linux or Windows is the system, never the type.

| Word | Where and meaning |
|---|---|
| Help | The seventh area of the menu and the page title. |
| How crsp runs jobs. Pictures use your own pool. | Lead of Help (LOOK63; replaces *One picture, then the questions people ask. Each card names its box.*, which replaced *How crsp runs your jobs, and what its words mean.*). |
| How a job gets run | Pane of the picture on Help and on the first-run Overview. |
| On GitHub / In your pool | The two groups of the picture. |
| ~~1 to 3 happen on GitHub. 4 to 7 happen in your pool.~~ | Retired (LOOK63): the picture stands alone, as in the approved prototype. |
| 2 waiting / none waiting / {n} of {m} busy | Examples in the Queue and Slot boxes. The other boxes show a repository, `#{run}, {event}`, `{job} + labels`, a runner name and a machine name, or their short meaning when nothing is known. |
| Repository, Run, Job, Queue, Slot, Runner, Machine | The seven parts. Their lines: a GitHub project; one start of a workflow; asks for a runner; waits for a slot; room for one job; does the work; your computer. |
| Questions | Pane of the nine question cards, with their count (LOOK63; replaces *Questions, in the order a job meets them*). |
| ~~Box {n}: {Name}~~ | Retired (LOOK63): the cards carry no box badge and no small picture. |
| {n} of {m} slots busy | Text of the slots picture on the slot card. |
| Memory {n}% of {b}% / CPU {n}% of {b}% | Text of the load budget picture; {b} is the machine's own budget. |
| first one takes the free slot / Runner type. Linux or Windows is the OS. / the tray icon, bottom right of the PC | Words inside the card pictures. |
| What does shared mean? | Card 1 (LOOK63). Answer: Every repository you turn the pool on for uses the same machines and runners. Link: Open Setup > Pool setup. |
| What are a run and a job? | Card 2. Answer: A run is one start of a workflow. A job is one part of a run. Link: Open Pool > Jobs. |
| What are labels? | Card 3. Answer: Words on a job and on a runner. A job goes to a runner that has all of its labels. Link: Open Pool > Overview. |
| What does Run elsewhere mean? | Card 4. Answer: Another runner runs the job, not your pool. Link: Open Analytics > Run elsewhere. |
| Why is my job waiting? | Card 5. Answer: Open Why waiting on its row. Queue Analysis ranks every waiting job. Link: Open Pool > Queue Analysis. |
| How big is a slot? | Card 6. Answer: The pool is what is left after the load budget. Link: Open Setup > Size and backends. |
| Where do I see what runs now? | Card 7. Answer: The picture of running and queued jobs. Link: Open Pool > Live. |
| Something is wrong | Card 8. Answer: Doctor lists what needs you and checks the pool. Link: Open Doctor. |
| How do I make it faster? | Card 9. Answer: Suggestions are ranked by the time they save. Link: Open Analytics > Suggestions. |
| ~~What is a slot? / What is the load budget? / What is the queue? / What is a runner type? / What are images and caches? / What is the tray app? / What is the Doctor?~~ | Retired as cards (LOOK63). The ? answers of Slots, Load budget, Queue and Runner type stay (below) and link to their Help section. |
| Slot | Room for one job at a time on a machine. |
| Pool size makes slots: you set memory and CPUs on Pool size, and crsp turns that into slots, the number of jobs that run at once. | The sentence of the slot card and of the ? on Slots. |
| Load budget | The most memory and CPU a machine may use for jobs. Over it, new jobs wait. The card shows each machine's own budget (`memory 70%, CPU 55%`), read from the API. |
| {n} of {m} slots in use | The slots of each machine on the slot card. |
| Runner type | Persistent keeps its tools and caches. Ephemeral is fresh for every job. |
| Run elsewhere | Another runner runs the job, not your pool, for example a GitHub-hosted runner. |
| No machine yet. Add a machine to see its slots. / ... its load budget. | The card when the pool has no machine. |
| What does {term} mean? | The hover tip of a term that explains itself (UX-93). {term} is Slots, Load budget, Queue, Runner type or Run elsewhere. The term itself is the trigger; there is no ? button. |
| More about this in Help | The link in the answer of a term. |
| Open ... | The link at the foot of each question card: Open Setup > Pool setup, Open Pool > Jobs, Open Pool > Overview, Open Analytics > Run elsewhere, Open Pool > Queue Analysis, Open Setup > Size and backends, Open Pool > Live, Open Doctor, Open Analytics > Suggestions. |
| Load budget | Fact row on the machine page: `memory {n}%, CPU {m}%`. |

## Help guide words (LOOK63)

The ten guide sections of the Help side menu, written from how the scheduler really works. Each is one pane: the title, one lead sentence, a list of facts and a link when a screen shows it. The side menu lists them, in this order, after *Where things are*: Pool and load budget, Runner types, Size classes, Admission and passing, Reservation, Job size, Before assignment, Gating, Routing labels, Timers; *Reading Queue Analysis* is last. *Admission and passing* is the words of the approved prototype.

| Section | Words |
|---|---|
| Pool and load budget | Lead: The pool is the memory and CPUs crsp may use for jobs on a machine. The load budget is the most the whole machine may use. Point 1: The default budget is 85% of memory and 60% of CPU, for everything on the machine, not only jobs. Point 2: You set the pool size on Size and backends. A size that does not fit the budget is refused, and the page names the sizes that do. Point 3: Over the budget, a new job waits until the load is under it. Jobs that already run are never stopped for it. Point 4: When crsp cannot measure the load, a new job waits until it can. Point 5: A machine over its budget while jobs run shows a warning. It clears after a minute under the budget. Link: Open Setup > Size and backends. |
| Runner types | Lead: A runner is persistent or ephemeral. That is its type. Linux, Windows or macOS is its system, not its type. Point 1: Persistent keeps its tools, caches and folder between jobs. It runs on the machine itself, as a service. Point 2: Ephemeral is a fresh container or VM for one job. crsp removes it when the job ends. Point 3: You choose the type when you add a runner. The list shows only the machines that can run that system and type. Point 4: A persistent runner on the machine itself is gated: see Gating. Link: Open Setup > Runners. |
| Size classes | Lead: A runner has a size class: small, medium, large or xl. The class is the biggest job that runner takes. Point 1: Each class has CPUs and GiB of memory. The Standard preset is small 2 CPUs and 4 GiB, medium 4 and 8, large 8 and 16, xl 16 and 32. Point 2: The classes grow from small to xl, in CPUs and in memory. Point 3: A job that needs more than the class of a runner does not go to that runner. |
| Admission and passing | Lead: A job is admitted when its CPU and memory fit the free pool and the class ceiling. Lighter jobs may pass a big one that does not fit yet. Point 1: Check 1: class ceiling. Check 2: free CPU. Check 3: free memory. Point 2: A big job can be passed up to 3 times, or for 10 min. Point 3: Then it is reserved (see Reservation). Link: See it live in Pool > Live. |
| Reservation | Lead: A job that is passed too often is reserved: its machine keeps room for it. Point 1: After 3 passes, or 10 minutes of waiting, the job becomes the reserved job of its machine. A machine has one at a time. Point 2: Its line reads reserved since a time, expected start a time. The expected start is when a running job ends and leaves room. Point 3: A later job starts only if it ends before that time, or if the pool still has room for the reserved job. Point 4: The reservation ends when the job starts. Link: Open Pool > Queue Analysis. |
| Job size | Lead: crsp gives every job a size: the CPUs and memory it needs. Admission reads it. Point 1: The size comes from the first source that knows the job: your override in the console, the sizes in .crsp.yml, the size crsp measured, a scan of the repository, the job name, then 1 CPU and 1 GiB. Point 2: A measured size counts after 5 runs. Point 3: In .crsp.yml, a job name or pattern is light, normal or heavy. Point 4: Sizing never holds a job. A new job with no history uses the scan or the default. Link: Open Setup > Pool setup. |
| Before assignment | Lead: Before GitHub gives a job to a runner, the job waits in the queue. crsp decides when it may start. Point 1: crsp learns of a job when GitHub tells it, and by looking again every so often. Point 2: By default the order is: repository priority, then pull requests that are ready and the default branch, then fair share between repositories, then the one that waited longest. Point 3: The first job that has room gets a runner. A job that has none waits for one reason, and Why waiting names it. Point 4: A repository may have a limit on parallel jobs. A job over it waits, and jobs of other repositories may take the free slot. Point 5: crsp tells you when a job has waited 12 hours. GitHub cancels a job that waits 24 hours. Link: Open Pool > Queue Analysis. |
| Gating | Lead: A persistent runner on the machine itself is gated: it is offline by design, and crsp switches it on only when a job needs it. Point 1: When a job is admitted for it, crsp adds the job name as a label and starts the runner. The runner takes the job, and crsp makes no other runner. Point 2: When the job ends the runner stops and the label is removed. A runner with a job is never stopped. Point 3: Once a week each gated runner is switched on for about a minute, so GitHub never removes it for staying offline. Point 4: Gating starts in observe mode: crsp writes what it would do, and the job takes the normal way. Link: Open Setup > Runners. |
| Routing labels | Lead: Routing labels send a job to your pool. The workflow reads them from a variable of the repository. Point 1: For each system crsp writes CRSP_RUNS_ON_LINUX, CRSP_RUNS_ON_WINDOWS or CRSP_RUNS_ON_MACOS: a list of labels, for example self-hosted, linux, x64. Point 2: A variable exists only while the pool is on for that system. With no variable the job runs on a GitHub-hosted runner. Point 3: A job may have a variable of its own, CRSP_ and its name, for example CRSP_E2E. The workflow reads it first and the system variable second. Point 4: Labels are not case sensitive. If a variable is changed outside crsp, crsp puts it back and the repository row shows it. Link: Open Setup > Pool setup. |
| Timers | Lead: crsp times every running job and every run. When a timer runs out, crsp waits 30 seconds, then acts. Point 1: The job timer is 30 minutes from the first real step of the job. The run timer is 45 minutes from the start of its first job. A repository may set its own job times in .crsp.yml. Point 2: In the 30 seconds you can press Stop now, Cancel now or Extend 10 min. Extend works once for each job. Point 3: A job that ends in those 30 seconds is not stopped. Point 4: When the job timer ends, crsp stops that job. When the run timer ends, crsp cancels the run. Point 5: Timers start in observe mode: they show and write what they would do, and stop nothing until the owner turns Enforce on. Point 6: A job that holds a start waits at most 2 minutes. |
| In your pool right now | Pane of *Admission and passing* and *Reading Queue Analysis*: the first waiting job. Facts *Job* (on Admission and passing), *Next to start* (on Reading Queue Analysis), *Why it waits*, *Result* (Admission) or *Start* (Queue Analysis), and *Nothing is waiting. Every job has a slot.* |
| Help sections | Name of the side menu of Help. |

## Run follow-up words (CIX24, owner decision D27 of 21 Nov 2026)

A run can start other runs when it ends (the Installers workflow after CI). The run is not finished while they are. `{workflow}` is the workflow's name, `{state}` the word of the status (*waiting*, *running*, *success*, *failure*, *cancelled*).

| Where | Words |
|---|---|
| Run page and run details, fact | Started next: "{workflow}, {state}"; several are joined with "; " |
| Run page, status line, and the Result column of the Done and All lists | follow-up running (a status, glyph and colour of *running*, beside the run's own result) |
| Run details, fact while a follow-up runs | Still running: follow-up running |
| Done and All lists, hover text of the Result | Started next: "{workflow}, {state}" |
| Timeline, row | Waited for a runner: {project} {job} |
| Timeline, note | follow-up run |

## Job sizes words (OPS67, scheduling R5.80 to R5.88)

The Job sizes and Cost table panes on a repository's page. A size is *Light*, *Normal* or *Heavy*. `{job}` is a job name, `{x}` the text of an error.

| Where | Words |
|---|---|
| Panes | Job sizes, Cost table |
| Job sizes, columns | Job, Size, CPU and memory units, Where the size came from, From .crsp.yml, Set here, Change the size here |
| Size values | Light, Normal, Heavy; None when no override is set |
| Units cell | CPU {n}, memory {m} |
| Where the size came from | Override, Measured, Scan, Default; a scan that is not sure says "Scan, low confidence" |
| Reset note | The server's sentence, shown under the source, for example: The test count moved more than twice, so the size went back to the scan guess. |
| Override field | Name: Size of {job}. Choices: No override, Light, Normal, Heavy. Saved at once; No override removes it. Admin only: others see the two values and the reason the session gives (whyNot admin) |
| Save failed | Could not save the size. {x} |
| Row action | Copy line (Row action words). Name: {job} to .crsp.yml |
| Copied | Copied the line for {job}. Paste it into .crsp.yml. |
| Copy failed | Could not copy. Select the line and copy it yourself. |
| File error | .crsp.yml could not be read: {x}. Sizes from the file are left out until it can be read. |
| Empty | No jobs are known for this repository yet. They show here after crsp has read its workflows. |
| Cost table, note | Every row is an assumption until measured sizes replace it. |
| Cost table, columns | Kind, Name, Size, CPU units, Memory (GiB), Basis |
| Cost table, kind values | Test framework, Service |
| Cost table, basis values | Assumption, Measured |
| Cost table, empty | The cost table is empty. |

## Listener gate words (OPS78, runners R5.134 to R5.140)

Persistent runners that run on the machine itself are gated: crsp turns the listener on when it admits a job for the runner and off after the job. The gate starts in observe mode: it writes what it would do and leaves every listener as it is.

| Where | Words |
|---|---|
| Section title, runner page | Listener |
| Fact name | Listener |
| Fact value, no job | gated: offline by design |
| Fact value, a job holds it | listener on for the admitted job |
| Fact name | Weekly wake-up |
| Fact value | {date and time} |
| Weekly wake-up help | Every gated runner is switched on for about a minute each week, with no job, so GitHub never removes it for staying offline. |
| Fact name | Jobs waiting |
| Fact value, none | No job waits for this runner. |
| Observe mode note | The gate is in observe mode. crsp writes would_start and would_stop rows to the audit log and leaves the listener as it is. |
| Setting name | Gate persistent runners |
| Setting help | Off: observe mode. On: crsp starts the listener of a persistent runner when it admits a job for it and stops it after the job. A runner with a job is never stopped. |
| Audit actions | listener.would_start, listener.would_stop, listener.start, listener.stop, listener.wake, listener.failed |
| Doctor finding, observe mode (info) | The listener gate is in observe mode: persistent runners keep their listener on |
| Doctor detail | The audit log shows when crsp would have started and stopped each listener. No listener is touched until you switch enforcement on. |
| Doctor fix | When the reports look right, switch on Gate persistent runners in Settings. |
| Doctor finding, enforcing (ok) | Persistent runners on the machine itself are gated: offline by design until a job needs them |
| Add runners, Persistent not offered | Persistent runners run on the machine itself, and this {machine system} machine cannot run a persistent {system} runner there. {System} runners on this machine are ephemeral. |

## Lifecycle words

The words of install, update and remove (UX-79 to UX-83, components 70 to 74). They come from `lifecycle.json`, `words.states`; a screen, the native window and the tray read that table and write no string of their own (LC-21). Banned: OK, Yes, No, Install now, Later, daemon, binary, payload, error codes, HTTP statuses, doubled punctuation. A date and time is shown by the shared `DateTime` part (UX-78).

| Words | Used for |
|---|---|
| Look for updates | The tray menu item and the Updates card button. It only looks. |
| Version {version} is ready. | Title when a newer version is found. |
| From, Until, Any time, Choose the {name} time, Clear {name} | The two ends of the update window on the Updates card. An end is Any time until the user chooses a time with the time picker (component 36); Clear goes back to Any time. |
| Choose an Until time too, or clear both. | The Updates card window with From set and Until empty; the From version says Choose a From time too, or clear both. Never the help sentence. |
| Leave both on Any time to allow any time. | The help line of the update window. |
| Update to {version}, Not now | The primary and the secondary on Review. |
| Version {version} is required and installs now. | Title when the update is required; there is no Not now. |
| Downloading, Checking the download, Installing, Testing | The step names, in this order. |
| Waiting for {n} running jobs to finish. The update starts when they end. | Title while the machine waits for its jobs, up to 60 minutes. |
| Updated to version {version}. What's new | Title and link on Done. |
| What is new in version {version} | Heading of the release note (CRSP354): above the note in the Updates card while a version is on offer, in the note shown once after an update (console banner slot) and in the update window on Review and Done. A release without a note shows no heading and no box. |
| The update to {version} failed its test. Version {previous} is running again. We try again at {time}. | Title after a rollback. |
| The download for {version} did not pass its signature check. Nothing changed. | Title when the signed manifest or the checksum fails. |
| Crsp is up to date. Version {version}. | Title when nothing newer is out. |
| Installed, Not recorded | The row after Version on the Updates card (CRSP598): the row name, and its value when the running version has no recorded install time (an install from before it was recorded). A known time is the date and time in the same format as Next check. |
| Version {version} is skipped. We look again when a newer version is out. | Title after the third failure. |
| Pair this machine first. Crsp looks for updates after that. | Title on an unpaired machine; no check runs. |
| Remove {product}, Keep my data, Delete my data too ({size} GB in {path}), Cancel | The Remove question. The Remove button says `Remove {product}`, stays disabled until one choice is made, and its reason is `Choose what happens to your data first.`. |
## Timer mode words (OPS81, scheduling R5.107, doctor R5.65)

Timers start in observe mode: they report and stop nothing until the owner switches enforcement on in Settings. `{mm:ss}` is the limit of the timer, `{n}` the seconds left of the grace.

| Where | Words |
|---|---|
| Setting name | Enforce timers |
| Setting help | Off: timers only report. A job or run over its limit is written to the audit log and noted, and nothing is stopped or cancelled. On: crsp stops the job and cancels the run. Stop now, Cancel now and Extend 10 min work in both modes. |
| Job note, observe mode | would stop at {mm:ss} (timers in observe mode) |
| Run note, observe mode | would cancel at {mm:ss} (timers in observe mode) |
| Grace line, observe mode | Job timer ran out at {mm:ss}; would stop in {n} s / Run timer ran out at {mm:ss}; would cancel in {n} s |
| Audit actions | timer.job.would_stop, timer.run.would_cancel |
| Doctor finding, observe mode (info) | Timers are in observe mode: jobs over the limit are reported, not stopped |
| Doctor detail | The countdowns run and the audit log shows what crsp would have stopped or cancelled. Nothing is stopped until you switch enforcement on. |
| Doctor fix | When the reports look right, switch on Enforce timers in Settings. |
| Doctor finding, enforcing (ok) | Timers stop jobs and cancel runs that run over |
## Console layout words (LOOK56, owner decision 22 Nov 2026, from the LOOK54 proposal)

The top menu, in this order: Overview, Setup, Pool, Doctor, Analytics, Settings, Help. Setup changes things; Pool shows what runs and why; Doctor says what is wrong now; Analytics says what could be better. `{n}` is a number, `{time}` a clock time, `{x}` a value.

| Where | Words |
|---|---|
| Setup tabs | Summary, Machines, Runners, Images and caches, Size and backends, Pool setup (the old Repositories screen) |
| Pool, page title and line | Pool. What runs, what waits and why. Nothing to configure here. |
| Pool tabs | Overview, Live, Queue Analysis, Jobs, Machines |
| Pool, four counts | Running, Starting, Queued, No runner fits (jobs with no runner carrying their labels; a job on a machine that is not taking jobs is not counted) |
| Overview, line | The pool at a glance. Open a card for the detail. |
| Overview, order | The four counts; the timer alert; Best next change; a card per machine; Next to start and Routing labels; Jobs over time |
| Overview, Best next change | One line: {title}, Saves about {n} min a week (estimate)., link Open it in Analytics > Suggestions |
| Overview, machine card | Title {machine} {cpus} CPU / {gib} GiB; bars CPU and Memory, text {used} of {total} and {used} of {total} GiB; the running job names; link Open in Pool > Machines |
| Overview, timer alert | The job timer's own words (for example Job timer ran out at 30:00; stopping in 20 s); link Open {job} in Pool > Jobs |
| Overview, busy runner not tracked | Message (needs you) after the timer alert: A busy runner runs a job the pool does not track. / {n} busy runners run jobs the pool does not track. The job is not in Running, Starting or Queued: it is of a repository the pool does not serve, or the pool has not heard of it yet.; one line each: {runner} on {machine} for {owner/repository}, or {runner} on {machine}, job not known yet; link Look at the runner in Setup > Runners / Look at the runners in Setup > Runners (OPS100) |
| Overview, Next to start | Card title Next to start with the count; each job: its name, one of Waiting for room, Behind another job, No runner fits, Machine not taking jobs, Waiting, and the clock time (starts about {time}); empty: No job is waiting.; link See the whole plan in Pool > Queue Analysis ({n}) |
| Overview, Routing labels | Card title Routing labels; the labels as tags (first five); empty: No job carries a routing label right now.; link See all {n} labels in Pool > Overview |
| Overview, Jobs over time | Pane Jobs over time (Each row is a slot of a machine. Scroll left for the past, right for the forecast.) |
| Pool > Overview, panes | Queue plan (In the order crsp will start them.), Running jobs, Routing labels in use |
| Queue plan columns | #, Job, Why it waits, Start, Machine and runner |
| Start, a waiting job | Starts about {time} |
| Start, a job that waits for nothing it can get | Does not start by itself |
| Start, no estimate | Start not known |
| A job at risk | Needs you (a word, a glyph and a colour, UX-58) |
| Needs you, no runner has its labels | {job} will not start by itself. Add a runner with its labels, or change the labels of the job. |
| Needs you, its machine does not take jobs | {job} waits on a machine that is not taking jobs. Let the machine take jobs again, or add a runner on another machine. |
| Queue Analysis, filter | All {n}, Waiting for room {n}, Reserved {n}, No runner fits {n} (each count is real; the count equals the tile) |
| Queue Analysis, panes | Queue, in start order; Where running jobs are going |
| Queue Analysis, table | One row per waiting job, columns Job ({place}. {job}), Repository (the name without its owner; the full name and the run are its hover text), Why it waits, Labels, Waiting. At phone width a row is two lines (job and status, then repository and waiting time) and Labels are left out. The row opens by click or Enter; there is no Details button |
| Queue Analysis, why it waits | One word: Waiting for room (a runner that fits exists and is busy), Reserved, No runner fits, Machine not taking jobs |
| Queue Analysis, same reason | Once above the table: {n} job asks for the label {labels}, which no runner has. Check the repository's runs-on variable. (more than one: {n} jobs ask for ...); link Open Setup > Pool setup |
| Queue Analysis, Waiting | How long it has waited: 4 h 10 min, 4 d 2 h; not known |
| Queue Analysis, opened row | The wait words, Starts about {time} or Start not known, Plan: {machine} · {runner}. or No machine yet., the labels, link Open {job} in Pool > Jobs, button Open on GitHub |
| Wait words, no runner has its labels | No runner has the label {label}. Check the repository's runs-on variable. (labels: No runner has the labels {a}, {b}. ...) |
| Pool > Overview, Routing labels in use | The labels and their jobs show at once; the last column says checking until the runner list is read, then the runners, or none yet; not read when the list failed |
| Pool > Live, panes | Jobs over time (Each row is a slot of a machine. Scroll left for the past 24 hours, right for the forecast.), Machines |
| Pool > Live, empty | No job runs or waits. Jobs show here as they come. |
| Pool > Machines, lead | {n} machines, {m} need a look. (or `, all taking jobs.`) {k} jobs run across them now. A row opens the machine. Said as the live line under the title. |
| Pool > Machines, table | Pane All machines {n}; table Every machine of the pool, problems first; columns Status, Machine, Slots busy ({busy} of {slots}), CPU, Memory, Disk used, Version, Last seen; a value the machine does not report reads no data (Version: unknown); Status word online, draining, offline, stopped or needs a look. |
| Pool > Machines, needs a look line | One line above the table for each machine with a problem: the Status, the bold name, then the reason: Offline since {time}: {why}. Draining: {why}. or the controller's own words. |
| Pool > Jobs | One list of every job: filter All, Queue, Running, Done; Range; Group by; Export CSV. A row's button says Details; for a waiting job its panel says why it waits and when it starts. |
| Live updates paused | The shell banner says: Live updates paused. The data on screen is the last that arrived. The lists ask again every 5 seconds, and the console reconnects by itself. |
| Analytics tabs | Suggestions, Insights, Charts, Run elsewhere |
| Analytics lines | Suggestions: Changes that would make the pool faster. Ranked by the time they save. Insights: Where the time goes, from past runs. Charts: Numbers over time. Run elsewhere: Jobs that another runner ran, not your pool. |
| Suggestions segments | Do next, Tests, Guardrails |
| Insights panes | Four numbers; Where the time goes; Busiest repositories; Failed jobs; Waits; Runner timeline |
| Insights, Waits pane | Pane Waits: columns Label, Median, Slowest 10%; a value the data does not give reads not known; empty: No finished jobs in the last 7 days.; error: Could not load the waits. (LOOK66) |
| Insights, Runner timeline pane | Pane Runner timeline: the shared slot timeline, compact; empty: No job ran, runs or waits in the last 24 hours. (LOOK66) |
| A suggestion about a project | The title names the repository: {title} ({repository}) unless the title has it already |
| Path forward | Pane title: Path forward. Line: Do these in order for {repository}. List name: Steps |
| Doctor | Needs you is the first pane. Doctor shows no suggestions. |

## Setup and Doctor words (LOOK64, from the LOOK54 prototype)

`{n}` is a number, `{name}` a machine or an area. Built from the shared Card, CardGrid, LevelBar, Table, Facts, Status and Tag parts; no rule, token or component changes.

| Where | Words |
|---|---|
| Summary, cards | Machines, Runners, Repositories; each has a link: Open Machines, Open Runners, Open Pool setup; a card still waiting for its data says Loading the pool figures. |
| Summary, Machines card | {n} machines, {cpu} CPU and {gib} GiB in the pool. (`pool size not set.` until a machine has a size) |
| Summary, Runners card | {n} runners: {p} persistent, {e} ephemeral. |
| Summary, Repositories card | {n} repositories use the pool. / No repository uses the pool yet. |
| Summary, pane and rows | Setup steps: Connect GitHub, First machine, First repository; each is done, to do, or its action (Add a machine, Choose repositories) |
| Machines, columns | Machine, System, Pool, Load budget, State |
| Machines, Pool cell and Load budget cell | {cpu} CPU / {gib} GiB, or not set; {n}% memory, {n}% CPU |
| Machines, pool size card | Title {name}: pool size. Bars: CPU in the pool ({n} of {total} CPU), Memory in the pool ({n} of {total} GiB). Link: Change the pool size |
| Size and backends, panes | Size classes (columns Class, CPU, Memory; line Preset: {preset}.), Backends (columns Backend, Allowed, Version), Machines, Demand |
| Backends, Allowed cell | allowed, allowed on {n} of {m}, off |
| Pool setup, columns | Repository, Pool, Runner type, Fallback label, Jobs now |
| Pool setup, Pool cell | pool on, pool off, left the installation |
| Pool setup, Jobs now cell | {n} jobs (running and queued) |
| Pool setup, pane | GitHub App; rows App (installed), Webhooks (delivering, or {n} repositories missed a delivery), Owners |
| Doctor, Needs you rows | Each row has its own Open button that goes to the fix |
| Doctor, panes | Needs you, Checks (one card per area: {n} of {n} ok, or {n} problems in {m} checks), Fix: {area} (what to do about each problem of the area) |

### Suggestion steps words

The numbered steps of a suggestion, by its kind. `{repository}` is the repository the suggestion is about; `{subject}` the workflow file, job or test it names. Every step sentence is in the page's words and nowhere else (`apps/controller-console/src/screens/insights/steps.ts`).

| Kind | Steps |
|---|---|
| wait.hold | 1. Open Pool > Jobs and filter by {repository} and the job {subject}. 2. Open Why waiting on a row of that job and read what holds it. 3. Change what the reason names: the runner, the image, or the load budget in Setup > Size and backends. 4. Run the job again and check that its wait is shorter. |
| housekeeping.lane | 1. Open Setup > Runners and add a runner for the light jobs of {repository} ({subject}). 2. Give it the label that these jobs ask for. 3. Watch Pool > Queue Analysis: the light jobs should no longer wait behind heavy ones. |
| pool.size | 1. Open Setup > Size and backends. 2. Raise the job slots of the machine this suggestion names, or add a machine in Setup > Machines. 3. Save, then watch Pool > Queue Analysis for a shorter queue. |
| pool.idle_next_to_queue | 1. Open Setup > Runners and find the runners that sit idle while jobs wait. 2. Give them the label of the waiting jobs, or add the label to the jobs in the workflow. 3. Watch Pool > Live: the waiting jobs should move to the idle runners. |
| repo.slots | 1. Open Setup > Pool setup and open {repository}. 2. Raise the number of jobs that repository may run at once. 3. Save, then watch Pool > Queue Analysis for fewer jobs that wait on the repository limit. |
| run.critical_path | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Split the longest job, or let the jobs that do not depend on it start first (needs:). 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| run.superseded | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Add a concurrency group with cancel-in-progress: true, so an older run stops when a newer push arrives. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| run.duplicate_event | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Make the workflow start on one event only (push or pull_request), not both for the same commit. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| run.retested_tree | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Skip the run when the tree did not change, for example with a paths filter. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| run.fail_fast | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Set fail-fast: true on the matrix, so the other jobs stop after the first failure. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| workflow.timeout | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Add timeout-minutes to the job, a little above its slow end. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| workflow.retry | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Remove the retry that hides a failing step, or keep it on the one step that needs it. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| workflow.matrix_axis | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Remove the matrix value that adds no coverage, or run it on the main branch only. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| workflow.step_order | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Move the quick checks before the slow steps, so a failure shows early. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| workflow.cache | 1. Open the workflow file of {repository} on GitHub ({subject}). 2. Add the cache step from the snippet on this page to the job. 3. Commit the change on a branch and open a pull request. 4. When it is merged, read this suggestion again after the next runs: it goes away when the change works. |
| test.slow | 1. Open the test {subject} in {repository}. 2. Find what makes it slow: a wait, a download, or a large setup. 3. Make it faster, or move it to a job that runs after the quick ones. 4. Merge the change, then read this suggestion again after the next runs. |
| test.flaky | 1. Open the test {subject} in {repository}. 2. Run it ten times on your machine to see when it fails. 3. Fix the cause (a shared file, a clock, an order), or mark it as known flaky until you do. 4. Merge the change, then read this suggestion again after the next runs. |
| test.duplicate | 1. Open the tests named {subject} in {repository}. 2. Keep the one that checks more, and delete the other. 3. Merge the change, then read this suggestion again after the next runs. |
| test.no_assertions | 1. Open the test {subject} in {repository}. 2. Add a check of what it should do, or delete it if it checks nothing. 3. Merge the change, then read this suggestion again after the next runs. |
| (any other kind) | 1. Read the fix on this page and the evidence under it for {repository}. 2. Make the change it names, in the place it names. 3. Read this suggestion again after the next runs: it goes away when the change works. |

## Machine health words (LOOK58c, machines R5.72 to R5.79, web-console R5.154, R5.155)

Pool > Machines and the machine page (`/pool/machines/{id}`). `{os}` is the machine's own system name (*Linux*, *Windows*, *macOS*), `{x}` the reason the API gives, `{n}` a number, `{name}` a machine name. A value the API leaves out reads *unknown on {os}*; on the machine page the reason follows after a colon. It is never blank and never 0.

| Where | Words |
|---|---|
| Unknown value | unknown on {os}; on the page: unknown on {os}: {x} |
| Health badges (a status, UX-58) | healthy, health not reported yet, report is old, disk almost full, disk fills soon, ran out of memory, cannot reach GitHub, DNS fails, restarted unexpectedly, restart may stop jobs, restart pending, clock is off, agent out of date, runner app out of date, slowed by heat, on battery, can go to sleep |
| Key numbers, names | Uptime, Disk free, Days until full, Swap, Connectivity, Restart pending, Power, Sleep, Clock skew, Versions, Docker disk, Temperature, Load (1, 5, 15 min) |
| Key numbers, values | {n} days {n} h; {n}% on the {disk}; about {n} days ({disk}); none set up; {n} GB of {n} GB used; reaches GitHub in {n} ms; cannot reach GitHub; {n} ms to the controller; yes; yes, and it may stop running jobs; no; on battery; on mains power; can go to sleep; never goes to sleep; in sync with the controller; {time} ahead of the controller; {time} behind the controller; {n} GB in use; {n} °C; {n} °C, slowed by heat |
| Days until full, no figure | The API's note (for example: free space is not falling); not enough samples yet |
| Disk names | system disk, crsp data disk, Docker disk, runner work disk |
| Job stats, switch | Name: Job stats window. Choices: 24 h, 7 days |
| Job stats, lines | Succeeded, Failed, Cancelled, Timed out, Over memory, Stopped by crsp, Average run time, Average queue wait, Busy |
| Job stats, no average | no jobs yet |
| Job stats, last failure | Last failure: {job} in {repository}, {failed, timed out, ran over memory, stopped by crsp} {time ago}; none in the last 24 hours; none in the last 7 days |
| Job stats, top failing | {repository} {job}: {n} failure, {n} failures (a link to Pool > Jobs); No job failed in {window}. |
| Job stats, window words | the last 24 hours, the last 7 days |
| Runner line | {n} jobs, {n} failed or cut short, average run {time}, busy {n}%; no jobs in this window; No runner is on this machine. |
| Load, could not load | Could not load the health of {name}. Could not load the job stats of {name}. |
| Machine page, notes | This machine has not reported its health yet. Every value reads unknown until it does. The last report is from {time ago}. These values may be out of date. |
| Machine page, line | Health, job stats and runners of this machine. To change it, go to Setup > Machines. |
| Machine page, panes | Key numbers; Disks; Memory and swap; Network and clock; Restarts, sleep and power; Versions and Docker; Heat and load; Job stats; Jobs over time |
| Job stats, pane note | Jobs that finished in {window}. |
| Jobs over time, note | Each row is a slot of this machine. Scroll left for the past, right for the forecast. |
| Pool > Overview and Pool > Live, Jobs over time, note | Each row is a slot of a machine. Scroll left for the past, right for the forecast. |
| Queue Analysis, section | Where the queue lands on the slots (Waiting jobs are placed on the slots the scheduler gives them. A forecast is not a promise.) |
| Job page, waiting, chart label | Where this job waits |
| Slot timeline, labels | Jobs of the pool; Jobs of this machine; Loading the jobs over time; Could not load the jobs over time. |
| Slot timeline, empty | No job ran, runs or waits in the last 24 hours. |
| Disks, table | Disk, Path, Free, Size, Days until full |
| Memory and swap, facts | Swap, Memory kills ({n}, {n}, one recently), Last memory kill (none); table Scope, Name, Kills (Pool, Job) |
| Network and clock, facts | Round trip to the controller, Last heartbeat, Reconnects in 24 h, GitHub (reachable, not reachable), DNS (works, fails), Clock skew |
| Restarts, sleep, power, facts | Uptime, Last boot, Restarted without being asked, Restart pending, Why it is pending (not pending), May restart now, May stop running jobs, Updates waiting, Update active hours ({hh}:00 to {hh}:00), Automatic updates, Power, Sleep, Last wake |
| Versions and Docker, facts | Agent, Controller, Runner app ({v} (out of date)), Docker, WSL, Docker disk; table What, Size (Images, Build cache, Volumes, Containers) |
| Heat and load, facts | Temperature, Slowed by heat, Load 1 min, Load 5 min, Load 15 min, CPU taken by the host |
| Job stats, runner table | Runner, Jobs, Succeeded, Failed or cut short, Average run time, Busy |

## Variable name words (CRSP229, github-integration R5.28, R5.39, R5.102, R5.107, doctor R5.18, R5.19)

The repository variables crsp writes, as the console, the CLI and the Doctor name them. A name is shown as it is, in code style, never translated or shortened. `{OS}` is `LINUX`, `WINDOWS` or `MACOS`; `{SIZE}` is a size name such as `LARGE`; `{JOB}` is the job key in upper case with `_` for every other character; `{repo}` is `owner/name`.

| Where | Words |
|---|---|
| Pool variable of an OS | CRSP_RUNS_ON_{OS} (CRSP_RUNS_ON_LINUX, CRSP_RUNS_ON_WINDOWS, CRSP_RUNS_ON_MACOS) |
| Size variable | CRSP_RUNS_ON_{OS}_{SIZE} (for example CRSP_RUNS_ON_LINUX_LARGE) |
| Per-job variable | CRSP_{JOB} (for example CRSP_E2E) |
| Per-job variable of a job whose name starts with runs on | CRSP_JOB_{JOB}_{hash} (for example CRSP_JOB_RUNS_ON_LINUX_1A2B) |
| The runs-on a workflow should have | runs-on: ${{ fromJSON(vars.CRSP_{JOB} \|\| vars.CRSP_RUNS_ON_{OS} \|\| '"ubuntu-latest"') }} |
| Plan step, write | Write variable CRSP_RUNS_ON_{OS} of {repo} = {labels} |
| Plan step, delete an old name when the pool is turned off | Delete variable RUNS_ON_{OS} of {repo}. Workflows that read it will fail to start: {files}. |
| Audit, old name removed | RUNS_ON_{OS} (old name; CRSP_RUNS_ON_{OS} replaces it) |
| Audit, old light name removed | RUNS_ON_LIGHT (old name; no variable replaces it) |
| Runs-on finding, a workflow reads an old name | job {job} reads RUNS_ON_{OS}, an old name crsp no longer writes; read CRSP_RUNS_ON_{OS} instead |
| Doctor fix, literal labels | Use `runs-on: ${{ fromJSON(vars.CRSP_<JOB> \|\| vars.CRSP_RUNS_ON_<OS> \|\| '"ubuntu-latest"') }}` so the product keeps the labels correct. |
| Retired | the setting Old variable names (legacy_vars), and the names CI_RUNS_ON and CI_RUNS_ON_WINDOWS as crsp's |

## Analytics and reserved job words (LOOK65, web-console R5.165, R5.166)

The words of the four Analytics tabs as the approved LOOK54 prototype shows them, and of a reserved job. Built from the shared Pane, Card, Table, Tag, Status, Section, LinkButton, TrendChart and Timeline parts; no rule, token or component changes.

| Word | Where |
|---|---|
| Suggestions, best first | Title of the pane of the first Analytics tab. |
| #, Change, Sure?, Saves a week, Who decides | The five columns of Suggestions. |
| Fix: {text} | The second line of a Change cell: what to do. |
| about {n} min | The Saves a week cell. An estimate. |
| your yes | Who decides a change crsp makes after Review. |
| you, in the repository | Who decides a change that is made outside crsp. |
| Review the first change | The one primary under the Suggestions table. |
| {machine}: CPU today | Title of a pane of the Charts tab: the machine's CPU since midnight. |
| Percent of the CPU the machine gives the pool, measured every 15 seconds since midnight. | Note above the per-machine CPU panes. |
| No load measured on this machine today. | Empty per-machine CPU chart. |
| No machine yet, so there is no CPU to draw. | Empty Charts when no machine exists. |
| Free CPU, with and without a reservation | Title of the pane with the worked example. |
| A worked example, not your pool: a job that needs 8 CPU, on a machine where small jobs keep taking the CPU that frees up. | Hint of that pane. |
| Without a reservation, With a reservation, Free CPU, What the big job needs | Labels of the two example charts and their lines. |
| minute {n} | The axis labels of the example. |
| Run elsewhere | Title of the plain table of the last Analytics tab. |
| Job, Repository, Runner, Took, Result | Its columns. |
| No job runs on another runner. | Its empty state. |
| Reserved | Filter chip of Pool > Queue Analysis: the job its machine keeps room free for. |
| reserved, is reserved: the machine keeps room free for it | The short and the long wait reason of a reserved job in the Jobs tables. |
| Reserved: {text}. / Reserved. The machine keeps room free for this job. | The overview line of a reserved job. |
| is reserved: {machine} keeps room free for it since {time} UTC | The detail of a reserved bar on the slot timeline. |
| {job} ran out of time after {span}; crsp stops it {now or in a span} | The detail of a timer ran out bar of a running job. |

## Machine uptime words (CRSP263, machines R5.83 to R5.86)

The words of the Uptime section of the machine page. Built from the shared Section, Stack, StatGrid, StatTile, Facts, Table, Status, Text, Loading, Failed and Button parts.

| Word | Where and meaning |
|---|---|
| Uptime | The section title. |
| Last 24 hours, Last 7 days, Last 30 days | The labels of the three tiles. |
| {n}% online | The value of a tile: the share of the watched time the machine sent heartbeats. |
| took jobs {n}% of the time | The line of a tile: the share of the watched time it was online and took new jobs. |
| {window}, watched for {time} | A line under the tiles for a window the controller has watched for less than its length. |
| No uptime yet. The controller has not seen this machine. It counts from the first time it does. | A machine with no history. No percent is shown. |
| This machine took jobs the whole time it was watched. | No period without jobs. |
| While a machine takes no jobs, new jobs go to the fallback runner when one is set up. The newest 50 times of the last 30 days: | The line above the table. |
| Times this machine took no jobs | The caption of the table. |
| From, Lasted, State, Why | Its columns. Lasted reads Now while the period goes on. |
| Offline, Online, took no jobs | The State words of a row. |
| No sign of life for 30 seconds | Why, offline: no heartbeat (`heartbeat_lost`). |
| Its clock was ahead of the controller's | Why, offline (`clock_skew`). |
| The controller was not running | Why, offline (`controller_stopped`). |
| Stopped from the console, The mode is Paused, Paused from the tray, On battery, Busy: the load was over the budget, The base image is missing, Free disk space is low | Why, online and not taking jobs (R5.62). |
| Could not load the uptime. | Failed state, with Try again. |

## Dependency setup words (CRSP248, dependency-setup spec 4)

The words of the wizard "Get this machine ready" and of its doors. Built from the shared Wizard, Message, Card, Facts, CheckRow, ChoiceField, CodeBlock, Disclosure and Ask parts; no rule, token or component changes. `{machine}` is the machine's name, `{items}` the names of what is installed ("WSL2 and Docker"), `{n}` a number.

| Word | Where |
|---|---|
| Get this machine ready | Name of the wizard, its page title and the link of every door (Add runners, Add machine, Setup, the doctor finding machine.engine). |
| Look, Choose, Review, Installing, Verify, Done | The six steps (Check is a retired word, so the first step is Look). |
| Reading the machine | The one wait line of the first step. |
| This PC cannot run Linux containers yet / This machine cannot run Linux containers yet | Headline of the first run (the first on Windows). |
| Docker is installed but not running. | Headline when only the engine is stopped. Primary Start Docker (busy: Starting Docker). |
| Missing / Installed but not running / Installed, but the wrong kind / Ready | The state of each item in the facts list, then its reason. |
| Install {items} | The primary of the first run, computed from the facts. |
| About {n} minutes, one restart. | The line above the primary of the first run (not in the button, so the button is one short line on a phone). |
| Way to get it, (recommended) | The choice field when more than one way is offered; the recommended way is marked, the others stay. |
| Do it myself, Try again, Use another machine | Beside the primary of the first run. |
| Run these steps on {machine}, then press Try again. | Above the copyable steps. |
| crsp cannot reach {machine}. | Offline machine. No install is offered. Primary Try again. |
| crsp will install {items} on {machine}. | First line of Review. |
| Get {machine} ready (busy: Installing) | The primary of Review. Not now is on its left (LOOK172). |
| crsp found what {machine} lacks to run its Linux runners. Nothing is installed until you press the button. | Guide above Review. |
| {n} things will be installed or started on {machine}. Jobs that run now are not interrupted. | First line under the guide of Review (`{n} thing` for one). |
| Version, Comes from, Download, Disk space, Time, Administrator, Restart, Licence, To undo | The facts of each item on Review. Needed / Not needed, Likely / Not expected. |
| Download {size}, disk space {size} of {size} free, about {n} minutes, needs an administrator, one restart. | The summary line of Review. |
| I have the right to use Docker Desktop | Licence tick; the primary stays off until it is ticked. |
| Tick the licence box first. | Reason beside the off primary. |
| Show the log | Folded live log of the work step. |
| On {machine}. You can leave this page; the work goes on. | Line of the work step. |
| Restart needed to finish. | Paused. Primary Restart this PC now (asks first), other Later. |
| Restart {machine} now? / The machine restarts at once. crsp goes on when it is connected again. | The question before the restart. |
| Stopped before the next step. {n} items were installed. What was installed stays; Continue picks up where it stopped. | Stopped. Primary Continue, other Undo what was installed. |
| Undo what was installed on {machine}? / Only what crsp added in this run goes. Software that was there before stays. | The question before the undo; it names each item. |
| Undone. What this run added was removed. Software that was there before was not touched. | After the undo. |
| Installing {items} did not finish. {why} {what next} | Failed. Primary Try again; others Show the steps for myself, Undo what was installed. |
| {machine} is ready. Docker runs and its Linux runners take jobs again. | Done. |
| Installed by crsp: Nothing, Engine version | Rows of Done. |
| To undo, remove only what is listed above. crsp can do it for you: Undo what was installed. | Done, how to undo. |
| Continue, Continue where you were, Open the machine | Primary of Done (back to the task, or the machine page). |
| No container engine answers on {machine}. Linux runners need one. | Door note on Add machine and Setup. |
| {machine} cannot run Linux containers yet. | Door note on Add runners. |

**Machine page door (CRSP711).** Words on the machine's own page, built from the shared Message and LinkButton; `{machine}` is the machine's name, `{backends}` a list such as "WSL2 is missing, Docker is not running".

| Word | Where |
|---|---|
| {machine} is not ready to run its runners: {backends}. | Needs you note at the top of the machine page when a backend its runners need, or any backend that runs Linux, is missing or not running. |
| WSL2 is missing / Docker is not running | One part of that list: missing when the machine does not have the backend, not running when it has it and it does not answer (Docker, Podman, nerdctl, WSL2, Hyper-V, KVM, Tart, Firecracker). |
| No container engine answers on {machine}. Linux runners need one. | The same note when the machine lists no backend that runs Linux. |
| Get this machine ready | The button of the note (the existing word). |

## Rollout words

The pane *Rollout* on a repository's page (operations R5.42, github-integration R5.66).

| Where | Word |
|---|---|
| Pane title | Rollout |
| Lead | How much of {repository} the pool takes. Each move asks first. You go one step forward at a time and back whenever you like. |
| Facts | Step; What it means |
| Steps | Off, Observe, Shadow, Canary, Live |
| Off | No trial. Jobs go where the repository sends them. |
| Observe | Only watches. crsp writes down what it would do for each queued job and starts nothing. |
| Shadow | crsp copies the marked workflow while the real jobs stay on GitHub. |
| Canary | The chosen jobs run on the pool. The other jobs stay on GitHub. |
| Live | Every job of this repository runs on the pool. |
| Forward button | Go to {step} (disabled with the reason when the pool is off or the person is not an admin) |
| Back buttons | Back to {step}, one for each earlier step |
| Canary fields | Jobs that use the pool (help: Job names, separated by commas.); Share of the other jobs (%) |
| Pool off | The pool is off for this repository. Turn it on first. |
| Question | Move {repository} to {step}? Lines: From {step} to {step}. / what the new step does. Buttons: Move (busy: Moving), Cancel |

## Remove from the pool words

The pane on the page of a machine that is not the controller's own (machines R5.40 to R5.42).

| Where | Word |
|---|---|
| Pane title and button | Remove from the pool (busy: Reading what goes) |
| Lead, online | {machine} stops taking jobs, waits for the running jobs, then its runners, images, caches, settings and key go. A running job is never cut. |
| Lead, offline | {machine} is offline. Its key is revoked at once and its runners are deregistered from GitHub. Its own files stay until crsp is removed from it. |
| Question | Remove {machine} from the pool? Lines come from the controller: the machine, each runner (deregistered from GitHub), its images and caches, its settings, its key, and the running jobs. Buttons: Remove (busy: Removing), Cancel |
| Failure | Could not read what goes. {reason} |

## Minutes and money saved words (CRSP256, observability R5.15 to R5.19, R5.34)

The words of the savings tiles, the Savings and Compare tabs and the Savings rates section. Built from the shared StatTile, StatGrid, Segmented, DatePicker, Table, Section, Message, NumberField, SelectField and Button parts; no rule, token or component changes.

| Word | Where |
|---|---|
| Minutes saved today, Money saved today | Labels of the two Overview tiles. |
| min, estimate | The unit of the minutes tile and of the money tile. |
| Rates copied {date} | The change line of the money tile. |
| Savings, Compare | Two tabs of Analytics. |
| Minutes and money the pool saved against GitHub-hosted runners. | Lead of the Savings tab. |
| The same jobs on crsp and on GitHub-hosted runners. | Lead of the Compare tab. |
| Range; Today, 7 days, 30 days, A range | The range choice. |
| From, To, Pick the first and the last day. | The two dates of a range and their hint. |
| The last day is before the first day. | Problem note when the two days are the wrong way round. |
| Minutes saved, Money saved, Jobs | Tiles of the report. |
| By repository, By system, By machine | The three tables. |
| Repository, System, Machine, Jobs, Minutes, Money | Their columns. |
| Estimate. Jobs of public repositories count their minutes but save no money: GitHub-hosted standard runners are free there. | The note under the tiles (from the server). |
| {n} of these minutes are from public repositories. Public repositories count their minutes but save no money. | Note when public minutes exist. |
| {n} job has / jobs have no rate for its system, so it adds no money. | Note when a job has no rate. |
| No job ran on the pool in this range. | Empty state of the report. |
| Rates copied from {address} on {date}. / ... You changed some rates. | Last line of the report and first line of the rates. |
| Savings rates | Title of the Settings section. |
| The price of one minute of a GitHub-hosted runner, used to work out the money saved. The shipped rates are copied from the GitHub page named below; change a rate when your plan differs. | Its hint. |
| {os} {size}, dollars per minute | Label of a rate field. |
| Price {machine} as | Label of a machine's size choice. |
| Reset to shipped rates, Resetting | The button and its busy word. |
| The rates are the shipped rates already. | Reason the reset is off. |
| Savings rates saved., The shipped rates are back. | Done notes. |
| crsp against GitHub-hosted runners | Title of the Compare pane and caption of its table. |
| Repository, Days | The Compare fields. |
| Write it as owner/repo. The comparison reads finished jobs from GitHub and starts nothing. | Help of the repository field. |
| Write the repository as owner/repo. | Reason Compare is off. |
| Compare, Comparing | The button and its busy word. |
| Job, crsp, median run, Hosted, median run, Minutes saved, Cost avoided | Columns of the Compare table. |
| Nothing compared yet. Write a repository and press Compare: each job shows its median run on crsp and on GitHub-hosted runners, the minutes saved and the cost avoided. | Compare before its first run (CRSP412). |
| No job of this repository ran on both kinds of runner in this window. | Empty Compare. |
| Hosted minutes are free for a public repository, so there is nothing to compare. | Public repository in Compare. |
| In this window: {n} minutes saved, {amount} avoided (estimate). | Total line of Compare. |

## Savings, Compare and Run elsewhere pages (LOOK182, port P28; Q-A9, Q-A10)

Built from the shared Pane, PaneColumns, StatTile, Table, SelectField, ActionBar, Button, TrendBars, Disclosure, CodeBlock, Status and TextLink parts. They replace the range, date and field words above where they differ.

| Word | Where |
|---|---|
| Against GitHub-hosted runners, {range in words}: {amount} and {n} minutes of billed time. | Lead of Savings. |
| Saved, Minutes run on your machines, Jobs | Tiles of Savings. |
| By repository, By machine; Savings by repository, Savings by machine | Panes and table captions of Savings. |
| Repository, Minutes, Saved; Machine, Jobs, Minutes, Saved | Their columns. |
| Rates used: Linux {rate}, Windows {rate}, macOS {rate} a minute. | Line under the machine table. |
| {repository}: {range in words}, its jobs on crsp and on GitHub-hosted runners. | Lead of Compare. |
| Repository | Pane and choice of Compare. |
| Nothing compared yet. Choose a repository and press Compare: ... | Compare before its first run. |
| The range changed. Press Compare to load this repository again. | Note when the range changed after the last Compare. |
| No repository ran a job on the pool in this range, so there is nothing to compare. | Empty Compare. |
| Run time; By job | Panes of Compare. |
| On crsp, GitHub-hosted, Runs, Would cost | Columns of the By job table. |
| Median {time} on crsp; about {time} on GitHub-hosted. | Run time pane. |
| Waiting for a runner: crsp {time} at the slow end; GitHub-hosted {time}. crsp costs {amount} a minute. | Run time pane. |
| {n} jobs ran on another runner instead of the pool in {range in words}. That cost {amount}. | Lead of Run elsewhere. |
| Jobs that left the pool | Pane of Run elsewhere. |
| elsewhere | Status word of a job. |
| Ran on {runner}, {amount}. {why} | Line of a job. |
| Its runs-on has no crsp label, so GitHub gave the job to its own runner. | Why: labels. |
| It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners. | Why: cloud. |
| The repository is not on the pool yet. | Why: new. |
| Move it to the pool; Keep it on the pool | Folds of a job. |
| Turn Cloud overflow off, or add capacity. Change Cloud overflow | Body of Keep it on the pool. |
| No job ran on another runner in this range. | Empty Run elsewhere. |

## Summary line words (CRSP298, UX-86)

One line of counts, number first, on Setup > Runners, Setup > Summary and the Overview.

| Where | Word |
|---|---|
| Pool line | {n} machine(s) · {n} runner(s) — {n} idle · {n} busy · {n} not ready |
| Totals words | machine, machines, runner, runners |
| State words | idle, busy, not ready (warning colour above zero), failed (danger colour above zero) |
| Setup > Summary, Runners card | {n} runner(s) — {n} persistent · {n} ephemeral |
| Setup > Summary, Machines card | unchanged sentence: {n} machine(s), {cpu} CPU and {gib} GiB in the pool. |

## Live progress words (CRSP247, UX-88 to UX-90)

| Where | Words |
|---|---|
| Terminal pane title | Command log |
| Terminal toggle | Show log / Hide log |
| Terminal jump | Jump to latest |
| Terminal empty | No commands yet. |
| Machine header | {name}, {controller or agent}, {system} |
| Role tags | controller, agent |
| Error line mark | error |
| Download line | {done} of {total}, {speed}/s, about {time} left |
| Download, no rate yet | {done} of {total}, measuring speed |
| Download, no total | {done} so far, {speed}/s |
| Bar, whole job | {n}% of the whole job |
| Bar, phase | Step {i} of {n}: {phase} |
| Bar, no percent | {phase}. {reason} No % is reported. {elapsed} |
| Elapsed | {time} elapsed |
## Runner table words

| Word | Where |
|---|---|
| Type | Column head of the runner tables (Setup Runners tab, Pool machine card): `persistent` or `ephemeral`. |
| Isolation | Column head next to Type: `container`, `VM`, `microVM` or `on the machine` (a runner that runs as a service on the host itself). |
## Live announcement words (CRSP271c, UX-17)

What a screen reader is told when live numbers change. Not drawn on the page. One sentence per region, at most once per 10 seconds.

| Where | Word |
|---|---|
| Pool, the four counts | {n} running, {n} starting, {n} queued, {n} with no runner that fits |

## Downloads words (dependency-setup DEP15, CRSP278)

The tab Downloads of Images and caches: what the controller keeps for machines that cannot reach the internet. One card per dependency; the state is a word with a glyph (UX-58).

| Word | Where and meaning |
|---|---|
| Downloads | The tab name, next to Images, Caches and Registry. |
| Installers, Runner packages, Agent packages | The three section titles. |
| A machine without internet installs from this controller first. The controller downloads each file, checks it against the checksum of this release, and keeps only a file that matches. If this controller has no internet either, import the file here. | The line above the sections. |
| Nothing to keep yet. This release lists no downloads. | The empty state. |
| State, Version, From, Kept, Kept since | The fact names of a card. |
| Ready on the controller | State: the controller holds a checked copy it downloaded. |
| Ready, imported by you | State: the controller holds a checked copy the person imported. |
| Not downloaded yet | State: the controller holds no copy. |
| Not kept | State: the last download did not match the checksum or failed; the reason follows in a Problem message. |
| Cannot be checked in this release | State: this release has no checksum for it, so no file is kept. |
| crsp cannot check a file for it, so it keeps none. Use Do it myself in Get this machine ready. | The line under that state. |
| Download now | The button that makes the controller download the file (busy word: Downloading). Admin only. After a copy is kept the word is Download again. |
| Import a file | The button that opens the file field of the card. Admin only. |
| File you downloaded | The name of the file field. |
| crsp keeps it only when it matches the checksum of this release. | The help of the file field. |
| The file is over 2 GB. | The refusal when the chosen file is too large. |
| Import | The button that sends the chosen file (busy word: Importing). |
| Choose the file first. | The reason beside a disabled Import. |
| This release has no checksum for it. / This release has no download address for it. | The reason beside a disabled Download now. |

## Live run words of the update, restart and add-runners wizards (CRSP336, UX-88 to UX-90)

The rows the console writes into the Terminal and the phases of the weighted bar for the three wizards that have no event stream. Component words stay in Live progress words.

| Where | Words |
|---|---|
| Restart (machine), phases | Waiting for running jobs to end; Restarting the service; Connecting again |
| Restart (machine), command | Restart the service of {machine} |
| Restart (machine), lines | Accepted. No new jobs are taken.; Waiting for {n} running jobs to end; Restarting the service; The service is connected again.; Waiting for the service to connect again; The service could not restart. |
| Restart (machine), reasons | {n} running {job or jobs} left; the time it takes is theirs.; The running jobs are ending.; The service reports no percent.; The service has not connected yet.; Asking the console to restart the service. |
| Update, phases | Waiting for running jobs to end; Downloading the release; Installing; Restarting the service |
| Restart (service), phases | Waiting for running jobs to end; Restarting the service; Connecting again |
| Update and restart (service), command | Update to {version}; Restart the service |
| Update and restart (service), lines | Starting; Waiting for running jobs to end; Downloading and checking the release; Installing; Restarting the service; The service is restarting. Waiting for it to answer.; Version {version} answers.; The service answers again. |
| Update and restart (service), reasons | Asking the service to begin.; The service reports no percent here.; The service reports no percent while it restarts. |
| Update and restart (service), State while it works and the service says idle | Starting the update; Restarting the service |
| Console side of a row | This console, controller; The service, controller |
| Add runners, phases | one per plan step, in the step's own words |
| Add runners, lines | Done; Skipped, nothing to do; Waiting for {step}; Failed: {reason}; The step does not report a percent.; Waiting for the step before it |
| Add runners, reasons while it registers | Registering {runner} for {repository}, {n} of {m} repositories |

### Pool setup words (CRSP340)

| Where | Words |
|---|---|
| Groups | Needs you; Using the pool; Not using the pool |
| Group lines | Nothing here. Empty Using the pool (CRSP412): No repository uses the pool yet. Tick one under Not using the pool, then press Turn on. Empty Not using the pool: Every repository uses the pool. An empty group shows no button. |
| Page note | {n} public repositories are not listed: the pool serves private repositories only.; Open the setting; left the installation; {n} selected; Add a repository |
| Group actions | Repair; Repair {n}; Turn off; Turn off {n}; Turn on; Turn on {n} |
| Locked reasons | Tick at least one repository.; You need admin rights on this repository in GitHub.; Public repositories are off. Turn them on in Settings first. |
| Health tiles | Machines; Runners; GitHub App; Repositories; {n} online; {n} ready; Installed; {n} of {m} use the pool; {n} needs you; all well; webhooks delivering |
| Change wizard | Turn on the pool; Turn off the pool; Repair the pool; These will start using the pool; These will stop using the pool; These will be repaired; Their runners are removed and their settings are kept.; The missing variable is written again.; Nothing to repair: the variables are already right.; Technical steps ({n}); Turning on; Turning off; Repairing; Adjust the pool runners for {repo}; Check the variables of {repo}; using the pool; not using the pool; Back to the repositories; No repository was chosen. Go back to Pool setup and tick the repositories first.; Tick the repositories in Pool setup first. (CRSP412: why Turn on is off with nothing chosen) |
## Runners filter words (CRSP339, the owner's pick of option 3)

The filter bar of Setup > Runners. One row: search, Filters, the selection words. A wide screen opens the four joined-choice rows in the page; a phone opens a bottom sheet.

| Where | Words |
|---|---|
| Toolbar, search | Search runners |
| Toolbar, filter button | Filters; Filters ({n}) when n are set |
| Rows, names above the joined choices | System; Isolation; Kind; Size |
| Rows, first choice of each | All |
| Active filters, one tag each, when the rows are folded | System: Linux; Isolation: VM; Kind: persistent; Size: xl |
| Active filters, button | Clear filters |
| Phone sheet, title | Filter runners |
| Phone sheet, drop-down first choices | Any system; Any isolation; Any kind; Any size |
| Phone sheet, buttons | Clear filters; Show {n} runners (Show 1 runner for one) |

## Debug access words (CRSP331)

The words of the Debug access card on a job page and of the debug session API answers (debug-access R5.2, R5.3, R5.14, R5.24, R5.34). Disabled-with-reason, ask first (UX-9) and the busy word rule apply.

| Word | Where and meaning |
|---|---|
| Debug access | The section title on a job page (not shown for a queued job). |
| Open debug session | The one action of the card and the title and action of the reason dialog. Admin only (busy word: Opening the session...). Disabled with the server's reason beside it. |
| Reason | The field of the reason dialog. Help: One line, 3 to 200 characters. It goes into the audit log. Mistake: Write a reason of 3 to 200 characters. |
| Can see this job's files and its running processes' output, not its secrets. | What the shell sees: on the card, in the reason dialog and on the repository setting. |
| A session ends after {limit} min, or after {idle} min with no key pressed. | Under the button when the repository allows sessions. |
| Opened by, Reason, Opened, Time left | The facts of an open session (Time left uses the time-left words). |
| Extend | Adds 15 min, once (busy word: Extending). Disabled reason: A session can be extended once. |
| End | Ends the session; asks first (busy word: Ending). |
| End this debug session? | Question card title. Intro: The terminal of {user} on job {job} closes at once. Item: Every process the session started is stopped. |
| Past sessions of this job | Table title and caption. Columns: Who, From, To, Reason, How it ended. Long reason button: Full reason. |
| open, time limit, idle limit, job ended, ended by the user, ended by an admin, debug sessions switched off, connection lost, error | How it ended, a status word. |
| No debug sessions yet. Open one from a running job. | Empty state of the table. |
| Could not open the session. {why} / Could not extend the session. {why} | Problem messages. |
| Debug sessions are off for this pool. | Refusal: the pool switch is off. |
| Debug access is off for this repository. | Refusal: the repository setting is off (the default). |
| Only admins can open a session. | Refusal for a viewer. |
| Only the owner can open a session on this repository. | Refusal: the repository is set to Owner only. |
| This repository is not in the pool's GitHub App installation. | Refusal: an unknown or archived repository. |
| Not available for public repositories. | Refusal and the disabled reason of the repository setting. |
| This job runs for a pull request, which may come from a fork. | Refusal: a pull request whose head repository differs from the repository or is not known; a same-repository pull request is allowed. |
| crsp does not know this job's environment, so it cannot be entered safely. | Refusal: an isolation crsp cannot enter safely, or a container shared with another running job. |
| This job runs on a persistent runner. Turn on Allow on persistent runners for this repository first. | Refusal: a persistent runner while the repository does not allow it. |
| You have 2 sessions open. End one first. | Refusal: the per-user cap. |
| The job is not running. | Refusal: queued or finished. |
| This machine cannot open debug sessions yet. | Refusal while no agent can enter a job's environment. |
| This runner keeps files between jobs. | Warning on a persistent runner (allowed only when the repository allows it). |
| Not run on a real Mac yet. | Warning on a macOS target (R5.34). |
## Settings tab words

The tabs of Settings (CRSP365): Access, Repositories, Themes, Networking, Updates, Data, Audit log. The old Console tab is Themes (Appearance) and Networking (Notification channels, Network, Metrics).

| Words | Used for |
|---|---|
| Themes | The Settings tab that holds Appearance (was Console). |
| Networking | The Settings tab after Themes that holds Notification channels, Network and Metrics. |

## Update progress words

Where an update shows (CRSP364, CRSP368). The progress lives only in the Updates pane; other pages carry one short line.

| Words | Used for |
|---|---|
| An update is running. | The one top line on every page except Updates (no bar). |
| See the update | The link in that line; it goes to Settings > Updates. |
| Restarting, back in a moment. | The one restart line inside the Updates pane (no Note). |
| Last checked {time}, by {who} (manual). | The Updates pane line after a check a person asked for. |
| Last checked {time} (automatic). | The Updates pane line after crsp's own check. |
| Could not look for updates at {time}. crsp tries again soon. | The Updates pane line when the last check did not reach GitHub. |
| Could not look for updates: GitHub did not answer. Version {version} is installed; crsp tries again soon. | The state line under the Could not look word, in place of Up to date. |
| Could not look | The state word of the Updates card after a check that did not reach GitHub. |
| See all in the Audit log | The link under that line; it opens the Audit log. |
| Waiting for jobs to end | The stage of a running update while the machine drains (CRSP409). |
| Downloading / Downloading {percent}% | The stage while the release downloads; the percent only when the size is known. |
| Installing / Restarting | The stage while it installs and while the service restarts. |
| Updating {from} → {to} | The line under the stage: the version that runs and the one being installed. |
| Waiting for 1 running job to end. It is never stopped. / Waiting for {n} running jobs to end. They are never stopped. | What the drain waits for. |
| Nothing runs now. The update goes on in a moment. | The drain waits for no job. |
| Waiting for the machine to answer since {time}. crsp asks it again every 30 seconds. | The machine did not answer three Drains (machines R5.87). |
| Cancel the update (busy: Cancelling) | The button while the update waits or downloads. |

### Update did not start, why it failed, steps (CRSP421, CRSP418, CRSP423, CRSP419)

| Words | Used for |
|---|---|
| Update did not start | The state word of the Updates pane when the update was refused before it began (refusal busy, no_update, locked, drain_refused, no_drain). It is never *Update failed*: nothing was installed, there is no rollback and no failure is counted. |
| The update did not start. Another update or restart is already running. Nothing was installed. Wait for it to end, or cancel it. | Refusal busy. |
| The update did not start. Version {version} is already the newest. Nothing was installed. | Refusal no_update. |
| The update did not start. Another install holds the update lock. Nothing was installed. If none runs, restart the service. | Refusal locked. |
| The update did not start. The machine would not stop taking jobs. Nothing changed. Try again from the machine page. | Refusal drain_refused. |
| The update did not start. This machine has not joined the pool. Nothing changed. | Refusal no_drain. |
| Why it failed / Why it did not start | Title above the engine's own words (`cause`) of a rolled back, skipped or refused update. |
| Last lines of the log | Title above the last lines of the controller's log (`log_lines`, `error_lines`), drawn in the shared code box. |
| Download, Check the download, Wait for running jobs to end, Run the installer, Restart the service, Test the new version | The names of the steps on the update and restart page and in the compact update window, in this order (the steps the service sends). |
| Not started / Waiting / Running / Done / Failed | The state word of a step. |
| {done} of {total}. | A running download, in sizes (for example 4.0 MB of 10.0 MB). With no known size: {done} so far. |
| Checking the signature and the checksum. | The verify step while it runs. |
| Waiting for 1 running job to end. It is never stopped. / Waiting for {n} running jobs to end. They are never stopped. | The wait step, with one line under it for each job: repository, workflow, run and job. |
| No job is running. Checking that the machine is idle. | The wait step while it waits on nothing. |
| The machine does not answer. crsp asks it again every 30 seconds. | The wait step when the machine does not answer the drain. |
| Waiting for {name} to finish installing. Windows installs one program at a time. / Waiting for another installer to finish. Windows installs one program at a time. | The installer step while another installer holds Windows Installer. |
| Installing, {percent}%. | The installer step while it runs, when the installer log gives a percent. |
| Waiting for the service to come back. / Testing the new version. | The restart and test steps while they run. |
| Running for {time}. / Took {time}. / Stopped after {time}. | The time a step ran: from its start to its end, or to the service's clock while it runs. A step with no times says only its state. |
| Wait longer, Wait longer waits {n} more minutes. Running jobs are never stopped. | The button and its line under the job that holds a drain (machine page); {n} is the machine's drain timeout. Busy: Waiting longer. Failure: Could not wait longer. {reason} |
## Cloud overflow words (CRSP281)

| Where | Words |
|---|---|
| Settings, Repositories, section | Cloud overflow |
| Settings, Repositories, intro | When no crsp machine can take the jobs of a repository that turned its fallback on, they go to the first target below that is on, serves the system and has minutes and budget left. A target with no minutes or budget left is skipped. This can cost money. |
| Order list | Overflow order; targets GitHub-hosted runners, AWS EC2 runners |
| Target pane | Title: the target name. Checkbox: Use {target}. Field: Label of {target}. Help for GitHub-hosted runners: Leave it empty for ubuntu-latest, windows-latest and macos-latest. Help for AWS EC2 runners: The label your EC2 runners carry in the workflow. |
| Minutes field | Minutes of {target} per repository and month ({n} min, 0 to 1000000). Help: 0 means no limit. When a repository has used them, the next target is tried. |
| Total minutes field | Total minutes of {target} per month ({n} min, 0 to 1000000). Help: 0 means no limit. Counted over all repositories together. When they are used, the next target is tried. |
| Budget field | Monthly budget of {target} ({n} USD, 0 to 1000000, two decimals). Help for GitHub-hosted runners: In dollars. 0 means no budget. Counted over all repositories together, at the price per minute below. When it is used, the next target is tried. Help for AWS EC2 runners: In dollars. 0 means no budget. The budget is enforced only when you set a price per minute for AWS EC2 runners. |
| Price field | Price per minute of {target} (USD) ({n} USD, 0 to 1000, four decimals). Help for GitHub-hosted runners: In dollars. 0 means the rate of Savings for the system of the job, at the standard size. Help for AWS EC2 runners: In dollars. 0 means no price, so the budget is not enforced. Set what a minute of your EC2 runners costs. |
| Minutes help, both limits | 0 means no limit. When a repository has used them, the next target is tried. A target is used only while both limits have minutes left. |
| Where jobs go now | Pane: Where jobs go now. Table: Repository, Jobs go to, Why. Jobs go to: {target}, Cloud runners, Waiting, minutes used up, Waiting for a machine. Why: No crsp machine is up. / Every target has used its minutes. / Overflow has not started for this repository. Empty: No repository is on cloud overflow now. |
| Minutes used | Pane: Minutes and money used this month. Table: Target, Used this month ({n} min), Money used this month (${n.nn}, or No rate), Monthly budget (${n.nn}, or No budget, or ${n.nn}, no rate, budget not enforced), Total limit, Limit per repository ({n} min or No limit). Empty: No cloud target is on. |
| Overflow order | Pane: Order (level 3) around the order list of the cloud targets. |
| System checkboxes | {target} serve Linux, {target} serve Windows, {target} serve macOS |
| Saved | Cloud overflow saved. |
| Save failed | Could not save. {reason} |
| Refused | AWS EC2 runners need a label while they are on. The label of {target} must be one label of up to 100 characters, without spaces, commas or quotes. Minutes of {target} must be from 0 to 1000000. Total minutes of {target} must be from 0 to 1000000. Budget of {target} must be from 0 to 1000000 dollars. Price per minute of {target} must be from 0 to 1000 dollars. |

## Cloud overflow page words (LOOK190, Q-S2)

The page is Setup, Shared services, Cloud overflow (`/setup/shared/cloud`); Settings, Cloud overflow goes there. The words of the targets stay as in Cloud overflow words.

| Where | Words |
|---|---|
| Page title | Cloud overflow |
| Back link | ← Back to Shared services |
| Lead | When a job waits very long, crsp can let someone else's runner take it. It costs money per minute; off keeps every job on your machines. A repository can set its own exception on its page. |
| Now line | Now: off, never. / Now: after {n} minutes of waiting. |
| Wait pane | Pane: When. Choice: Send a waiting job away. Help: A job that waits this long goes to the first target below. Off keeps every job on your machines. Choices: Off, never; After {n} minutes of waiting (5, 10, 30, 60, or the saved wait). |
| Bar | Nothing changed yet. / Unsaved change / Saving / Saved; Cancel, Save |

## Import agent installers words (CRSP347; operations R5.132, web-console R5.177)

The Import agent installers wizard (Settings, Updates) and its entry point. Built from the shared Wizard, FileListField (component 14c), Message, BulletList, Facts and Button parts.

| Word | Where and meaning |
|---|---|
| Import agent installers | Button on Settings, Updates, the breadcrumb, the page title and the wizard name. |
| This controller cannot reach the release? Carry the agent installers over by hand and import them here. | The line above the button on Settings, Updates. |
| Files, Review, Importing, Done | The steps. |
| Release files | The name of the file list field. Help: SHA256SUMS and the CrspAgent files of the release. The controller checks each file against SHA256SUMS. |
| Drop the files here, or | The empty drop zone of the file list field. |
| Choose files, Add more files | The button of the drop zone, empty and with files. |
| Remove {name} | Button of a row (the visible word is Remove). |
| Next | The primary of Files. Disabled with: Choose the release files first. |
| Reading SHA256SUMS. | The planning note while the page reads SHA256SUMS. |
| This controller read SHA256SUMS from the release itself. Import installers only if it cannot download them. | Note on Files when the controller has its own SHA256SUMS. |
| Send {n} files to the controller (version {version}). SHA256SUMS goes first. A file that does not match SHA256SUMS is refused and nothing of it is kept. | The Review text. |
| SHA256SUMS does not list {names}. The controller will refuse it or them. | Needs-you message on Review. |
| The controller has no SHA256SUMS yet. Add it, or every installer is refused. | Needs-you message on Review. |
| Import {n} files | The primary of Review (busy word: Importing). Disabled for a viewer with the admin reason. |
| Sending {n} of {N}: {name} | The live line of Importing. |
| Stored so far: {n}. | The text of Importing. |
| Paused. The page closed while the files were sent. The controller keeps the {n} it stored. Start again and choose the files that are left. | Paused after a reload. |
| Stopped. {n} of {N} files were stored; the rest were not sent. Nothing stored is removed. | Stopped. |
| {n} of {N} files were not stored. The files that matched are kept. Choose the refused files again. | Failed; each refused file is a line `{name}: {reason}`. |
| {n} files stored and checked against SHA256SUMS. | Done. |
| The agent installers are stored. | Done after reload. |
| Version, Installers stored | The facts of Done. |
| Open Updates | The action of Done. |

## Pool name words

The words of the first-run step that names the pool and of the wizard that renames it (web-console R5.178, runners R5.178 to R5.181, CRSP400). The pool name is the runner label every crsp runner carries.

| Word | Where and meaning |
|---|---|
| Name the pool | No longer a first-run step (LOOK465, D791, D812); the name of the wizard. Primary on Review: Name the pool. Busy word: Saving. |
| Rename the pool | The wizard name, the Setup, Summary button and the page title. Primary on Review: Rename the pool. Busy word: Renaming. |
| Name, Review, Saving, Renaming, Done | The steps of the two wizards (Saving for the first setup, Renaming for a rename). |
| Pool name | The text field and the Setup, Summary section title. Help: Small letters, digits and hyphens, starting with crsp-, like crsp-home. |
| The pool name is the runner label every crsp runner carries. crsp writes it into each repository's CRSP_RUNS_ON variables. | First line of the Name step. |
| Give the pool a name. | Mistake: the field is empty. |
| A pool name has at most 40 characters. | Mistake: the name is too long. |
| A pool name starts with crsp- and then small letters, digits and hyphens, like crsp-home. | Mistake: the name is not a label crsp can use. |
| The pool is called {name} already. | Mistake: the new name is the one in force. |
| The service sets the pool name with CRSP_POOL_NAME, which wins over this page. Remove that value from the service, then name the pool here. | Needs-you message when the environment value sets the name. Next is disabled and says: The service sets the name. |
| The pool will be called {name}. Nothing carries the label yet. | Review of the first setup. |
| Old name, New name, Runners, Repositories, Scale set | The facts of Review. The scale set line: started again under the new name. |
| A job queued with {old} still finds a runner until the last step takes that label off. Runners made for one job get the new label when they are made. | Note on Review of a rename. |
| Add the label {new} to runner {name} (it keeps {old} for now) | A technical step: the runner gets the new label first. |
| Store the new name {new}; new runners and the console use it from here | A technical step. |
| Write the CRSP_RUNS_ON variables of {repository} with {new} | A technical step for each repository that uses the pool. |
| Remove the label {old} from runner {name} | A technical step after the variables are written. |
| Start the scale set again under the name {new} | A technical step when scale-set demand is on. |
| Finish: a job queued with {old} no longer finds a runner | The last technical step. |
| Renaming {n} of {N}: {step} | The live line of the work step. Stop is offered. |
| Paused. The page closed while the rename ran. Run it again to go on where it ended. | Paused message. |
| Stopped. {n} steps were done and {m} are left. Jobs queued with {old} still find a runner. Run again goes on where it ended. | Stopped message (one step: step was, is). |
| {n} steps failed. {reason} {done} done, {left} left. Run again repeats the failed step and goes on. | Failed message (one step: step). |
| Run again | The primary of a stopped or failed rename. |
| The pool is called {name}. | Done and Done after reload. |
| Open Setup | The action of Done. |
| The pool was not named. {reason} Try again. | Failed before a rename was made. |
| Reading the pool name | The wait line while the wizard reads the controller. |
| Pool name, Rename | The facts of the Setup, Summary section. The value of Name is the pool name; Rename holds the button. |

## Layout words (LOOK84, built in CRSP470)

> **Proposal (LOOK84), owner decisions D148 to D162 applied (LOOK86).** The words of Settings, Look (UX-109) and of the parts proposed in components.md 94 to 105. Taken from the review app's words (`apps/console-concepts/src/data.ts:2646-2735`, `src/pages.ts:1800-1855` on `LOOK76-console-concepts`, head `0b81634b`; line numbers may have moved); Theme words above keep Graphs, Text size and Mode.

| Place | Word |
|---|---|
| Settings tab | Look (owner decision D152; it replaces the tab Themes) |
| Page title | Look |
| Page lead | The layout, the colours and the size of the text. Each choice is saved at once. |
| Layout label | Layout |
| Layout help | How the console is arranged. The choice is saved at once. |
| Current mark | Current |
| Busy while a layout loads | Loading the layout |
| Theme help | The colours of the console. The choice is saved at once. |
| A layout's own theme | {layout} (Default) |
| Swatch sides | Dark, Light |
| Passing message | Saving the layout. / Saving the theme. / Saving the graphs. / Saving the text size. / Saving the mode. |
| Done message (one status line after a change) | Saved the layout. / Saved the theme. / Saved the graphs. / Saved the text size. / Saved the mode. |
| Frames of the Look page | Layout, Theme, Graphs, Text size, Mode: one frame each, the help line inside it; no frame called Look and no Change it frame (CRSP658) |
| Now, on the Look page | The layout's name and the mode, as the list row says them: Gate Board, dark (CRSP658) |
| Fact name on a page that saves at once | When you choose (instead of After Save) |
| Failure | Could not save the layout. / Could not save the theme. / Could not save the graphs. / Could not save the text size. / Could not save the mode. |
| Needs-you count | Needs you {n} |
| Needs-you, nothing to do | Nothing needs you. |
| Live mark | live; paused · {n} held; as of {time} |
| Pause control | Pause, Resume |
| Command echo, copy done | Copied |
| Slot row | {used} of {total} busy; {n} not ready |
| Detail pane | Close |
| Text size choices (component 105) | 70%, 80%, 90%, 100%, 110%, 120%, 130% (built; replaces the drop-down of the Theme words) |
| Text size sample line | Sample: {machine} is running 8 jobs, 3 waiting. |
| Text size help | How big the text is, in percent of the standard size. The choice is saved at once. |
| A layout's own theme, Radar | Radar (Default) (D151) |

Layout names and their one line (the Layout picker):

| Layout | One line |
|---|---|
| Terminal | The console as it ships today. |
| Bulletin | A dial-up board: ANSI blocks, a numbered menu, big banner titles. |
| Mission Control | One status sentence, then a wall of telemetry in simple colours. |
| Phosphor | An old terminal: one glowing ink, a legend of function keys along the bottom. |
| Radar | The pool as a radar: machines on a ring, waiting jobs falling inward. |
| Neon | Deep purple-black with flat fills and a glow on live things only. |
| Gate Board | The seven gates as columns: each waiting job sits where it is stopped. |
| Pixel | 8-bit and playful: chunky pixels, game-like badges and bars. |
| Sheet | A keyboard-first spreadsheet: rows, cells, and a cursor. |
| Prompt | A shell session: the place is a prompt line, each section the output of a command. |

The layout's own theme takes the layout's name: "Neon (Default)", "Radar (Default)". The words a layout needs beyond these (Pixel's, Sheet's) are added here when that layout is built, never in the layout's code (UX-108).

## Step board, Pool tree and Live mark words (CRSP471)

The default words of the parts in components.md 97, 98, 99 and 104. A page may pass its own; the parts hold no other copy.

| Place | Word |
|---|---|
| Step board title | Steps |
| Step board view switch | View: Board, Tree, Table |
| The six steps | Queued, Finding, Room, Starting, Running, Finished |
| Step board lane with nothing | Nothing here |
| Step board crowded cell | +{n} |
| Step board table columns | Job, Step, Update |
| Pool tree title and sides | Work and pool; Work; Pool |
| Pool tree fold switch | Group by: System, Size, Repository |
| Pool tree group row | {n} machines |
| Pool tree branch twist | Open, Close |
| Pool tree route (phone) | Route; Select a row to see its route. |
| Live mark | live; paused · {n} held; as of {time} |
| Pause control | Pause, Resume |
| Detail pane | Close |
## Parts words (CRSP472)

The words of the parts built in components.md 2, 41, 100 and 102. A page may pass its own through `words`; these are the default.

| Place | Word |
|---|---|
| Needs-you list, title | Needs you |
| Needs-you strip, link to the whole list | Open all |
| Needs-you list, rows hidden by the limit | Show {n} more |
| Needs-you list, tone words | Problem, Needs you, Note |
| Command echo, press | Copy |
| Rail menu, key hint | 1-9 Go to an area |
| Rail menu, phone button | Menu: {area}; Close the menu |
| Status line, name of the landmark | Status |
| Key hints, name of the list | Keys |
## Command palette words (CRSP474)

The fixed words of the command palette (component 38). The name of the box and every result come in through props.

| Word | Where |
|---|---|
| command, node | The quiet word after a result: it says what the result is. |
| Nothing matches. Clear the search to see everything. | Said when nothing matches. |

## Machine remove and Add this PC words (CRSP496)

| Word | Where |
|---|---|
| Which machine | Add a machine, step 1, when the controller's own PC is not in the pool. |
| Add this PC | Add a machine: the first choice and the step-1 primary. |
| Adding this PC | Add a machine: busy word of Add this PC. |
| Another machine | Add a machine: the second choice; it keeps the system and join method. |
| This PC runs the controller. It joins the pool by itself: no join code, no command and no installer. | Add a machine, step 1 with Add this PC. |
| This PC joins the pool within a minute. Waiting for it. | Add a machine, Joining with Add this PC. |
| Waiting for this PC to join | Add a machine: progress line with Add this PC. |
| {name} is the PC the controller runs on. It stops taking jobs, waits for the running jobs, then its runners go. The controller keeps running with its database, GitHub App and this console. crsp is not uninstalled. Add this PC in Add a machine brings it back. | Machine page, Remove from the pool, the controller's own PC. |
| Take {name}, the controller's own PC, out of the pool? | Question card title, the controller's own PC. |
| stays: the controller keeps running, with its database, its GitHub App and this console | Question card item from the controller. |
| stays: crsp is not uninstalled and no data folder is deleted | Question card item from the controller. |
| A machine is taken out of the pool in Setup > Machines. crsp is never uninstalled from there. | Refusal of a remove that names a machine. |
| This PC joins the pool within a minute. No code or installer is needed. | CLI `crsp machine add-this-pc`. |
| This PC is already in the pool. | CLI `crsp machine add-this-pc`. |

## Connect GitHub reuse words (CRSP496)

The words of the Connect GitHub wizard for the App name check and for an App made earlier (github-integration R5.118). The refusals from the controller name what to change on the App's page at GitHub; the page shows them after the failed line.

| Word | Where |
|---|---|
| GitHub App names are unique across GitHub. crsp checks the name with GitHub before it sends you there. | Help under the App name field (replaces the old help). |
| Checking the name with GitHub | Wait line while the name is looked up. |
| An App named {name} already exists on GitHub. crsp will use {suggestion}. Change it if you like, or choose Use an App I already made. | Note in the Account step when the name is taken and a free name was found. |
| An App named {name} already exists on GitHub. Choose another name, or choose Use an App I already made. | Note in the Account step when no free name was found. |
| GitHub App; Make a new App; Use an App I already made | The choice in the Account step. |
| GitHub never shows an App's key or secrets again. Use the ones you kept, or make new ones on the App's page at GitHub. | Line above the fields of an App made earlier. |
| App ID; On the App's page at GitHub, under About. | Field and help. |
| Private key file; The .pem file from the App's page at GitHub, under Private keys. | File field and help. |
| Or paste the private key | Text box when no file is chosen. |
| Client secret; On the App's page at GitHub, under Client secrets. | Secret field and help. |
| Webhook secret; Leave it empty when the App has no webhook. | Secret field (optional) and help. |
| Write the App ID, a number. / Choose the private key file, or paste the key. / Write the client secret. / Choose the private key file from GitHub. | Field mistakes. |
| App ID, Private key (the file {name}, pasted), Webhook (on, off) | Review facts. |
| crsp checks the App with GitHub before it keeps anything. | Review line. |
| Checking the App | Third step name, and the busy words of the primary. |
| Check and use the App | Primary on Review. |
| Checking the App with GitHub. | Line of the work step. |
| crsp did not use the App. {why} | Failed message; {why} is the controller's answer. |
| The GitHub App is connected. | Done message for an App made earlier. |

## First-run recovery words (CRSP496)

On the controller's own PC, with no GitHub App and no owner, the setup page opens the first-run wizard without a setup link. When the controller has a good backup, the page offers to restore it first. Other computers still see the setup-link words of the first run.

| Where | Words |
|---|---|
| Restore section, title | Restore from a backup |
| Restore section, lead | This controller has a backup. Restore it to bring back the pool as it was, or connect GitHub below to start fresh. |
| Restore section, facts | Backup, Made |
| Restore section, button | Restore from a backup |
| Question card, title | Restore from this backup? |
| Question card, items | The database of this controller is replaced by {file}. The config file is replaced when the backup holds one. The current state is backed up first. The controller restarts. |
| Question card, action and busy | Restore; Restoring |
| Restore started | Restoring {file}. The controller restarts with the backup. Reload this page in a minute, then sign in. |
| API refusal, another computer | open the setup page through a setup link: choose Open in the tray menu of the controller's machine |
## Repository needs words (CRSP498)

The words of what a repository needs: the status of each repository in Pool setup and on its page, the pane *What this repository needs* and the result at Done of Turn on the pool. The server gives the problem sentence of a need; the page adds no other copy.

| Place | Word |
|---|---|
| Status of a repository's needs | ready; needs a runner; needs a fix; runs on GitHub only; not scanned |
| Fact on the repository page | Jobs can run |
| Pane title | What this repository needs |
| Scan line | Checked {time ago}.; Not checked yet. |
| Scan button, busy word | Scan again; Scanning |
| Scan failed | Could not scan. {why} |
| Scan error from the server | The last scan could not read the workflow files. {error} |
| Not scanned, empty state | This repository has not been scanned yet. Scan it to read its workflow files and see what its jobs need. |
| No need in the files | No job in the workflow files asks for a runner. |
| Table caption | What {repository} needs |
| Table columns | Needs, Jobs, Served by, Status, Why, Next step |
| Need, one line | {System}, {architecture}, {size}, container backend, labels {labels}; any runner (no system named); GitHub-hosted runner: {the line} (hosted labels); Could not tell: {expression} |
| Job, one line | {workflow}:{line} {job} |
| Served by, nobody | Nobody |
| Next step, add_runner | Add this runner |
| Next step, add_machine | Add a machine |
| Next step, fix_variables | Fix the labels and variables |
| Next step, fix_runner | Open Runners |
| Next step, change_workflow | Open Switch to crsp runners |
| Next step, hosted_fallback | Open Hosted fallback |
| Repair coming from the pane, Done button | Back to the repository |
| Health tile, repositories | {n} of {m}; can run jobs; {n} not ready; all well (only when every repository that uses the pool is ready) |
| Setup summary card | {n} of {m} repositories can run jobs. Open Pool setup to see what the others need. |
| Pool setup, why a repository is not ready (OPS99) | {repository}: {the server's problem sentence}; {n} more need waits too.; {n} more needs wait too.; Its jobs cannot start in the pool yet. (the server named no reason) |
| Pool setup, link of that note | Fix the labels and variables; Open Runners; Add this runner; Add a machine; Open Switch to crsp runners; Open Hosted fallback; Open what this repository needs (the needs pane, where the button that does it is) |
| Done of Turn on the pool, pane title | What the pool can run now |
| Done, every repository ready | This repository can run its jobs.; These repositories can run their jobs. |
| Done, some not ready | {n} of {m} cannot run all their jobs yet. Open one to see the next step. |
| Done, link | See what it needs |
| Done, needs not read | Could not read what one repository needs. Open it in Pool setup to scan again.; Could not read what {n} repositories need. Open it in Pool setup to scan again. |
## Repository check words (CRSP506)

The words of the Needs step of Turn on the pool (between Turning on and Done), of the one-press variable fix and of the way back from Add runners. The server gives the problem sentence of a need (*Why*); the page adds no other copy.

| Place | Word |
|---|---|
| Step name | Needs |
| Guide under the steps | What the jobs of each repository need, and whether your runners serve them. Fix what is not ready here. |
| Pane title | {repository} |
| Row status | Ready; Fixable; Missing a runner; Not served; Can't tell |
| Table columns | Needs, Jobs, Status, Why, Next step |
| Every need ready | Every job of this repository has a runner. |
| Not scanned yet | Can't tell yet: this repository has not been scanned. Open it in Pool setup and press Scan again. |
| Fix button, busy word | Set {variable}; Setting {variable} |
| Fix button disabled, reason | Another fix is running. |
| Fix done | {variable} is now {value}. (CRSP505: no run is started by the fix; see Run them again words) |
| Fix failed | Could not set the variable. {why} |
| Variables permission missing (Needs you) | crsp may not change this repository's variables. Give the GitHub App the Variables permission, Read and write, and accept it on the installation. Then press Set {variable} again. |
| Actions permission missing (Needs you) | moved to Run them again words (CRSP505) |
| Missing a runner, next step | Add this runner |
| Add runners opened from Needs, Done button | Back to Turn on the pool |
| Link to GitHub (Needs and What now?) | Open its Actions page on GitHub |
| Needs step of Change pool (CRSP512) | Steps: Review, Turning on or Repairing, Needs, Done; the guide and the rows as above |
| Not scanned yet, at a Needs step (CRSP512) | Can't tell yet: this repository has not been scanned. Press Scan again. |
| Read the needs again (CRSP512) | Scan again; busy word Scanning (the same words on the page and at a Needs step) |
| A row that waits, on every pane of the part (CRSP512) | The jobs of this repository wait for 1 fix. Its next step is in the row.; The jobs of this repository wait for {n} fixes. Each next step is in its row. |
| What is left before Done (Needs you, and the reason of the disabled Next) (CRSP512) | 1 fix is left: {next step} in {repository}.; {n} fixes are left. Next: {next step} in {repository}. Then: Done comes once the jobs can start. |
| Next disabled while the needs are read (CRSP512) | Reading what the jobs need. |
| Next step of a row whose action is none but which is not ready (CRSP512) | Scan again |
| What now?, a repository that waits for a fix (CRSP512) | {repository} waits for a fix before its jobs can start. A push now gives a run that never starts.; {repository} waits for {n} fixes before ... |
| State pane, a variable a need names (CRSP512) | {variable}: wrong; ok. Variables: wrong variable when one of them is wrong |
| Switch to crsp runners, when a need asks for it (Needs you) (CRSP512) | The workflows of this repository name runner labels in runs-on, so the pool cannot send their jobs to your runners. Switch to crsp runners to change those lines. |
| Switch to crsp runners, what the next pull request does (CRSP709) | The next pull request changes: {the server sentence of each need the pull request fixes} |
| Switch to crsp runners, what the user fixes in crsp (CRSP709) | The pull request does not fix these. You fix them in crsp, not in the repository: {need}: {next step} |
| Cost table link on a repository's page (CRSP512) | Open the cost table (it opens Size and backends) |
| Cost table on Size and backends, load failure noun (CRSP512) | the cost table |
| Repository insight panes without a service (CRSP512; no Try again) | CI checks are not collected by this controller yet.; Guardrails are not collected by this controller yet.; Job slot advice is not made by this controller yet. |
## Repository check words (CRSP638)

The Why sentences the needs match gives for a job that asks for a label no crsp runner has, and for a runner that is failed. The server gives the sentence; the page adds nothing (CORE-3, CORE-4, CORE-5, UX-6).

| Place | Word |
|---|---|
| Why, a label from a variable of an old pool | {variable} asks for {label}, a label no crsp runner has. Switch to crsp runners. |
| Why, a literal label no runner carries | {systems} runners exist, but none carries {label}, which these jobs ask for. Next step: Add this runner (the new runner gets the label). |
| {systems} | The systems of the runners that exist: Linux; Windows; Linux and Windows. Some when no runner names its system. |

## Turn on and Turn off words (CRSP514)

The words of the one Turn on wizard (also Repair) and the one Turn off wizard, both drawn by the shared wizard part and the shared Needs part (CORE-3, CORE-4, CORE-5, CORE-6, UX-30). `{repository}` is a full name, `{n}` a count; the noun follows the count. A plan is fresh for 10 minutes. Turn on also names its second step Review: Check, Check again and Checking are retired words (retired-words).

| Place | Word |
|---|---|
| Steps, Turn on and Repair | Pick, Review, Apply, Done |
| Steps, Turn off | Pick, Review, Apply, Done |
| Guide, Review (on and repair) | crsp reads the workflow files of each repository and says what the pool will do. Nothing is written yet. |
| Guide, Review (off) | Read what is removed and what stays, then say yes. Nothing is changed yet. |
| Guide, Apply (on) | crsp turns the pool on in each repository, one step at a time. Your code and workflows are not touched. |
| Guide, Apply (repair) | crsp saves the settings again in each repository, one step at a time. Your code and workflows are not touched. |
| Guide, Apply (off) | crsp turns the pool off in each repository, one step at a time. Jobs that run now finish first. |
| Guide, Done | What changed, and whether the jobs can run now. |
| Review (on), pane title | What the pool will do |
| Review (on), nothing to fix | Every job of {repository} has a runner. |
| Review (on), fixes left (Needs you) | 1 fix is left: {next step} in {repository}. Fix it here before you turn the pool on, or after: the jobs wait for it either way.; {n} fixes are left. Next: {next step} in {repository}. Fix them here ... |
| Review (on), reading | Reading the workflow files of {repository} |
| Review (on), a row of jobs on GitHub's own runners | These jobs name GitHub's own runners ({labels}), so they still run on GitHub. To run them on your pool, switch them to crsp runners: crsp opens one pull request that changes these runs-on lines. |
| Review (on), a row for a repository whose pool is off (Needs page) | Turn the pool on for this repository; then {runners} take these jobs. |
| Review (on), every job on GitHub's own runners | Every job of {repository} names GitHub's own runners, so turning the pool on changes nothing until the switch pull request is merged.; {n} repositories name only GitHub's own runners, so turning the pool on changes nothing there until the switch pull request is merged. |
| Details fold, one line per step | Turn the pool on; Turn the pool off; Save {variable}; Remove {variable}; Adjust the pool runners; Read the settings back; Add a runner; Stop the old service; Remove the old runner; Delete the old folder |
| Details fold, a step that needs a yes | {line} (needs your yes) |
| Apply, the step in hand | Turning the pool on for {repository}, about 1 s; Saving {variable} in {repository}, about 2 s; Removing {variable} from {repository}, about 2 s; Adjusting the pool runners for {repository}, about 25 s; Reading the settings of {repository} back, about 3 s |
| Apply, log button | Show the commands (closed at first) |
| Review (off), pane titles | What is removed; What stays; Where the jobs go |
| Review (off), removed | The pool switch of {repository}. Its pool runners are removed after the jobs that run now end.; The settings (repository variables) {variables} of {repository}: crsp wrote them to send the jobs to the pool. They are removed so no job asks for a runner that is gone. |
| Review (off), removed, a variable a workflow still reads | {variable}: read by {workflows}. Those workflows will not start until you change them. |
| Review (off), nothing to remove | No setting of {repository} is removed: crsp wrote none there. |
| Review (off), stays | Your code and workflows. Variables crsp did not write. The policy of each repository, used again if you turn the pool on later. |
| Review (off), where the jobs go | A job that asks for GitHub-hosted labels (ubuntu-latest, windows-latest) runs on GitHub. A job that reads a removed setting or names a pool label waits until a runner with its labels is set. |
| Done (on), every job can run (Done) | The jobs of {repository} run on the pool now.; The jobs of these {n} repositories run on the pool now. |
| Done (on), a fix is left (Needs you, never green) | The pool is on for {repository}, but its jobs cannot run yet. {what is left}; The pool is on for {n} repositories, but some jobs cannot run yet. {what is left} |
| Done (on), no job uses the pool (Needs you, never green) | The pool is on for {repository}, but 0 of {n} jobs use it: every job names GitHub's own runners. Switch them to crsp runners.; The pool is on for {n} repositories, but no job of {m} repositories uses it: they name only GitHub's own runners. Switch them to crsp runners. |
| Done (on), no job uses the pool, status | pool on, no job uses it |
| Done (on), no job uses the pool, Labels | no job asks for them |
| Done (on), needs not read | The pool is on for {repository}. Could not read what its jobs need: open it in Pool setup and scan again. |
| Done (off) | The pool is off for {repository}.; The pool is off for {n} repositories. |
| Done (off), where the jobs go | Jobs that ask for GitHub-hosted labels run on GitHub from now on. A job that asks for a pool label waits, queued, until a runner with that label is set. |
| Done (off), a running job | A job that runs now finishes on its pool runner; crsp stops nothing. The runner is removed after it. |
| Done (off), open pull requests | Open pull request checks that wait to start follow the same rule on their next run: re-run them on GitHub to send them to GitHub-hosted runners. |
| Stale plan, refreshed in place (Note) | The plan was over 10 minutes old, so crsp read the repositories again. Your choice stays. |
| Stale plan, refused (Needs you) | Nothing was changed. The plan is {n} minutes old and the repositories changed since it was made. Press Try again for a new plan; your choice stays. |
| Stale plan, button | Try again (the retired word Check again is not used) |
| Reading (busy) | Reading the repositories; Reading the workflow files of {repository} |
| Review, primary disabled | Reading the repositories.; Reading the workflow files of {repository}.; The plan is out of date. Press Try again.; Tick the repositories in Pool setup first. |
| Stale plan, busy | Reading the repositories again |
| Apply, paused (Note) | Paused: crsp lost touch with the controller while the plan ran. The plan goes on without this page. Press Continue to read it again. |
| Apply, paused, button | Continue |
| Apply, refused (Problem) | Nothing was changed. {why, as a sentence} |
| Done (on), what is left | 1 fix is left: press its button below.; {n} fixes are left: each has its button below. |
| Done (on), repository status while a fix is open | using the pool, jobs wait for a fix |
| Result, a repository that failed | failed, with the reason in muted text on the next line (the reason is never part of the status word, so a long name and a long reason wrap) |
| Done (repair), nothing to do | Nothing to repair: the variables are already right. |
| Pool list, action bar | Nothing selected; {n} selected |
| Pool list, primary disabled while only Using the pool rows are ticked | The ticked repositories use the pool already. Turn them off in Using the pool. |
| Repository page, breadcrumb | Setup > Repositories > {owner}/{name} (the frame's one trail) |
| Repository page, State, variables while a need waits | saved (the jobs still wait: see What this repository needs) |
| Rollout, first step | No trial (Jobs go where the repository sends them.) |

## Run them again words (CRSP505)

The words after a label fix at a Needs step (Turn on the pool, Change pool, the repository page): the runs of this repository that were waiting for the old labels, offered for one press. Nothing starts without the press. `{N}` is a count; the noun follows the count.

| Place | Word |
|---|---|
| Offer (Needs you), many runs | {N} runs were waiting for these labels. |
| Offer (Needs you), one run | 1 run was waiting for these labels. |
| Button, many; one | Run them again; Run it again |
| Button busy word; disabled reason | Starting the runs; The runs are starting. |
| Details control | Show the runs; Hide the runs |
| Details table columns | Repository, Workflow, Branch, Age |
| Details table caption | Runs that were waiting for these labels |
| Age limit line | Only runs from the last {H} hours are listed. |
| Result column | Result |
| Result of one run | Started; Could not be run again: {why} |
| Why, run no longer waits | It is no longer waiting for these labels. |
| Why, run did not stop in time | GitHub did not stop the run in time. |
| Why, GitHub refused | GitHub did not accept the re-run. |
| All started (Done) | All {N} runs started again.; 1 run started again. |
| Some did not start (Needs you) | {K} of {N} runs could not be run again. Run them on GitHub, or press Run them again to try once more. |
| Actions permission missing (Needs you) | crsp may not run workflows again. Give the GitHub App the Actions permission, Read and write, and accept it on the installation. Then press Run them again. |
| Looking for runs failed (problem) | Could not look for runs that were waiting. {why} |
| Run them again failed (problem) | Could not run them again. {why} |
| Fix done (Done) | {variable} is now {value}. |

## Pool setup row link words (LOOK113)

No new word: a repository row of Pool setup opens its repository page (the name is the link, stretched over the row; the check box still ticks). When a need is not met (needs a fix, needs a runner) the status word at the end of the row is its own link to the needs pane of that page.

## Layers from job needs words (CRSP522)

The words of a Needs row whose jobs need a pool layer the pool lacks (the browsers layer for Playwright first), of the same need on a waiting run, and of the setting Layers from job needs in Settings, Pool. The row uses the Needs part of CRSP512: status, Why, Next step. The server gives the layer title and what the scan found; the page adds no other copy.

| Place | Word |
|---|---|
| Needs column, a layer need | {layer title} layer |
| Why, the layer is off (route files) | {Layer} layer is off on this pool. Found: {what the scan found}. |
| Why, the jobs install the browsers themselves | The jobs download the browsers themselves, but the pool lacks the system libraries the browsers need to start. |
| Why, the layer needs an image rebuild (route image) | {Layer} layer is off on this pool, and it needs an image rebuild. |
| Next step, route files; busy word | Add {layer} layer; Adding {layer} layer |
| Next step, route image; busy word | Rebuild the image with {layer} layer; Starting the rebuild |
| {layer} in these words | The layer id the server sends, such as browsers (never the long title). The Needs column keeps the title: {layer title} layer. |
| Under the button, route files | No rebuild: crsp adds the files to the pool and restarts each runner after its job, one at a time. |
| Under the button, route image | crsp rebuilds the pool image. Runners switch to it when they are idle; no job is stopped. |
| The other choice beside the button | Add it now; Always add what jobs need |
| Progress, route files | Adding {layer} layer: {done} of {total} runners restarted. |
| Progress, the launch check | Checking that a browser starts. |
| Done, the row turns Ready | {Layer} layer is on and a browser started. |
| Rebuild started | The image rebuild started. The row turns Ready when the runners use the new image. |
| Check failed (Needs you) | {Layer} layer is in place, but the launch check failed: {why}. Press Try again, or rebuild the image from Setup, Size and backends. |
| Refused | Could not add {layer} layer. {why} |
| Automatic mode, the image builds (IMG8, CRSP629) | crsp is adding the {layer} layer; jobs that need it wait until it is ready. |
| Automatic mode, switching (IMG8) | Switching when idle: the pool moves to the new image when no job runs. |
| Automatic mode, the retry button after a failed check (IMG8) | Try again |
| Automatic mode set from the row | Layers from job needs is now Automatic. Change it in Settings, Pool. |
| A run that waits, wait reason (run page and the All list) | Waits for: {layer} layer |
| A run that waits, the line under it | A job of this run needs {layer} layer, which this pool lacks. |
| Needs row while crsp adds the layer (LOOK115, CRSP629), Status | Getting ready (neutral; the Needs banner "Needs you" is not shown: nothing waits for the user) |
| Needs row while crsp adds the layer, Why | crsp is adding the {layer} layer; jobs that need it wait until it is ready. |
| Header of the needs pane while a layer is added and no row needs the user | getting ready (never "needs a fix") |
| Image build of the layer, progress label | Building the image with {layer} layer: step {n} of {N} |
| Image build of the layer, usual time | Usually takes about {duration}. |
| Image build of the layer failed (Problem; Next step Try again) | The image build with {layer} layer failed: {why} |
| Needs row while crsp adds the layer, Next step, under the progress | No action needed: crsp is adding it. |
| Pool history line (Automatic) | Added {layer} layer for {repository}: its jobs need it. With several repositories: for {repository}, {repository}. |
| Audit line, the one-time move (IMG8) | Layers from job needs moved to Automatic once. Ask first is still a choice in Settings, Repositories. |
| Settings, Pool, section title above the field | Pool layers |
| Settings, Pool, field label | Layers from job needs |
| Settings, Pool, choices | Ask first (crsp shows what a repository's jobs need and you press to add it); Automatic (crsp adds what the jobs need itself, with no click. An image builds aside and the pool switches to it when it is idle. It never lowers a pinned Playwright version) |
| Settings, Pool, help | crsp reads the workflows of each repository to find the layers its jobs need. In Automatic crsp adds what they need itself; in Ask first you press to add it. |

## Setup guidance words (CRSP497)

The words that tell a person where they are in setup, what a step does and what changed. Plain words; a technical word comes with its one-line meaning the first time (settings = repository variables). `{n}` and `{N}` are counts; the noun follows the count (1 repository, 2 repositories).

| Place | Word |
|---|---|
| Connect GitHub, guide | Choose the GitHub account that will own the crsp App. Nothing is made yet.; Check the account, then go to GitHub.; GitHub makes the App and sends you back here. crsp keeps its key in this computer’s secret store. |
| Add a machine, guide | Choose the computer to add and how it joins. Nothing is installed yet.; Check the machine and how it joins, then go on.; crsp makes a one-time join code and waits for the machine to connect. The code works once and runs out. |
| Add runners, guide | Choose the machine, the system and how many runners. Nothing changes yet.; Check the runners that will be added, then say yes.; crsp starts the runners on the machine and registers them with GitHub. Your code and workflows are not touched. |
| Turn on the pool, guide | Choose the repositories whose jobs should run on your machines. Nothing changes yet.; Read what will change in each repository, then say yes.; crsp saves the settings in each repository on GitHub, one repository at a time. Your code and workflows are not touched.; Below: what changed, and how to see a job run on your pool. |
| Turn off the pool, guide (work) | crsp turns the pool off in each repository, one at a time. Jobs that run now finish first. |
| Review, plain summary (on) | crsp will turn the pool on for {n} repositories. In each repository it saves {k} settings (repository variables) that tell its jobs to run on your pool. It does not change your code or workflows. You can turn the pool off again from Pool setup. |
| Review, plain summary (on, no runner yet) | It saves no setting yet: a setting is saved once the pool has a runner for the system. |
| Review, plain summary (off) | crsp will turn the pool off for {n} repositories. Their runners are removed after the jobs that run now end. It removes the settings (repository variables) that sent their jobs to the pool. A workflow that still reads them will not start until you change it. It does not change your code or workflows. |
| Review, plain summary (repair) | crsp will repair {n} repositories. It saves {w} settings again and removes {d} settings (repository variables) that differ from what the pool needs. It does not change your code or workflows.; Nothing differs: the settings (repository variables) are already right. |
| Review and work, folds | Show the details; Show the steps |
| Work, counter | Turning on: {done} of {N} repositories done. Now: {repository} |
| Work, busy button | Turning on {N} repositories; Turning off {N} repositories; Repairing {N} repositories |
| Done, result | The pool is on for {n} repositories.; Stopped. {done} of {N} repositories done, {left} left.; {n} repositories failed. {reason} {done} done, {left} left. Try again to repeat what failed. |
| Done, What now? | What now?; Push a commit, or re-run a job, in a repository below. Its jobs that ask for the pool run on your machines. You can watch them in Pool, Queue.; Settings: saved / not saved yet; Runner: online / none online yet; Labels: match / no runner has them yet; Open {name} Actions on GitHub; Open the pool queue |
| Repository list, refresh | Checking GitHub for your repositories...; No new repository showed up in 5 minutes. If you added one on GitHub, press Try again.; Try again |
| Add a repository, before and after | GitHub opens in a new tab. Come back here when you are done: the list updates on its own.; GitHub is open in a new tab. Pick the account and the repositories there, then come back to this tab. The list updates on its own. |
| Mission Control status banner (CRSP509) | Problem; Needs you; Open; {machine} is offline since {date and time}. Open it to bring it back.; {repository} waits for a runner with the label {labels}. Open the repository to fix its runs-on variable. |
| Mission Control machine unit (CRSP509) | Machines; Load; Slots; busy; taking jobs; over its load budget; {used} of {total}. In the Machines list the state words start with a capital: Busy (the machine runs a job), Taking jobs, Not taking jobs, Offline. |
| Mission Control jobs state strip (CRSP509) | {n} jobs |

## Bulletin board words (CRSP511)

Shown only in the Bulletin layout; no other layout shows them.

| Where | Words |
|---|---|
| Header status box, data time | Data as of {date and time} |
| Command line under a title or a state tab, tooltip | The same in the crsp command line |
| Command lines (Pool, Jobs) | crsp job list; crsp job list --state queued; crsp job list --state running; crsp job list --result success; crsp job list --result failure; crsp job list --result cancelled; crsp history |
| Command lines (Machines, Setup) | crsp machine list; crsp runner list; crsp repo list |
| Overview, box titles | Needs you; Doctor; Where the jobs are; Best next change; Next to start; Routing labels; Machines; Jobs over time |
| Overview, board steps and switches | Queued; Finding a runner; Waiting for room; Starting; Running; Finished; Board; Tree; Table; Pause; live updates |
| Overview, tags | Problem; Note; No runner fits; over its load budget; not taking jobs; not known; Rates copied {date} |
| Overview, links and hints | See all {n} labels in Pool > Overview; Open in Pool > Machines; Open in Analytics > Suggestions; Show as table; States; now {time}; Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast. |
| Machines, list action | Change the pool size |
| Run (Pool > Jobs), the run's board | Run; Every job of one run, each in its step. Nothing to configure here.; Run {id} on {repository}: {n} of {total} jobs finished, {n} running, {n} waiting; Open; joined the queue; The run: facts, job graph, savings, timeline and jobs (the fold that holds the console's own run sections) |
| Pool > Machines > one machine (Runner body) | Health and job stats |
| Pool > Overview, the pool as a map | The pool as a map; Gates: jobs stopped at each; Demand tree: what asks for work; Gates: where a job waits; Supply tree: what you own; Details; slot {n}; free; offline; {n} machine / {n} machines; reserved; over memory; starting; running; reason not known yet |
| Pool > Overview, the seven gates | Labels: one runner carries every label of the job; Machine: the machine is online, taking jobs and of the job’s system; Room: the job fits the pool size, under the load budget; Reservation: no bigger job holds the room; Queue order: its turn by priority and fair share, under the parallel limit; Slot: a free slot of the job’s kind; Runner: the smallest runner that holds the job starts it |

## Webhook state words (CRSP513)

What the GitHub App pane and the GitHub App tile of Setup say about how jobs reach crsp. No green tick for a delivery that does not exist.

| Place | Word |
|---|---|
| GitHub App pane and tile, no webhook is set up | Jobs are found by checking GitHub every 15 seconds. No webhook is set up, and none is needed. |
| GitHub App pane and tile, a webhook exists, all deliveries work | delivering |
| GitHub App pane and tile, a webhook exists, a delivery was missed | {n} repositories missed a delivery |
## Browser start words

The words of the Doctor check `container.browsers` (runners R5.44).

| Where | Words |
|---|---|
| Title, fine | Browsers can start in {pool} |
| Title, no browser yet | No browser is in {pool} yet, so there is nothing to start |
| Title, failed | Browsers cannot start in {pool} |
| Detail, failed | A browser in the pool needs libraries the image does not have: {libraries}. Every browser test fails at launch until they are there. |
| Fix | Rebuild the pool image from the console (Machines, the pool, Rebuild image). |
## Run list words (CRSP521)

- Line under the Pool > Jobs title: `A run is one workflow on a commit. A job is one piece of it that a runner takes.`
- Result filter label `Result`, with the choices `All`, `Waiting`, `Running`, `Passed`, `Failed`, `Cancelled`. Table names: `All runs`, `Waiting runs`, `Running runs`, `Passed runs`, `Failed runs`, `Cancelled runs`.
- Columns: `Workflow`, `Repository`, `Branch`, `Trigger`, `Result`, `Started`, `Took`, `Jobs`, `Attempt`; row button `Details`.
- Jobs line: `{n} jobs: {k} passed, {k} failed, {k} cancelled, {k} skipped, {k} not finished` (only the counts above 0); `1 job` for one.
- Unknown: `jobs not known: crsp did not see them`; a job time GitHub did not give: `not known: GitHub gave no time`.
- Attempt: `attempt {n}`. Run page job table: columns `Result`, `Runner and machine`, `Waited`, `Ran`.
- Job result `skipped` (status kind off).

## Sign-in length words (CRSP449)

How long a console sign-in lasts (D163) and the sentence the sign-in page shows when it ended by time. `{n}` is a count; the noun follows it (1 hour, 12 hours). The section sits in Settings, Access, saved by the tab's one Save; Sign out everywhere is a normal button inside it.

| Place | Word |
|---|---|
| Section title | Sign-in |
| Section help | How long this browser stays signed in before crsp asks for your sign-in again. Clicks, typing and saving count as use; a page that only refreshes itself does not. |
| Field | One single choice, Stay signed in: 4 hours; 12 hours; 24 hours; 7 days (LOOK136, D200). A choice sets the time without use and the maximum age to the same length. |
| Choice shown but not pickable | Another length, {a} hours of no use, {b} hours at most (two values set apart before this change; one of the four replaces it) |
| Saved | Sign-in length saved. It applies to every sign-in from its next request. |
| Not owner | Only the owner can change this. |
| Button | Sign out everywhere; busy: Signing out |
| Button help | Ends every other sign-in of yours, on any browser or tray. This one stays. |
| Result | Signed out {n} other sessions.; No other session was signed in. |
| Sign-in page, ended by no use | You were signed out after {n} hours without use. |
| Sign-in page, ended by no use, under an hour | You were signed out after {n} minutes without use. |
| Sign-in page, maximum age | Your sign-in reached its maximum age. |
| Release note | Console sign-ins now end after 12 hours without use or 7 days after sign-in, whichever comes first; the owner can change both in Settings, Access, Sign-in. A sign-in made before this update counts its 7 days from when it was made (or from the update, if that is unknown), so it may end soon after the update. |

## Radar motion words (LOOK315, LOOK319)

The three switches in the Radar page's filter line, each a toggle button that is pressed while its motion is on: **Trails** (each job is a blip that moves inward from its repository to its place and leaves a fading track), **Progress rings** (a ring on each busy runner fills with the job's time against its usual length), **Sweep** (a turning line that lights each blip as it passes, the blip fading until it comes round again). All three start on. The words Jobs travel and Flow are retired.

## Radar progress words (LOOK320)

The Radar reads by distance from the centre: progress. Words the page adds (overviewWords.ts, console words.ts).

| Place | Word |
|---|---|
| Band names, along their band edges | Waiting {n}; Running {n}; Done {n} |
| Step ring words, along each ring | {number} {step name} {count}; on a phone {number} {count} (the name is in the step box) |
| Step 7 (no ring: its job waits at the outer lip of its runner wedge) | Starting; reason: a runner is starting for it |
| Stuck mark | stuck |
| DONE ring, list name | Done: {n} finished job / jobs, by the machine they ran on |
| DONE ring, one mark (name and tooltip) | {job} ({repository}): {result}, ended {just now / n min ago} on {machine} |
| Results | passed; failed; timed out; cancelled; skipped |
| Legend under the map | Done ring, round crsp: each finished job by the machine it ran on, for {n} min (failed {m} min). ■ passed ✕ failed □ cancelled or skipped |
| Motion switch | Pulse (a soft wave from the centre out that brightens each step ring that holds a job in turn; an empty ring keeps its time slot and stays muted) |
| Machine load bar, number (LOOK321) | {CPU / Mem} {n}%, with ▲ when over its limit; a dash when not reported. On a phone where it does not fit: C {n}% / M {n}% |
| Machine load bar, tooltip and accessible name (LOOK321) | CPU {n}% of a {limit}% limit for crsp; Memory {n}% of an {limit}% limit — over; CPU {n}%, no limit set; Load not reported |

## Radar overview words (CRSP508)

The words the Radar layout adds to the Overview (the pool as a map, its gates and "Where the jobs are"). The console's own words are used as they are: the one-line wait reasons (One-line row words), Queued, Running, Open, Close, Machines and the tile and panel words. A job with no known reason reads *Queued* and sits on gate 7.

| Place | Word |
|---|---|
| Workspace, name of the map | The pool as a map |
| View switch | View; Map; Tree; Table |
| Gates strip | Gates: where a job waits; Gate; none |
| Gate names | Labels; Machine; Room; Reservation; Queue order; Slot; Starting (was Runner, LOOK320) |
| Gate meaning (hover text) | one runner carries every label of the job; the machine is online, taking jobs and of the job’s system; the job fits the pool size, under the load budget; no bigger job holds the room; its turn by priority and fair share, under the parallel limit; a free slot of the job’s kind; the smallest runner that holds the job starts it |
| Tree and table | Supply tree: what you own; Demand tree: what asks for work; columns Kind, State, Why |
| Node kinds | System; Machine; Slot; Repository; Job |
| Machine states | Taking jobs; Busy; Not taking jobs; Offline; Paused |
| Job and slot states | waiting; running; free; held by {job} |
| Detail pane | Details; Pick a node; facts Load, Slots, Labels, Machine, Repository, Machines, Jobs, Waiting, Running |
| Detail pane, load | {load}% / {budget}% ▲ over budget |
| Where the jobs are | Where the jobs are; View: Board, Tree, Table; crsp: {n} running, {m} waiting, {k} finished; {n} job / {n} jobs; +{n}; Nothing here; ✓ {n} (finished in the last 24 hours) |
| Where the jobs are, steps | Queued; Finding a runner; Waiting for room; Starting; Running; Finished |
| Where the jobs are, hovers | The job has just arrived.; crsp looks for a runner with the labels, on a machine that takes jobs.; The job waits for room on the machine, for its turn and for a free slot.; The runner is coming up.; The job is running.; The job is over. |
| Where the jobs are, latest update | joined the queue; running {time} on {machine} |
| Machines (wave 3) | Machines; crsp machine list; CPU; Memory; {used} of {total}; {cpus} CPU / {gib} GiB; not known; offline; not taking jobs; Open in Pool > Machines |
| Jobs over time (wave 3) | Jobs over time; Each row is a slot of a machine. Scroll left for the past, right for the forecast.; Jobs of the pool; now {time}; slot {n}; waiting; Show as table |
| Jobs over time, States | States; running; waiting for a runner; waiting for room; reserved; forecast; no runner fits; timer ran out; done; failed |
| Jobs over time, keys and table | Left and Right arrows scroll. Home follows now (Auto). End goes to the end of the forecast.; columns Slot, Job, State, Start, End or forecast; about {from} to {to}; now; not known |
| Map control row (wave 4) | Pause; Resume; p (key); PAUSED · {n} events waiting; ▲ Minutes saved {n} |
| Header (wave 4, layouts that show it) | ◷ Needs you {n} (the findings the Doctor lists under Needs you: fail or warn) |

## Radar frame and route words (CRSP508)

The words the Radar layout adds to its frame and to the routes it arranges (D162, from the approved review prototype). The console's own words are used as they are.

| Place | Word |
|---|---|
| Frame, mark and prompt | ◎; crsp; Data as of {time} |
| Frame, command field | machine build-linux-01 (placeholder); Search areas, items and commands; Commands; Nothing matches. Clear the search to see every area. |
| Frame, sub-menu | {Area} sections |
| Pool sections, commands | crsp job list --state queued; crsp job list --state running |
| Run board | Run {n} on {repository}: {k} of {m} jobs finished, {r} running, {w} waiting; Run {n} on {repository}: no jobs |
| Machine pages | You are here; place {n} · waits for a slot; Sections |
| Pool setup | Repository → Label → Runner; {n} Runner / {n} Runners; none; no runner carries it; More settings (the fold under the action bar and the two panes) |
| Suggestions | The pool, with the repositories the suggestions act on |
| Run (wave 4) | The run: facts, job graph, savings, timeline and jobs (the fold under the board) |
| Runner board (wave 4) | Not on a runner yet (the last lane of a machine's board; a lane for each runner) |
| Runner board cards (CRSP542) | succeeded after {time}; cancelled after {time}; failed after {time} |

| Mission Control run board (CRSP546) | Run, line Every job of one run, each in its step. Nothing to configure here.; board title Where the jobs are; lanes Queued, Finding a runner, Waiting for room, Starting, Running, Finished; summary Run {id} on {repository}: {n} of {total} jobs finished, {n} running, {n} waiting; card lines waits for a slot on {machine}, starting on {machine}, running {time} on {machine}, {result} after {time} |

## Prompt overview words (LOOK101)

The Prompt layout draws the Overview as the approved review prototype does (D162): each block reads as the output of a command, with a dim command line above its title, an exit mark (✓ 0, or ✗ 1 when the block has a problem) and its count. The words of the blocks are the Bulletin board words (Needs you, Doctor, Machines, Next to start, Routing labels, Best next change, Jobs over time and their lines); the Prompt adds only these.

| Word | Where |
|---|---|
| The pool | Title of the block with the four count tiles (Running, Starting, Queued, No runner fits). |
| Saved so far today | Title of the block with the two saving tiles (Minutes saved today, Money saved today). |
| crsp doctor | The command line above Doctor. |
| ✓ 0 / ✗ 1 | The exit mark of a block; hidden from assistive technology, the count and the words carry the state. |

## Load deadline words (CRSP645)

| Word | Where |
|---|---|
| The controller did not answer in time. | Failed state of any list or page load that ran past 30 seconds; Try again loads it again. |
| Reading the list from GitHub. | Repositories list while the controller's first GitHub sync runs (stale, no reason); the list reads again until the rows are there (CRSP657). |
## Settings rows words (LOOK126, Part 4 port)

Every word of the Settings list and of each setting's own page, from the approved prototype (`settings6.tsx`, `store.ts`, pinned `d39fc0e8`) and the settings the prototype did not list. Built from the shared Pane, Row list (component 109), Breadcrumbs with Back (component 112), Fact grid, the field parts and the Action bar (UX-114, UX-112, CORE-1, CORE-3, CORE-5). There is no Update channel row: the channel is not a setting a person changes here.

### The list

| Where | Words |
|---|---|
| Page title | Settings |
| Lead | One list of values. Click one to change it on its own page. |
| Group titles, in this order | Pool, You, System, Advanced (each with its row count) |
| End word of a row that holds a value | Change |
| End word of a row that opens a page without one value (Audit log, Backups, Config export, Agent installers) | Open |
| Last line under the groups | Last change: {the newest sentence of a person, or "none yet"}. Open the audit log. |
| A group that cannot be shown | the group is not drawn (no empty box, UX-6) |

### The rows

Each row: the name (title), the value as the list shows it (the value form), why it matters (the lead of its page), and what changes after Save (the line after "After Save"). A value form uses the choice's own label, a number with its unit, or a short sentence.

| Group | Name | Value form (the list) | Why (lead of the page) | After Save |
|---|---|---|---|---|
| Pool | Memory jobs may use | {n}% of each machine | The share of each machine's memory that CI jobs may fill. At the limit, new jobs wait for a job to end. | New jobs start only while a machine is under this share. |
| Pool | CPU jobs may use | {n}% of each machine | The share of each machine's processor that CI jobs may use. At the limit, new jobs wait. | Takes effect for the next job that starts; jobs already running keep going. |
| Pool | Public repositories | On, or Off | Code from strangers can run on your machines in a public repository. The pool serves private repositories only unless you turn this on. | Public repositories may or may not send jobs to the pool. |
| You | Look | The layout and theme names of Layout words, for example Radar, dark | The colours of this console on this computer. | The console changes at once for you only. |
| You | Stay signed in | 4 hours, 12 hours, 24 hours or 7 days | How long this browser stays signed in before crsp asks for your sign-in again. | Applies from your next sign-in. |
| System | Update window | One single choice: Between set hours, {from} to {until} (crsp updates only inside these hours.), with the pickers From and Until under it, pre-filled 02:00 and 05:00, 24 hours, 30 minute steps, shown right under it only while it is chosen; Whenever the pool is idle; Only when I press Update. The picker labels are From and Until. The bar says Choose a From that differs from Until. while both times are the same (LOOK143, D200). | When crsp installs a new version. It waits for running jobs to end first. | The next version installs inside this window. |
| System | Notices | Tray icon; Tray icon and email; Nowhere (I look here) | Where a failed job or an offline machine is told to you. | Notices go to the place you pick. |
| System | Keep job history | {n} days, backup daily | How many days of finished jobs crsp keeps. Older jobs are removed; Analytics cannot reach back further. | Jobs older than this are removed in the next nightly clean-up. |
| System | Users | {n} admin(s): {logins} | Who may open this console. One person per line, a GitHub login each. | Only these people can sign in. |
| System | Sign-in address | The public https address, or "Not set" | The address people type to open this console from outside this network. | The sign-in link and the tray links use the new address. |
| System | Backups | The time of the last backup, or "No backup yet" | A copy of crsp's own data, kept so a machine can be rebuilt. Back up now makes one at once. | The next daily backup keeps this many copies. |
| System | Config export | "Export" | The pool's settings as one file, to keep or to set up another controller. It holds no secrets. | Nothing changes; the file is made when you press Export. |
| System | Agent installers | The versions held, for example "3 systems, v0.1.28" | The installers a new machine downloads from this controller. | New machines get the installers you chose. |
| System | Audit log | Who changed what, as sentences | What people changed, newest first. | (a page of its own, no Save) |
| Advanced | Job timeout | {n} minutes | A job that runs longer than this is stopped, so a stuck job cannot hold a slot for ever. | Applies to jobs that start after you save. |
| Advanced | Log retention | {n} days | How long the full log of a job is kept. The summary line stays as long as the job history. | Older logs are removed in the next clean-up. |
| Advanced | Queue order | Oldest first; Shortest first; Fair share | Which waiting job gets the next free slot when several wait. | Applies to the jobs that wait from now on. |
| Advanced | Cloud overflow | Off, never; After 10 minutes of waiting; After 30 minutes of waiting | When a job waits very long, crsp can let GitHub-hosted runners take it (this costs money per minute). Off keeps every job on your machines. | Jobs that wait longer than this go to GitHub-hosted runners. |
| Advanced | Network ports | Console {port}, agents 8444 | The port this console listens on. The machines connect to the agent port, 8444, set in the installer. | The console restarts on the new port; the address in your browser changes. |
| Advanced | Budgets | Job slots {n}, longest wait {m} min | The defaults a new machine starts with: how many jobs run at once and the longest a job waits for a slot. | Applies to machines added after you save; a machine keeps its own on its page. |
| Advanced | CLI tokens | {n} tokens | The tokens the crsp command line uses to sign in. Each has a name and an end date. | A new token is shown once; a revoked token stops working at once. |
| Advanced | Tray links | {n} trays linked | The trays that may open this console as a user. | An unlinked tray can no longer run actions. |
| Advanced | Webhooks | on, off or failing | How GitHub tells crsp about a job the moment it is queued. Without it crsp asks GitHub every 15 seconds. | The webhook is changed at GitHub and tested first. |
| Advanced | GitHub App key | Set, or "Not set" | The private key of the crsp GitHub App. Replace it when GitHub gave you a new one. | The old key stays in use until GitHub accepts the new one. |
| Advanced | Metrics | On or Off, and the address | Where Prometheus-style numbers of the pool can be read. | The address starts or stops answering. |

The words of the deeper rows (Webhooks, GitHub App key, Budgets, Tray links, Sign-in length, Import agent installers) stay in their own sections: Webhook settings words, GitHub App key words, Budget and slot words, Tray link words, Sign-in length words, Import agent installers words. This section gives only the row (name, value form, why, After Save); the page of the row uses those words as its fields.

### One setting's own page

| Where | Words |
|---|---|
| Trail | Settings › {name}, then · ← Back to Settings (component 112) |
| Title and lead | The name; the Why of the table |
| Facts | Now: {the value form}. After Save: {the After Save line} |
| Pane title | Change it |
| Number field help | From {min} to {max} {unit}. |
| Text field help | For example {example}. |
| Switch help | Takes effect when you press Save. |
| Number out of range | Use a value from {min} to {max} {unit}. |
| Not a valid text (the Users row) | Use GitHub logins separated by commas, for example luis-mc, sam-t. |
| Not a valid text (the Network ports row) | Use a number of 4 or 5 digits, for example 8443. |
| Any other invalid value | This value is not valid. |
| Action bar status | Nothing changed yet. (Save disabled, the reason is read out, not drawn), Unsaved change, Saving, Saved |
| Buttons | Cancel (becomes Back to Settings after Save), Save (busy word Saving) |
| After a save | Saved. The list now says: {the new value form}. |
| An unknown setting | This setting is not in the list. |
| Switch labels | Public repositories: On: public repositories may use the pool / Off: private repositories only |
| Choice labels | Radar, dark; Radar, light; Terminal green (Look, from Layout words); 4 hours, 12 hours, 24 hours, 7 days; Between set hours, {from} to {until} (help: crsp updates only inside these hours.); Whenever the pool is idle; Only when I press Update; Tray icon; Tray icon and email; Nowhere (I look here); Off, never; After 10 minutes of waiting; After 30 minutes of waiting |

### CLI tokens page words (LOOK130)

The page of the row CLI tokens (Advanced). Built from the shared Section, Table, Button, Empty and the question dialog (UX-8, UX-9). The token value is never shown here.

| Where | Words |
|---|---|
| Section title and hint | CLI tokens. The tokens the crsp command line uses to sign in. Each has a name and an end date. |
| Columns | Name, Console user, Ends, Actions |
| Row action | Revoke (busy word Revoking); a token already revoked says Revoked |
| Question | Revoke the token {name}? Line: The token {name} stops working at once. Buttons: Revoke, Cancel |
| Empty | No CLI token yet. |
| Failed to load | the shared words: Could not load the CLI tokens. |
| Agent installers page | Agent installers. The installers a new machine downloads from this controller. Button: Import agent installers |

## Queue order words (LOOK126, Part 4 port)

The setting Queue order under Advanced (UX-114). The word "Fair share" replaces the prototype's "Fair between repositories" (owner decision of 04 Dec 2026).

| Choice | Help under it | Meaning |
|---|---|---|
| Oldest first | The job that waited longest goes first. | The default. |
| Shortest first | Jobs that usually end fast go first. | New. By the job's median duration of the last runs; a job with no history counts as the median of its repository. |
| Fair share | Each repository gets a turn. | Repositories take turns; inside a repository, oldest first. |

Help says the real order (see Help, How crsp decides, Order): repository priority, then ready pull requests and the default branch, then fair share, then the longest wait; Shortest first is named only as the setting that changes it (CRSP625).

## Audit sentence words (LOOK126, Part 4 port)

The audit log page (UX-117) and the line "Last change" on Settings. A sentence says who did what to what, ends with a full stop and holds no ID; the event code, the actor and the event ID sit under Details.

| Where | Words |
|---|---|
| Trail | Settings › Audit log, then · ← Back to Settings |
| Title and lead | Audit log; What people changed, newest first. crsp's own actions (cleaning, updates, new runners) are machine reports, hidden until you ask. |
| Switch | Show machine reports (off at first) |
| Pane title | Changes (switch off); Changes and machine reports (switch on); each with its count |
| Each row | the time, then the sentence; a fold named Details holds the code and IDs, in code type |
| Time | Today 08:02:10; Yesterday 22:10 (UX-18) |
| Nothing yet | No changes yet. A change somebody makes in the console shows up here. |
| Kind | person: what a person did. machine: what an agent reported and what crsp did by itself (timers, job reconcile, the listener gate, other `system` actors), shown only with *Show machine reports* (D196). |
| Machine name | A sentence about one machine names it as it is called now, else by its last known name once removed, else by its id; old rows never hold a name (D197). |

Sentence templates, one per action (`{who}` is the login of the person, `crsp` for what crsp did by itself, or the machine's name for a machine report):

| Action | Sentence | Kind |
|---|---|---|
| A setting saved | {who} set {setting} from {old value form} to {new value form}. | person |
| Update installed | crsp installed v{version} in the update window. | machine (crsp's own work, D196) |
| Pool turned on for a repository | {who} turned the pool on for {repository}. | person |
| Pool turned on, crsp changes runs-on | {who} turned the pool on for {repository} and let crsp change runs-on with a pull request. | person |
| Pool turned on, by hand | {who} turned the pool on for {repository} and will change runs-on by hand. | person |
| How runs-on changes | {who} set how runs-on changes for {repository} to crsp, with a pull request. / to by hand. | person |
| App permission allowed | {who} allowed the crsp App to read Actions settings of {repository}. | person |
| Runners added | {who} added {n} runner(s) to {machine}. | person |
| Runner paused, resumed, drained or removed | {who} paused / resumed / drained / removed {runner} on {machine}. | person |
| Machine added | {machine} joined the pool with {n} runners. | machine |
| Leftovers removed | {who} removed {n} runner services and folders left by an older install. | person |
| A fix run in Doctor | The fix's own sentence (Doctor fix words): {who} started Docker on {machine}. / {who} cleaned old workspaces and unused images on {machine} (freed {n} GB). / {who} reconnected {machine}. / {who} stopped draining {machine}. / {who} re-ran {job} ({attempt}). | person |
| A suggestion applied | {who} applied: {suggestion text}. | person |
| A machine came back after steps by hand | {machine} came back and reported in. | machine |
| A machine report | {machine} reported {n} runners online. / {machine} reported its {image} is current. / {machine} reported a restart for {reason}. (saved only when a fact changed) | machine |
| Re-run or cancel of a run | {who} re-ran / cancelled {job} of {repository}. | person |

## Doctor words (LOOK126, Part 4 port)

The Doctor page of the prototype (`doctor6.tsx`), built from the shared Page header, Live line, Pane, Problem row (component 114), Folded checks (component 115), In-page confirmation (component 113) and Action bar (UX-116, UX-115, UX-13, CORE-5).

### Page and list

| Where | Words |
|---|---|
| Title | Doctor |
| Lead with problems | {n} thing(s) need(s) you. {passing} of {total} checks pass. |
| Lead with none | Nothing needs you. All {total} checks pass. |
| Live line | Live. Checks stream from the machines and update as they change ({time}). Last full check {time}. |
| Nothing to fix | Nothing to fix. Every machine is online and every check passes. |
| Pane | Needs you ({n}) |
| Leftovers gone | The {n} leftovers are removed. |
| Action bar | status: {n} problem(s) crsp can fix for you. Primary: Fix it (one) or Fix all {n} |
| Checks pane | Checks ({n}); Run checks again (busy word: Checking); fold: {n} checks pass |
| Status words | problem, ok, draining, offline, waits, flaky, left over |

### Fix labels and busy labels

Every fix has the button `Fix it` (UX-116). The label says what crsp will do, in the line `Fix it: crsp will {label in lower case}.`; the busy word is on the button while it works (UX-13).

| Problem | Label | Busy label |
|---|---|---|
| A machine that restarts or drains | Stop draining | Resuming |
| A machine that is offline and reachable | Reconnect it | Reconnecting |
| Docker is not running | Start Docker (the agent action Start engine) | Starting Docker |
| Containers cannot resolve names (Container DNS) | Fix container DNS (the agent action Fix container DNS) | Fixing |
| Runner services stuck in an old limit | Start runner services again (the agent action Restart runner services) | Starting |
| A disk that is nearly full | Clean up now (the agent action Clean disk) | Cleaning up |
| A flaky test | Re-run the failed job | Re-running |
| A machine crsp cannot reach | I did this, check again | Checking |
| Runner services left by an older install | Remove the leftovers (opens the confirmation) | Removing {n} of {total} |

### Problem sentences

| Problem | Title | Detail |
|---|---|---|
| Draining | {machine} is draining for a {reason} | It finishes its jobs and takes no new ones.{ n job(s) wait for it.} |
| Offline, reachable | {machine} is offline since {time} | {reason}. crsp can reconnect its agent.{ n job(s) wait for it.} |
| Offline, not reachable | {machine} is offline since {time} | {reason}. crsp cannot reach it, so it cannot restart the agent from here.{ n job(s) wait for it.} |
| Docker | Docker is not running on {machine} | Linux jobs for {machine} cannot start: its {n} runners are containers. Jobs wait for another machine until Docker runs. |
| Disk | {machine} disk is {n}% full | Only {n} GB are free on /var/lib/docker. Below 5 GB crsp stops taking new jobs there. |
| Mac queue | macOS jobs wait for the one {machine} | {n} macOS jobs are in line now. Only 2 Tart VMs run at a time (an Apple limit). The line clears by itself. crsp cannot add a Mac for you; to shorten it for good, add one. |
| Flaky | {repository} failed a time zone test | {file} fails only in UTC+13; it passed on the last 5 runs of main. Likely the test, not the runner. |
| Old limit | Runner services on {machine} are stuck in an old limit | {n} runner service(s) on {machine} stand in an old Windows limit: {services}. An update left these services inside a Windows job from before it. Jobs on them can run 20 to 100 times slower until they are started again. Restarting the computer also clears it. |
| Slow GitHub | GitHub is slow to reach from {machine} | The agent on {machine} took {n} s to look up and connect to GitHub. The lookup took {n} s and the secure connection {n} s. Runner services on this machine go through the same network, so jobs start late. (no button; a lookup or connect that fails says {machine} cannot reach GitHub from the agent) |
| Leftovers | {n} runner services left by an older install | They take no jobs; removing them frees their names and disk. |
| Link | Open {machine} (to the machine's page) |

### Fix it, as built (LOOK171)

The words the console draws that are not in the tables above (`apps/controller-console/src/screens/doctor`). The words of a button come from the action of the finding; the busy word is the shared button's.

| Where | Words |
|---|---|
| Nothing to fix (no problem) | Nothing to fix. Every check passes. (replaces the line above that names machines, which the doctor cannot check as a whole) |
| Checks pane, no problem | No check has a problem. |
| Checks pane, a problem line | the status word problem, then the title of the finding |
| Checks pane, fold per area | {area}: {n} pass; {area}: {n} pass, {m} with a problem above (areas are the server's: Machines, Backends, Runners, GitHub registration, Repository variables, Workflow labels, Controller) |
| Checks pane, fold, none pass | No check passes yet. |
| Checks pane button | Run checks (before the first run), Run checks again; busy word Checking; secondary, never the primary of the page |
| Busy words of Fix it | Resuming (Stop draining), Reconnecting (Reconnect it), Starting (Start Docker, Start runner services again), Fixing (Fix container DNS), Cleaning up (Clean up now), Restarting (Restart the agent), Sending (Send a test delivery) |
| What crsp will do | Fix it: crsp will let the machine take jobs again. / reconnect it through another machine. / start the container engine. / make the pool containers again with working DNS. / start crsp's runner services again, no other program. / remove unused images and the build cache, never volumes. / restart the agent. / ask GitHub for a test delivery. |
| Ask first (a fix that removes something) | pane title {button}?; lead crsp will {what it does}. This cannot be undone.; line Nothing is done until you say yes.; buttons {button} (danger) and Cancel; busy line {busy word}. This can take a minute. |
| Result of a fix | the message the fix returned, as a done or a problem message under the row |
| Details fold | Details; What crsp saw: {detail}; Target: {name}; Needs an administrator: yes, the person who signs in on that machine. / Needs an administrator: no, crsp does it with its own access.; the command to copy |
| Manual fold | I'll do it myself; the button inside it I did this, check again (busy word Checking) |
| Link of a row | Open {machine or runner} |
| Fix all, status | {n} problem(s) crsp can fix for you. / Fixing {i} of {n}. |
| Fix all, button | Fix it (one problem), Fix all {n}; busy word Fixing {i} of {n} |
| Fix all, disabled reason | Each fix left asks first. Press its own Fix it. |
| Fix all, done | Fixed {n} of {m}. |
| Fix all, stopped | Fix all stopped at {title}. {message of the fix} |

### I'll do it myself (folded, UX-116)

| Where | Words |
|---|---|
| Fold summary, a fixable problem | I'll do it myself: steps by system (Docker); I'll do it myself: free space by hand (disk); I'll do it myself: fix the test (flaky) |
| Fold summary, crsp cannot fix (open first) | crsp cannot reach {machine}, so it cannot fix this. Steps to bring it back |
| Fold summary, capacity | Add capacity: a second Mac |
| System switch | System of the machine: Windows, macOS, Linux |
| Docker, Windows | 1. Open Docker Desktop from the Start menu and wait for "Engine running" at its bottom left. 2. If it stays red, open PowerShell and run the line below, then open Docker Desktop again. 3. Check it worked with docker version in the same PowerShell. Code: wsl --shutdown |
| Docker, macOS | 1. Open Docker from Applications, or run the line below in Terminal. 2. Wait for the whale in the menu bar to stop moving. 3. Check it worked with docker version. Code: open -a Docker |
| Docker, Linux | 1. Start the service with the line below. 2. Check it runs with sudo systemctl status docker --no-pager. 3. If it fails, read the last lines with sudo journalctl -u docker -n 30. Code: sudo systemctl start docker |
| Steps title and code label | Start Docker by hand; Command to copy |
| Disk | Clean up removes all unused images and the build cache, never volumes. By hand, on the {machine}, run the two lines below: (code, label Free Docker space by hand) docker image prune -af; docker builder prune -af |
| Flaky | Reproduce it on your computer with the time zone that fails, then fix the date handling: (code, label Reproduce the flaky test) TZ=Pacific/Auckland pnpm vitest run src/import/dates.test.ts |
| Machine cannot be reached | 1. Check that the power supply and the network cable are plugged in; the lights on the board should blink. 2. From your computer, connect and restart the agent with the command below. 3. Wait up to 30 seconds. If it still shows offline, read the agent log with the second command. Code labels: Restart the agent; Read the agent log. Button: I did this, check again (busy: Checking) |
| Add a second Mac | 1. Open Setup > Add a machine and pick macOS. 2. Run the one install command it shows on the new Mac. 3. crsp makes its Tart runners; waiting jobs move over within a minute. Then: Add a machine (button) The trend of the wait is in Analytics. |
| Manual fallback, Windows Docker Desktop | When crsp cannot start the engine on Windows (Docker Desktop is not installed or is signed out) the problem says so and the fold opens first, with the Windows steps above. |

### Leftovers words (UX-115)

| Where | Words |
|---|---|
| Title | Remove {n} leftovers? (while it runs: Removing {n} leftovers) |
| Intro | These {n} items were made by an older install. No job uses them. Removing them frees their names and about 2.4 GB. |
| Group | {machine} (one list for each machine) |
| Item state words | service, folder (before it starts); queued, removing, removed (while it runs) |
| Progress | {done} of {n} removed. (the bar's text equivalent: {done} of {n} removed) |
| Note before | Services are stopped, then deleted; folders are deleted. The runners that work now are not touched. |
| Buttons | Remove {n} items (danger; busy word: Removing {done} of {n}); Cancel (disabled while it runs) |

### The checks

Names and facts, passing and failing:

| Check | Fact when it passes | Fact when it fails |
|---|---|---|
| Machines reachable | {n} of {n} | {n} of {total}; {machines} not |
| Docker running | on every machine that needs it | not on {machine} |
| Disk on every machine | at least 40 GB free | {machine} {n}% full |
| Capacity | no job waits for a slot | macOS jobs wait for a slot |
| Failures caused by the machine | none in the last hour | one flaky test, not the machine |
| Old runner services | none | {n} left over |
| Runners registered on GitHub | {n} of {n} | |
| GitHub App | installed, can read Actions | |
| Every runs-on line has a runner | yes | not while {machines} is/are offline |
| New jobs seen | within 1 s from the runners, 15 s from GitHub | |
| Caches | {n} GB of {m} GB | |
| Images | Linux and macOS images up to date | |
| Clocks in step | within 1 s | |
| crsp itself | v{version}, services running | |

## Runs-on mode words (LOOK126, Part 4 port)

Who changes the runs-on line of a repository: on Add a repository and on a repository's page (`setup6.tsx`; UX-4, UX-13, CORE-5). Any repository admin of a repository in this mode may change it.

| Where | Words |
|---|---|
| Choice, the field name | Who changes runs-on in its workflows (on a repository's page: Who changes runs-on in this repository) |
| Choice 1 | Change runs-on for me with a pull request. Help: crsp opens one pull request that changes the runs-on lines. You merge it. |
| Choice 2 | I'll change it myself. Help: crsp shows the exact line to copy and the line to change. |
| Pane on a repository's page | runs-on: who changes it. Fold: crsp changes it with a pull request / You change it yourself |
| Buttons | Save (disabled with Nothing changed yet., the reason is read out); Open the pull request now (primary, shown when the mode is pull request and none is open) |
| Pull request steps | Reading its workflow files; Creating the branch crsp/use-the-pool; Changing runs-on on line {n} of {file}; Opening the pull request. Each: done, now, next |
| Pull request open | Pull request #{n} "Run CI on the crsp pool" is open. Its change: runs-on: {old} becomes {new line}. |
| Pull request merged | Pull request #{n} is merged. {repository} now asks for the pool. |
| Buttons on the pull request | Merge it from here (busy word: Merging); Or review it on GitHub |
| By hand | In your workflow, change the job's runs-on to: (code, label The runs-on line). It is line {n} of {file}. Open that line on GitHub if you want to edit it there. crsp sees the change on the next push. |
| Add a repository: title, lead | Add a repository. Pick the repository, then choose who changes its runs-on line. crsp checks the rest for you. |
| Panes and status | 1. Repository; 2. runs-on; status: {repository}: crsp opens a pull request / you change the line; button Add repository; Cancel |
| After adding | {repository} is on the pool; You can change this later on the repository's page. Open {repository}. |
| Permission not given for the pull request | The pull request needs the crsp App's optional permission to write contents and pull requests. crsp asks for it the first time, with the button Allow crsp to open pull requests. Until then the mode "by hand" works. The words never call it missing (optional permissions never show as missing). |

## Actions settings words (LOOK126, Part 4 port)

The block Checked live by crsp on a repository's page. The App reads the Actions settings of a repository; if the permission is not given, crsp asks for it (UX-116 style: crsp does it, the manual steps are folded).

| Where | Words |
|---|---|
| Pane | Checked live by crsp ({n}) |
| Actions settings, ok | Actions settings: ok. Self-hosted runners are allowed; the crsp App can read them. |
| Actions settings, not readable | Actions settings: crsp cannot read them. The crsp App has no "Actions: read" permission on this repository, so crsp cannot see whether self-hosted runners are allowed. |
| Organization blocks crsp | Problem: {organization} does not let {repository} run jobs, so crsp cannot serve it. An organization owner can allow it in the organization's Actions settings. Action: Open the organization's Actions settings (opens GitHub). |
| Runner group not open | Problem: The runner group {group} of {organization} is not open to {repository}, so its jobs wait for a runner. Action: Repair the pool. |
| Personal account, or the organization's policy not readable | Nothing is said. |
| Button | Allow crsp to read Actions settings (busy word: Asking); while it asks the line says Actions settings: checking. |
| GitHub App | The crsp GitHub App is installed on this repository. |
| Workflows | Its workflows ask for labels the pool knows. |
| Fork pull requests | Fork pull requests do not run on the pool. |
| Footer | Last checked {time}; crsp checks again every 10 seconds. |
| Where its jobs go | Pane: Where its jobs go ({n}). Each line: served or no runner, the runs-on line in code, in {file} ({jobs}), then Runs on {machines}. / No online machine has these labels: bring one back or change the line. Empty: No job has asked for the pool yet. |
| Other panes | Its last jobs ({n}), fold: {n} jobs so far; the last is {job} / No job yet. Facts: Repository, Machines used (none yet) |

## Help words, Part 4 (LOOK126, Part 4 port)

The Help page in four tabs, each about one screen (`help6.tsx`; CORE-3, CORE-6). It teaches in plain words, gives the steps and values inline, and uses a link only as an extra.

| Where | Words |
|---|---|
| Title and lead | Help. What crsp is, how it decides where a job goes, and how to do the things you do. |
| Tabs (label: Help sections) | What crsp is; How crsp decides; How do I…; Words |

### What crsp is

| Where | Words |
|---|---|
| Pane | What crsp is: crsp turns your own computers into one shared pool of CI runners for all your repositories. A repository sends a job, the job waits in one line, and crsp gives it to a free machine that can run it. You do not tie a runner to a repository. |
| Picture, three boxes | Your repositories: send jobs when you push → The pool: one line, one set of rules → Your machines: run the jobs, one slot each |
| Live line | Right now: {n} of {total} machines online, {n} jobs running, {n} waiting. Every job costs $0 a minute because it runs on your hardware. |
| What you do | 1. Add a machine (Setup > Add a machine). 2. Add a repository and let crsp change its runs-on line. 3. Push. Watch the job on Now. |
| What crsp does | 1. Makes and registers the runners. 2. Picks the machine and keeps it under your CPU and memory limits. 3. Shows each step live, and says why a job waits. |

### How crsp decides

| Where | Words |
|---|---|
| Where a job goes (five boxes) | 1. The job asks: The labels in its runs-on line. 2. A machine has them? No: it waits, "no runner with labels". 3. A slot is free? No: it waits for a slot. 4. Under the limits? No: it waits for memory or CPU. 5. It runs: On a clean runner. Steps show live. |
| Live line | Right now {n} jobs wait: {n} for a slot, {n} for memory, {n} for a machine that restarts, {n} with no runner that has its labels. |
| Why a job waits | For a slot: every runner that fits is busy. The job first in the order below goes first. For memory or CPU: the machine is at your limit (Settings → Pool). It starts the job when another ends. For a machine: it restarts or is offline. Doctor shows it with its fix. For a label: no machine has all the labels. Fix the runs-on line or add a machine. |
| Limits | Memory jobs may use: {n}% of each machine. CPU: {n}%. Your own work keeps the rest. Slots: one job per slot. A Mac runs 2 VMs at a time (an Apple limit). Timers: the job timer is {n} minutes from its first step, the run timer {n} minutes from the first job's start. A job or run that passes its timer is stopped. (While timers only report: crsp only reports a timer that runs out; it does not stop the job.) Change them in Settings. |
| Images | One image per system: Linux (Docker), macOS (a Tart VM) and none for native Windows. crsp finds the tools your workflows install (Node, Go, Xcode) and builds them into the image, so jobs start warm. Every job starts clean: a new container or VM clone, or a wiped folder. |
| Order | A job goes first when its repository has the higher priority. Then ready pull requests and the default branch go before other pushes. Then the repository with the fewest jobs running. Then the job that waited longest. Settings → Advanced → Queue order → Shortest first puts jobs that usually end fast ahead of the longest wait. The first three steps stay. A newer push to the same branch cancels the older run, so it frees its place. |

### How do I…

Pane `How do I` with the count; each question is a fold, the first open; each has numbered steps, an optional code block and an optional line `Also: {link}`. The values (limits, ports, addresses) are the live ones of the pool, not the example values below. Where the pool has none yet, the code block is not drawn and the limit says its words without the number (LOOK132).

| Question | Steps | Code (label) | Also |
|---|---|---|---|
| Make a workflow run on the pool | 1. Open Repositories and press Switch to crsp runners. crsp opens a pull request that changes each runs-on line to read a repository variable, and you merge it. 2. crsp writes the variable CRSP_RUNS_ON_LINUX on the repository (and one for each job, CRSP_<JOB>) with the labels below. A job reads its own variable first, then this one, then a GitHub-hosted runner. 3. Push. The job shows on Now within a second. | ["self-hosted","linux","x64"] (Value of CRSP_RUNS_ON_LINUX); runs-on: ${{ fromJSON(vars.CRSP_RUNS_ON_LINUX \|\| '"ubuntu-latest"') }} (The runs-on line in the workflow) | Open Repositories |
| Add a machine | 1. Open Setup > Add a machine and pick its system. 2. Follow the steps it shows on that computer. 3. Wait about 5 seconds. crsp makes its runners and the machine shows as online. | | Open Add a machine |
| See why my job waits | 1. Open Now and find the job; its row says why in words. 2. A slot or memory wait ends by itself; the time shows next to it. 3. A label or machine wait needs you: Doctor lists it with the fix. | | Open Now (`/pool/now`) |
| See why my job failed | 1. Open the job on Now. 2. The failed step is marked and its last lines show. 3. The note says whether it was the code, a flaky test or the runner. | | Open Now (`/pool/now`) |
| Re-run a failed job | 1. Open the job. 2. Press Re-run this job. 3. If it passes, crsp marks the first failure as flaky. | | |
| Run macOS jobs | 1. Add a Mac in Setup (Apple silicon). 2. crsp makes its Tart VM runners. 3. Switch the repository to crsp runners; crsp writes CRSP_RUNS_ON_MACOS with these labels: | ["self-hosted","macos","arm64"] (Value of CRSP_RUNS_ON_MACOS) | |
| Give CI less of my PC | 1. Open Settings > Pool > CPU jobs may use. 2. Type a lower value, for example 40. 3. Press Save. Jobs over the limit wait. | 40 (Value to enter) | Open CPU jobs may use (`/settings/cpu`) |
| Fix a problem | 1. Open Doctor. 2. Each problem has its fix: a button that does it, or steps with the exact command. 3. The check turns green by itself when it is fixed. | | Open Doctor |

### Words

Pane `Words`: **Run**: one start of a workflow, for a push or a pull request. **Job**: one part of a run; it needs one runner. **Runner**: the program that takes one job at a time. **Machine**: a computer in the pool; it has slots. **Slot**: room for one job on a machine. **Label**: a word in runs-on; a job goes to a runner with all its labels. **Limit**: the share of memory and CPU jobs may use. **Drain**: let a runner finish its job, then stop it. Eight words, as in the prototype; Run elsewhere is not a word of this tab (owner decision D208), its hover tip links to the Words tab.

## Analytics words, Part 4 (LOOK126, Part 4 port)

The Analytics page and its sub-pages (`analytics6.tsx`; UX-113, UX-112, UX-118, CORE-3). One range for all of them (component 111).

### Range

| Where | Words |
|---|---|
| Control label | Range for all of Analytics |
| Choices (default 14 days) | 1 day, 7 days, 14 days, 30 days, 90 days (Q-A2: 1 day, not 24 h) |
| Range in words (used in sentences) | the last day; the last 7 days; the last 14 days; the last 30 days; the last 90 days |
| Help beside it | Every number and chart on Analytics and its pages follows this range. |
| Sub-page lead (frame) | From {range in words}. |
| Sub-page crumb | Analytics, then the page name (Suggestions, Insights, Savings, Compare, Charts, Run elsewhere, Run failures, Tests, Guardrails, Findings); Back link: ← Back to Analytics. |
| Live line | Today's numbers include every job up to {time}; they move as jobs finish. |

### The three questions

| Where | Words |
|---|---|
| Title | Analytics |
| Lead | {Range in words, first letter capital}. Slower? {repository} is {n}% slower/faster. Waiting why? {system} jobs wait longest. Runner or code? {n} of {total} failures were the runner. |
| Slower? | Pane Slower? ({n}). Row: the repository (link), a status {n}% slower / {n}% faster / same, then median {time}{, n flaky}, then the trend bars (component 110, label: {repository} run time over {range in words}). Footer: {n} more stayed within 5%. All repositories: Compare. |
| Waiting why? | Pane Waiting why? ({n}). Bars: {system} ({note}), text: slow end {time}, link name: Jobs for {system}. Bar list label: Slow end of the wait by system, {range in words}. Footer: {system}: {note}. {A second Mac would cut the wait most. / More slots would cut the wait.} (shown only while jobs wait, UX-118) |
| Runner or code? | Pane Runner or code? ({n}). Bar list label: Failed jobs by cause, {range in words}. Footer: {n} failures were the runner. Open Doctor. |
| Causes | The code (a test or build step failed); A flaky test (passed when re-run); The runner or machine, not the code; Cancelled by a newer push. Each: {n} jobs. Link names: Failed jobs caused by code; Flaky failures; Failures caused by the runner; Cancelled jobs |
| System notes | macOS arm64: one Mac mini, {n} slots; Windows x64: 2 machines, {n} slots; Linux x64: 2 machines, {n} slots; Linux arm64: one Raspberry Pi, {n} slots |
| Trend text equivalent | {label}: from {first} to {last} seconds |

### Tests and Guardrails panes (LOOK184, Q-A6)

Two folded panes under the three questions, and the same two panes opened on their own More rows (`/analytics/tests`, `/analytics/guardrails`). One list of report formats and one list of guardrail names.

| Where | Words |
|---|---|
| Tests, pane | Tests ({n}); fold line: {n} slowest, {n} flaky, {n} duplicated, {n} that check nothing. |
| Tests, folds | Slowest tests: {n}; Flaky tests: {n}; Duplicated tests: {n}; Tests that check nothing: {n} |
| Tests, columns | Test, File, Repository, then Median / Failures / Copies / Checks, then Seen |
| Tests, Seen | median over {n} runs; failed {f} of {n} runs, passed when re-run; same name and same checks in {n} files; runs, checks nothing |
| Tests, formats line | Formats we read: JUnit, Playwright, vitest, go test, nextest and TRX reports. A job that writes none of them is not counted here. Flaky ones also show on History. |
| Tests, empty | No test reports found. crsp reads JUnit, Playwright, vitest, go test, nextest and TRX reports your CI uploads. |
| Tests, empty fold | No test matches this view. |
| Guardrails, pane | Guardrails (7); fold line: {n} of 7 hold. {G1} has {n} breaks, ... |
| Guardrails, names | G1 Every test has a time limit; G2 Every CI job has a timeout; G3 No retries in CI; G4 No sleeps in tests; G5 At most 20 cases per test; G6 No slow property tests on pull requests; G7 Test times are reported |
| Guardrails, row | the name, a status word ({n} breaks, or holds), the trend bars (label: {id} breaks over 8 weeks, unit breaks) |
| Guardrails, empty | No project reports its guardrails yet. |

### More analytics (rows, component 109)

Pane `More analytics` with the count. End word: Open.

| Row | Value line |
|---|---|
| Suggestions | {n} changes would save about {n} minutes in {range in words} |
| Savings | ${amount} and {n} minutes against GitHub runners |
| Compare | One repository's jobs on crsp and on GitHub-hosted runners |
| Charts | CPU, memory, jobs and waits per day, busiest hours, forecast |
| Run elsewhere | {n} jobs ran on another runner instead of the pool |
| Insights | What changed in the pool this week, in a few sentences |
| Tests | Which tests fail most, which are flaky, which are slowest |
| Guardrails | The limits that held jobs back, and how often |
| Queue analysis | Why jobs waited, gate by gate, over {range in words} |

Insights, Tests, Guardrails, Finding pages and Queue analysis are the existing pages, moved here as rows (owner decision of 04 Dec 2026); they keep their own words (Analytics and reserved job words, Help guide words) and follow the range. "Finding pages" opens the page of one finding from a row of Slower?, Waiting why? or Runner or code?.

### Suggestions

| Where | Words |
|---|---|
| Trail, title, lead | Analytics › Suggestions · ← Back to Analytics; Suggestions; Changes that would save the most minutes, ranked, from {range in words}. {n} still open. |
| Pane | Ranked ({n}). Row: #{rank} or applied, the title, {why} Saves about {n} minutes in {range in words}. |
| Buttons | the row's own verb (Turn the cache on; Move lint to Linux; Raise it to 70%), busy word Applying; or a link button (Add a machine) |
| Fold | The exact change; code label Change for {title} |
| Examples | Add a second Mac (macOS jobs wait longest; one Mac mini runs 2 VMs at a time.); Cache node_modules for {repository} {job} (Every run installs the same packages: 2 min 40 s each time.); Run lint jobs on the Linux server, not the Windows build box (Lint needs no Windows; the build box has 3 slots and a queue.); Let jobs use 70% of the Raspberry Pi CPU, not 60% (Its jobs wait for CPU while it sits at 48%.); Make dates.test.ts time-zone safe (It fails only in UTC+13 and costs a re-run each time.) |

### Savings

| Where | Words |
|---|---|
| Title, lead | Savings; Against GitHub-hosted runners, {range in words}: ${amount} and {n} minutes of billed time. |
| Tiles | Saved (note: {range in words}); Minutes run on your machines (unit min); Jobs |
| Panes | By repository ({n}), table columns Repository, Minutes, Saved; By machine ({n}), columns Machine, Jobs, Minutes, Saved. Captions: Savings by repository; Savings by machine |
| Footer | Rates used: Linux $0.008, Windows $0.016, macOS $0.08 a minute. |

### Compare

| Where | Words |
|---|---|
| Title, lead | Compare; {repository}: {range in words}, its jobs on crsp and on GitHub-hosted runners. |
| Panes | Repository (field Repository); Run time; By job ({n}) |
| Run time | Median {time} on crsp; about {time} on GitHub-hosted. (trend bars, label {repository} run time). Waiting for a runner: crsp {time} at the slow end; GitHub-hosted {time}. crsp costs $0.00 a minute. |
| Table | Columns Job, On crsp, GitHub-hosted, Runs, Would cost. Caption: Jobs of {repository} on crsp and on GitHub-hosted runners |

### Charts

| Where | Words |
|---|---|
| Title, lead | Charts; Jobs, waits and load per {hour or day} over {range in words}, the busiest hours and what comes next. |
| Panes | Jobs per {hour or day}; Wait per {hour or day}, slow end; CPU and memory, pool average; Forecast: next {n} {hours or days}; Busiest hours (fold: Jobs by weekday and hour of the day) |
| Series and labels | Jobs; Slow end of the wait; CPU; Memory; Jobs, forecast; Jobs forecast with range; Jobs by weekday and hour; weekdays Mon to Sun |
| Empty | No jobs in this range.; No waits in this range.; No load data.; Not enough history. |

### Run elsewhere

| Where | Words |
|---|---|
| Title, lead | Run elsewhere; {n} jobs ran on another runner instead of the pool in {range in words}. That cost ${amount}. |
| Pane | Jobs that left the pool ({n}). Row: elsewhere, {job} of {repository}, Ran on {where}, ${cost}. {why}. |
| Why | Its runs-on has no crsp label, so GitHub gave the job to its own runner. / It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners. / The repository is not on the pool yet. |
| Fold | Move it to the pool (code label runs-on for {job}); Keep it on the pool (Turn Cloud overflow off, or add capacity. Change Cloud overflow.) |

## Setup page words, Part 4 (LOOK126, Part 4 port)

| Where | Words |
|---|---|
| Title, lead | Setup; {n} repositories use the pool, {n} need(s) you / all fine. {n} of {total} machines online, {n} runners. |
| Live line | Live. A repository's state changes here the moment its next job does ({time}). |
| Panes | Repositories ({n}); Machines ({n}); More setup ({n}) |
| Repository line | status, the repository (link), what is missing; footer {n} on the pool, then the names |
| Machine line | status, the machine (link), {system}, {n} runners. {n} of {n} slots busy. / Since {time}: {reason}. / Finishes its jobs, then stops. |
| A machine being added | joining, Making its runners. / online, 2 runners, 0 slots busy. |
| More setup rows | Runners ({n} on {n} machines: add, pause, drain or remove); Images and caches (Linux image, macOS VM image, 14 GB of caches); Size and backends (small to xl; Docker, Tart, host, native Windows) |
| Action bar | secondary Add a machine; primary Add a repository |
| Addresses (words in the trail) | Setup, Sizes, Add a repository, the repository's name |

## Shared page parts words (LOOK127)

The shared parts of the Part 4 pages take their words from the pages; the parts hold only the defaults below. Every other word of these parts (trail and Back link, range choice, Fix it, I'll do it myself, the bulk removal) is in the LOOK126 sections above, and a word is listed once.

| Word | Where |
|---|---|
| Open › | The quiet end of a row in a row list (component 109) when the row gives no word of its own; a setting gives `Change`. |
| seconds | The default unit a trend picture (component 110) reads out: `{label}: from {first} to {last} seconds`. |


## Add runners failure words (CRSP635, runners R5.199, R5.201)

| Where | Words |
|---|---|
| Add runners, a failed step of the storage for Linux runners (problem box and result row) | `crsp could not prepare its storage for Linux runners on {machine}.` |
| Add runners, the one button of that problem box | `Repair and try again`; busy: `Repairing` |
| Add runners, when the repair itself fails | `Could not repair. {reason}` |
| Add runners result, damaged files were set aside (note) | `Some files of runner {name} were damaged. crsp set them aside and started it clean.` |

## Registration lost words (CRSP639)

| Word | Where and meaning |
|---|---|
| deleting | The State word of a pool runner whose delete is under way (Runners). The reason says "removing its registrations, {n} of {m} left". The row goes when the last registration is gone. |
| removing its registrations, {n} of {m} left | The reason of a deleting pool runner. |
| The registration for {repository} failed: {reason} | The reason of a pool runner that has a failed registration (Runners table and runner page, the same words). {reason} is plain; the recovery prefix and the release tag stay in the audit log. |
| The registration for {repository} is gone from GitHub. Register again. | The reason of a pool runner whose registration GitHub does not list. |
| Delete failed, the runner stays: {reason} | The reason of a pool runner whose delete could not remove a registration. |
| Registering {runner} for {repository}, {n} of {m} | The detail line of the running Adjust the pool runners step. |

## Databases from job needs words (CRSP651)

The words of a Needs row whose jobs expect a database: the old pool's `db.env` file, or a `services:` block with a database image. The row uses the Needs part: status, Why, Next step. The server gives the Why; the page adds no other copy.

| Place | Word |
|---|---|
| Needs column, a database need | labels database |
| Why, jobs read db.env and the profile has no database | These jobs read the old pool's db.env file, and this repository's profile starts no database. The switch pull request moves them to `crsp services-env` and adds the postgres service to the profile. |
| Why, jobs have a services: block and the profile has no database | crsp pool runners do not run services: containers, so these jobs get no database from their services: block. Give the profile the postgres service and run `crsp services-env` in the job; the switch pull request adds the service. |
| Why, jobs have a services: block and the profile has the database | crsp pool runners do not run services: containers, so these jobs get no database from their services: block. The profile has the postgres service: add a step that runs `crsp services-env`. |
| Switch pull request, step name | Load the pool database settings |
| Switch pull request, text | These jobs read the database settings from the old pool's db.env file. They now run `crsp services-env` first, which writes the same variable names to the job, and the repository's profile gets the `postgres` service: {jobs}. |
| Switch pull request, jobs left | These jobs also use db.env in a way crsp did not rewrite; read the variables from the job environment instead: {jobs}. |
| Switch pull request, services: jobs | crsp pool runners do not run `services:` containers. These jobs keep their `services:` block, which only works on GitHub-hosted runners; the profile's `postgres` service gives a pool job a database, and `crsp services-env` loads its settings: {jobs}. |

## A database for each job words (CRSP652)

The rule on the repository page, in the Rules pane beside the choices for public forks and runner type. It uses the shared check row; the page adds no other copy.

| Place | Word |
|---|---|
| Check row, name | A database for each job |
| Check row, help | crsp starts a database for each job of this repository and writes the old pool's db.env. The database is removed when the job ends. |

## Freshness words (LOOK149)

| Word | Where and meaning |
|---|---|
| Live. Last change {time}, from the runner (GitHub confirms in a few seconds). | The Freshness line while the runner has told crsp and GitHub has not yet. |
| Live. Last change {time}, confirmed by GitHub. | The Freshness line once GitHub has confirmed. |

## History words (LOOK165)

| Word | Where and meaning |
|---|---|
| History | Title of Pool > History. |
| {n} finished jobs in the last {range} days, {k} failed. crsp keeps 90 days. | Lead of History; `job` for one. |
| Search jobs | Label of the search box of History. |
| Search, or repo: job: branch: machine: result: label: | Placeholder of that box. |
| Filters: {any result or the result}, {every repository or its name}, {every machine or its name}, {n} days | Summary of the folded filters of History. |
| Every repository, Every machine, How far back, Today, Last 7 days, Last 30 days, Last 90 days | Fields of the folded filters. |
| No grouping, Repository, Machine, Result, Day | Choices of Group by. |
| Finished jobs | Title and table name of the list. |
| Show more | Button under the list that reads the next 25 jobs; busy word `Loading more jobs`. |
| Today {time}, Yesterday {time}, {n} days ago {time} | The When cell. |
| No job matches. Clear the search or widen the filters to see them. | Note when the search and filters match nothing. |
| The file holds every job that matches the search and filters, {n} rows. | Line of the Export pane. |
| Export as CSV | Button of the Export pane. |
| No job matches, so there is nothing to export. | Reason of the disabled Export as CSV. |

## Port parts words (LOOK149)

The words the shared parts of the port write themselves; every other word of these parts comes from the page.

| Word | Where and meaning |
|---|---|
| waiting, running, passed, failed, skipped, cancelled, upcoming | The state word of a job or a run (component 119). |
| Needs you {n} | The count of the frame (component 120); opens Doctor. |
| {version} is ready, installs {when}. Updates | The update line when an update waits (component 120). |
| {version}, up to date. Updates | The update line when none waits. |
| The runner service did not start on {machine}. Its {n} runners take no jobs until it runs. | The service banner (component 120). Singular: `Its 1 runner takes no jobs`. |
| Start it, Starting | The banner's button and its busy word. |
| All {n} steps passed ({time}) | The fold of a job whose steps all passed (component 121). |
| {n} steps passed ({time}) | The fold of the steps before the open one. |
| {n} more steps after these. | The count of steps not shown. |
| Last lines of {step} | The label of the open step's lines. |
| Steps and log | The title of the log viewer (component 123). |
| Search all steps; error, timeout, a file name | The search label and its hint. |
| Mark matches, Only matching lines, What the search shows | The search mode choice. |
| {n} match(es) in {m} of {k} steps. No match in any step. {k} steps. The failed or running step is open. | The count line under the search. |
| Show download progress and runner notes ({n} lines); Wrap long lines | The two check rows. |
| {n} lines hidden: download progress and runner notes. Show all | The fold line of hidden lines and its button. |
| Link to line {n} of step {m} | The label of a line number. |
| Log of step {name}; Has not started.; Wrote nothing. | The log label and the two empty words. |
| Following the live log. Scroll up to stop it from moving. | The live step while it follows. |
| Paused while you read. {n} new lines wait.; Jump to the latest line | The live step after the person scrolls up. |
| Set up and clean-up ({n} steps, {time}) | The fold of quiet steps. |
| System of the machine; Windows, macOS, Linux; Command to copy | The choice and the code block of the manual steps (component 124). |
| Fix it: crsp will {action}. | The line under a problem that crsp can fix (component 114). |
| done, now, next | The progress words (component 127). |
| removed, added | The words a screen reader hears before the two lines of a code diff. |
| * Unknown on {system}: {system} does not report it to crsp. | The footnote of a fact grid (component 107). |
| Steps; Each machine’s slots, then every job by the step it is in. Open a job for its screen. | The name and lead of the plain visual page (Classic, Terminal, Ledger, Neon, Phosphor). |
| Pool map; Gates; Planters; Telemetry; Yard; Session; Pulses; Radar; Worksheet; Trees | The tab names of the visual pages of the layouts that have a picture of their own (their leads are the one-line sentences in `packages/ui/src/layouts/visuals.ts`). |
| Seeds; Plant; Slot; Job; State; Now | The pane and column words of the Planters visual. |
| Checks of {sha}; Every check of this commit, failed ones first; Needed to merge; What happened; Runs on; Name | The commit checks page: breadcrumb, table caption and column heads (LOOK166). |
| not ready to merge, ready to merge; {n} failed, {n} waiting, {n} skipped, {n} passed of {n} checks. | The result line under the commit title. |
| {check}: {note}. {n} checks were skipped because of it.; Open the failed step; Open the pull request; Back to Now | The problem message and the action bar of the commit checks page. |

## Run action words (LOOK169)

The Re-run and Stop dialogs of a run (prototype runs7). Both ask GitHub, so both say "GitHub" while busy.

| Word | Where and meaning |
|---|---|
| Re-run | Title of the re-run dialog. |
| Which jobs; Failed jobs ({n}); All jobs ({n}); One job; Job | The scope choice and the job drop-down. Failed jobs is off with the reason `No job failed`. |
| Re-run all {n} jobs; Re-run {n} failed job(s); Re-run this job | The primary button, by scope. Busy word `Asking GitHub`. |
| The jobs that need them run again after it. About {time} on the pool. | The line under the choice (all and failed jobs). |
| The jobs that need this one run again after it. | The same line for One job (Q-R4, kept as the prototype has it). |
| More options; Enable debug logging; Adds the runner's own lines to the log. Easier to read than to write; leave it off unless a job fails without a clear reason. | The fold and its check row. |
| Attempt {n} asked. GitHub queues {the failed jobs / all jobs / the job} within a second. A re-run costs $0 on the pool. | The done line; {n} is the attempt GitHub started. |
| Stop the run; Force stop the run | The titles of the stop dialog. |
| Stop the run, Stopping; Force stop, Forcing | The primary button and its busy word. |
| Jobs that stop | The label of the list of running jobs. |
| The jobs stop where they are. Finished jobs keep their results; the log up to now stays. | The stop line. |
| The jobs end at once and skip their clean-up steps. Use it only when Stop did not end the run. | The force stop line. |
| Stop asked. Jobs get 30 seconds to clean up. If the run is still going after that, Force stop appears here. | The done line of Stop. |
| Force stop asked. GitHub ends the run without waiting for the jobs to clean up. | The done line of Force stop. |
| Could not ask GitHub. {reason} | The error line of both dialogs. |
| crsp may not run workflows again. Give the GitHub App Actions at write, and accept it on the installation. | The grant message of Re-run (Q-R2), above the grant guide. |
| crsp may not stop workflows. Give the GitHub App Actions at write, and accept it on the installation. | The grant message of Stop. |
| Give crsp the permission first. | The reason the primary button is off while the grant is missing. |
| Close | The cancel button after the dialog is done. |
| Run failed, Run back to green | The two run notice types: the Event column of Notices and the event checks of a notification channel (LOOK170). |
| Steps; Each machine’s slots, then every job by the step it is in. Open a job for its screen. | The name and lead of the plain visual page (Terminal, Neon, Phosphor). |
| Pool map; Gates; Telemetry; Yard; Session; Radar; Worksheet | The tab names of the visual pages of the layouts that have a picture of their own (their leads are the one-line sentences in `packages/ui/src/layouts/visuals.ts`). |

| Pool > Machine page, head | Crumbs `Machines > {name}`. Lead: `{host}. Taking jobs.`, `{host}. Draining ({why}): finishes its {n} jobs, takes no new one.`, `{host}. Offline since {time}: {why}. No job starts here.` (adds `Expected back {time}.` only for a planned restart or update), `{host}. Stopped: takes no new job.`. Line `Machines: {name} · {name} (offline)`, the current one bold. |
| Pool > Machine page, Needs a look | Pane Needs a look {n}; none: `Nothing on {name} needs a look.`; rows (title, one sentence, link See it in Doctor): Offline, Draining, No report yet, Nothing heard lately, Restarted without being asked, Swap is filling, A drive is filling, Clock is off, A restart is pending, Cannot reach GitHub. |
| Pool > Machine page, meters and jobs | Meters `Memory {n}% of the {b}% budget`, `CPU {n}% of the {b}% budget` (`no data` when not measured), `Runners {n} of {m} busy`; panes Running here (`Nothing runs here now.`, `The machine is offline.`, `{n} idle runner(s).`) and Waiting for this machine. |
| Pool > Machine page, Runners | Pane Runners, folded: `{n} {backend} runners, all healthy` (or `offline`, `draining`, `{k} to look at`); lines `{n} runners {backend}, {kind}, {state}`; link Manage runners. |
| Pool > Machine page, Disks | Pane Disks {n}; columns Disk (`C:\ - system, crsp data, Docker`), Free (`{size} free ({pct})`), Size, Days until full, Docker in use. |
| Pool > Machine page, Jobs over time | Pane Jobs over time; buttons Show slots and Hide slots; text `Past to the left, forecast to the right. Slots busy at the same time are one strip; Show slots draws each slot that had or will have a job.`; strip bars `{n} busy`; lines `Running now: {job} (slot {n})` and `Next: {job}, about {time} (slot {n})` (`nothing`, `nothing planned`). |
| Pool > Machine page, Machine facts | Pane Machine facts, folded: `{n} facts: uptime {time}, connected, last heartbeat {time}`; a fact not reported is `*`; footnote `* Unknown on {system}: {system} does not report it to crsp.`; fact Uptime (7 days) `{pct}, history in Setup`; link `Manage {machine}`. |
## Run page words (LOOK178)

| Word | Where |
| --- | --- |
| Now; {repository} #{run id} | The crumb of the run page. |
| {repository} · {workflow file} · {branch} · {trigger} · started by {actor} · attempt {n} · commit {sha} | The lead under the run's title. |
| failed, running, waiting, passed, cancelled; for {time}; {start} to {end} | The state word and time of the result line. |
| {n} failed, {n} waiting, {n} running, {n} passed, {n} skipped, {n} cancelled, {n} not queued yet | The count of jobs by state in the result line. |
| Earlier attempts: attempt {n} | The line that links the other attempts of the run. |
| {job} failed at step {n}, {step}, after {time} ({n} jobs failed in all / the only failed job). | The problem message of a failed run. |
| Open the log at the error | Its button (the job page at the first error line). |
| What went wrong; Last {n} lines of the step; The step wrote no line marked as an error. | The pane with the error lines of the failed step. |
| {n} job waits, for {n} reason. / {n} jobs wait, for {n} different reasons. Each job below says why and what to do. | The needs-you message of a waiting run. |
| Jobs; The jobs that failed, wait or run, problems first; The other jobs of the run; {n} other jobs ({states}) | The jobs pane, its two tables and the fold. |
| State; Job; What happened; Runs on; Time | The column heads of the jobs tables. |
| Failed at step {n} of {m}, {step}, after {time}; Step {n} of {m}, {step}; Passed in {time}; Cancelled; Skipped; Skipped because a job it needs failed; Queues after {jobs} finish; Not queued yet | One sentence per job. |
| Needs approval from {people} for {environment}.; Needs a reviewer to approve it.; Waits for run #{id}, group {group}.; A person with write access has to approve this run from a fork. | The wait sentences of a job that needs a person or another run. |
| Annotations; None; {n} errors, {n} warnings, {n} notices in {n} files; line {n}: {message} | The annotations pane and its fold line. |
| Artifacts; None yet; {name} ({size}); Kept until {time}.; Expired.; Download; crsp passes the file on from GitHub; nothing is stored here. | The artifacts pane. |
| {things} are not available: GitHub has not let crsp read them.; {things} are not available right now.; Not available | The panes of annotations and artifacts when GitHub did not answer. |
| More about this run; Facts, timeline and forecast; {n} attempts, facts, timeline and forecast | The folded pane with the console's extras (Q-R6). |
| More facts of the run; Checks of this commit: all checks of {sha}; GitHub run id {id} | The fold with the link to the commit checks. |
| Open on GitHub; Stop the run; Force stop; Use it when Stop did not end the run.; Stop asked; Re-run {n} failed job(s); Re-run all jobs | The action bar. |
| The run is still going.; Stopping the run.; {n} of {m} jobs failed.; Every job passed.; The run was cancelled. | The state line of the action bar. |
## Job page words

| Words | Where |
|---|---|
| Now > Job {job id} | The frame's one breadcrumb of the job page. |
| Job in {repository} · {workflow} · {branch} · commit {sha} · attempt {n} | The lead under the job name. |
| Failed at step {n} of {total}, {step}, after {time} | The result line and the problem message of a failed job. |
| Show the error in the log | The button of that message: opens the failed step at its first error line. |
| Step {n} of {total}, {step}; Starting; Waiting to start; Skipped because a job it needs failed; Cancelled before it ended; All {n} steps passed | The result line of the other states. |
| Why it waits | The pane of a waiting job. |
| No runner fits; Machines busy; Waits for approval; Waits for a reviewer; Waits for another run; Image layer being built; Machine not taking jobs | The seven reasons, as the first line of the pane. |
| Next: {action}. | The last line of the pane. |
| Add the label to a machine; Wait for a slot; Approve on GitHub; Review on GitHub; Open the run it waits for; Wait for the layer; Resume the machine | The one next action of each reason, also the primary button. |
| Opened Setup, runners. Add the label to a machine and the job starts by itself. | The status line after the first action. |
| You will get a notice when it starts. Nothing else to do. | The status line after Wait for a slot or Wait for the layer. |
| GitHub opened. After you approve, this job queues within a second.; GitHub opened. After the review, this job queues within a second. | The status line after the two GitHub actions. |
| Opened the run it waits for.; Opened the machine. Press Resume there to take jobs again. | The status line after the other two. |
| Not queued yet. It queues when {jobs} finish. | The note of a job that waits for jobs it needs. |
| Job card | The pane of facts. |
| Runs on; Machine ready in; Waited in line; Ran; Start to end | Its facts. |
| Not started; Not queued; Not placed yet | What a fact says when the job has not got there. |
| Steps and log | The pane of the log viewer (component 123). |
| The log is ready when the job ends. | While the job runs (Q-X6). |
| GitHub gives out the log of a job only when it has ended. This page reads it as soon as it does. | The line under it. |
| GitHub no longer keeps the log of this job.; GitHub has no log for this job.; The log is not there. | The log is gone. |
| crsp needs the GitHub permission to read job logs. Give it once; the log shows right after. | The grant message above the grant guide. |
| The log is long: crsp shows the part GitHub sent. Open the job on GitHub for the rest. | A cut log. |
| Size of this job | The folded pane of CPU and memory over the run. |
| Peak CPU {n}%, memory {x} of {y} GB on {size}. Fits {other} better.; Peak CPU {n}%, memory {x} of {y} GB on {size}. The size fits. | Its summary line. |
| Measured while the job runs; Nothing was measured for this job. | Its empty states. |
| Steps on the chart: {steps}. | The line under the chart. |
| This job used at most {n}% of {cpus} CPUs and {x} of {y} GB. It is too big for its size. | The note when a smaller size fits. |
| This job reached {n}% of its {size} machine. It is too small and may slow down or run out of memory. | The note when a larger size fits. |
| Switch the label to crsp-{size} ({cpus} CPU, {gb} GB) in the workflow file: | The line before the code block. |
| Runner label to use | The label of that code block. |
| The size fits: peak CPU {n}%, memory {m}% of {y} GB. | The note when it fits. |
| Open on GitHub | The action bar's other button. |
| Steps and the log update as the runner reports them.; {job} {status}. | The action bar status line. |
| Stop the run; Back to the run; Re-run this job | The primary button by state. |
## Doctor words: Leftovers pane (LOOK180)

| Words | Where |
| --- | --- |
| Remove {n} leftovers? / Removing {n} leftovers / Leftovers: {k} of {n} removed | The pane title before, during and after the removal. |
| These {n} items were made by an older install and no runner of this pool owns them. Removing them frees about {size}. | The lead before the removal. |
| Services are stopped, then deleted; folders are deleted. The runners that work now are not touched. | The status line before the removal. |
| Remove {n} items; Removing {done} of {n} | The danger button and its busy word. |
| {done} of {n} removed. | The status line while it runs. |
| service, folder, account, download; queued; removed; already gone; kept; failed | The status word of one item. |
| Result: kept: {reason}. | The result of an item the agent did not remove. |
| {k} item was kept, see its line below. {k} could not be removed, see its line below. The runners that work were not touched. | The lead after the removal. |
| Each item below is removed from its machine. This cannot be undone. | The question card intro. |
| Could not remove the leftovers. {reason} | The error line. |
## Suggestions words (LOOK181)

| Word | Where |
| --- | --- |
| Suggestions; Changes that would save the most minutes, ranked. {n} still open. crsp changes nothing until you press Apply. | The title and lead of Analytics > Suggestions. |
| Ranked; Hidden for 7 days | The panes of the list; the second is a fold, one line of titles. |
| Saves about {n} min a week. Confidence: {sure, likely or a guess}. | The estimate line of a row and of the suggestion page; always the API's per-week figure, never scaled by the range (Q-A7). |
| Review before applying: {title} | The fold of a row whose fix crsp can make. |
| Review before applying | The pane of the suggestion page (needs tone). |
| What changes: {fix}; Who decides: you. crsp changes nothing until you press Apply. | The first and last lines of the review. |
| Apply, Applying | The primary button of the review and its busy word (Q-A8). |
| Ready to apply; Applying; Applied. crsp watches the next runs to check the saving.; The change failed.; The change was stopped. | The plan states, from the plan API (draft, running, done, failed, stopped). |
| This waits for running jobs to finish: | The note over the jobs a change waits for (UX-62). |
| applied | The status word of a row after Apply. |
| Details | The row's link to the suggestion page. |
| What was measured; Steps; Not now | The panes of the suggestion page. |
| Hide this suggestion for 7 days. It comes back if it still holds.; Hide for 7 days, Hiding | The Not now pane and its button. |
| Hidden until {time}. It comes back on its own.; Show it now, Showing; Show it again, Showing | The hidden note of the suggestion page and the row of the hidden fold (P9 unhide). |
| No such suggestion; It may have been applied or removed. | A suggestion that is not there. |
## Analytics: Charts and Run failures (LOOK183)

| Word | Where |
| --- | --- |
| Jobs, waits and load per day over {range in words}, the busiest hours and what comes next. | The lead of Charts. |
| Jobs per day; Wait per day, slow end; CPU and memory, pool average; Forecast: next 7 days; Forecast against what happened; CPU per machine, today; Run time per day; Export; Busiest hours | The pane titles of Charts, in this order. |
| Jobs by weekday and hour of the day | The fold summary of Busiest hours. |
| {n}% of the days were within 20% of the forecast. The aim is about 80%. | The sentence of Forecast against what happened. |
| No day of this range had a forecast yet. | The same sentence with no forecast. |
| No jobs in this range. No waits in this range. No load data. Not enough history. No runs in this range. | The empty text of each chart. |
| No machine yet, so there is no CPU to draw. No load measured today. | The empty lines of CPU per machine, today. |
| Export as CSV | The export button (the daily summaries of the range). |
| Which repositories and workflows fail most, and how many of those failures pass on a second try. | The lead of Run failures. |
| Failure rate by workflow; Flake rate | The pane titles of Run failures. |
| {repo} {workflow} fails most often: {n}% of its runs. | The note above the panes. |
| Open the latest failed run | The note's button. |
| {n}% failed ({f} of {r} runs, {k} flaky) | The text of a bar. |
| A flaky failure passes on a re-run with no change. {k} of {f} failures were flaky. | The sentence under Flake rate. |
| No workflow failed in this range. No failures in this range. | The empty lines of the two panes. |
| History reaches back {have} of {want} days. | The note when the history is shorter than the range. |
## Machine page words (LOOK185)

| Word | Where |
|---|---|
| Runners; Add runners; Room for {n} more on {machine}. | The two panes of the runners of one machine. |
| Pause; Resume; Drain; Remove; Remove {runner}?; Removing | The buttons and the inline question of a runner row. |
| Pause stops new jobs and keeps the runner. Drain lets its job finish, then stops. Remove deletes it from the machine and GitHub; crsp can make it again. | The foot line of the Runners pane. |
| See this machine's runners | The link under the Runners pane. |
| How many runners; {n} runner, {n} runners; Review {n} runner(s); Create {n} runner(s); Back; Add more | The Add runners form and its Review. |
| Review: these steps run on {machine}. Your code and workflows are not touched. | The line over the steps of the Review. |
| The runners are added and registered with GitHub. | The done line of Add runners. |
| Only {n} more fit on this machine.; Pick at least one label. | The reasons Review is off. |
| Machine actions; Pause or resume, restart the service, remove from the pool; Restart the service | The title and fold line of the actions pane. The second fold line is for the controller machine. |
| Pause; Resume; Pause {machine}?; Pausing; Resuming | The first row and its inline question (CRSP712; it was Stop new jobs). |
| {machine} is the PC the controller runs on. It stays in the pool: it is not paused or removed from here. | The line that stands for the Pause and Remove rows on the controller machine's page (CRSP712). |
| Running jobs finish; no new job starts here until you resume. No new job starts here. Resume lets the next waiting job in. | The two lines of the first row. |
| Restart the crsp service; Restart; Restarts the agent on {machine}; no running job is stopped. | The second row; Restart opens the restart wizard (Q-M7). |
| Remove from the pool; Remove from pool; Remove {machine}?; Reading what goes | The third row and its inline question. |
| Limits; Memory {m}%, CPU {c}%, {n} slots; pauses on battery | The pane and its fold line. |
| Wait for the job-started hook; Save hook wait; CPU cap while someone uses the computer; Save CPU cap; Nothing changed yet. | One limit and its own Save. |
| Paused until; Not paused; Until you resume; Pause for an hour; End the pause; Runner limit; {n} runners at most; Not reported | The pause and runner limit rows of the Limits pane. |
| By machine; Manage runners; {n} runners on {m} machines. crsp creates them when you add a machine or press Add runners, keeps them registered, and removes them when you ask. | The Runners page lead and its by-machine pane. |
## Images and caches words (LOOK187)

| Words | Where |
| --- | --- |
| Images and caches; Each machine keeps an image, built and kept up to date by crsp. Caches make jobs start warm. Nothing here needs a click to work; the buttons are for when you want it now. | Title and lead of the page. |
| Needs you | The problem pane at the top; one row for each failed build. |
| build failed, up to date, needs a rebuild, rebuilding, not built yet | The state words of an image. |
| Build again, Building | The button of a failed build and its busy word. |
| Rebuild now, Rebuilding | The button of an image row and its busy word. |
| Clear, Clearing, kept, clearing, not cleared | The button of a cache row, its busy word and its state words. |
| {used} of {budget}. crsp clears the oldest entries by itself when a machine runs low on disk. | The line under the Caches pane. |
| crsp found these layers in your workflows: {layers}. crsp rebuilds when one changes. | The line under the Images pane. |
| Image for each repository; Detected from the workflows; add packages here; Save packages; Nothing changed yet. | The first fold. |
| Cache use; Registry; Downloads; The mirror of the images jobs pull; Files for a machine without internet | The other folds and their summaries. |
| Image registry; The pool keeps a mirror of the images jobs pull, so a pull comes from your own network first. | Title and lead of the registry page. |

## Add a repository words (LOOK189)

| Words | Where |
|---|---|
| Add a repository; Pick the repository, then choose who changes its runs-on line. crsp checks the rest for you. | The title and lead of the Add a repository page. |
| 1. Repository; 2. runs-on | The two pane titles. |
| Already on the pool.; Archived on GitHub: it cannot run jobs. | The reason a repository cannot be picked. |
| The crsp App sees {n} repositories. Missing one? | The line above the install button. |
| Install the App on more | The install button (one short line: a label is whole, UX-72). |
| Who changes runs-on in its workflows | The label of the choice. |
| Change runs-on for me with a pull request; crsp opens one pull request that changes the runs-on lines. You review and merge it on GitHub. | The first way. |
| I'll change it myself; crsp shows the exact line to copy and the line to change. | The second way. |
| {repo}: crsp opens a pull request; {repo}: you change the line | The status of the bar. |
| Add repository | The primary button and the name of the bar. |
| {repo} is on the pool | The pane after the wizard is done. |
| Reading its workflow files; Creating the branch crsp/use-the-pool; Changing the runs-on lines; Opening the pull request | The steps of the pull request progress list. |
| Open the pull request | The button that opens it; busy word Opening. |
| Pull request #{n} is open on {repo}. Review it on GitHub; crsp never merges it. | The line after it opens; its button reads Review it on GitHub. |
| In your workflow, change the job's runs-on to the pool's label:; crsp sees the change on the next push. | The self choice. |
| You can change this later on the repository's page. Open {repo}. | The foot line. |

## Analytics landing words (LOOK191, Q-A1, Q-A13)

| Words | Where |
| --- | --- |
| Slower?; Waiting why?; Runner or code?; More analytics | The pane titles. |
| {n}% slower; {n}% faster; same; median {time}, {n} flaky | A repository row of Slower?. |
| {n} more stayed within 5%. All repositories: Compare. | The foot of Slower?. |
| Slow end of the wait by system, {range}; slow end {time}; {system}: {n} machines, {m} slots. More slots would cut the wait. | Waiting why?. |
| Waits by runner label: {n} sets; Labels asked for; Jobs; Median wait; Slow end | The fold under Waiting why?. |
| Failed jobs by cause, {range}; The code (a test or build step failed); A flaky test (passed when re-run); The runner or machine, not the code; Cancelled by a newer push; {n} failures were the runner. Open Doctor. | Runner or code?. |
| Pass rate; Pool busy; See the failed jobs; Open Now; {n} of {m} jobs failed in {range}; {n} of {m} slots busy now on {k} machines | The two tiles. |
| Today's numbers include every job up to {time}; they move as jobs finish. | The live line. |
| {n} changes would save about {m} minutes a week, {range} measured | The Suggestions row of More analytics. |
| {n} jobs ran on another runner instead of the pool | The Run elsewhere row. |
| Insights; Queue analysis; Where the time goes, the waits by label and the runner timeline; What waits, why it waits and where running jobs are going | The Insights and Queue analysis rows. |
| History reaches back {n} of {m} days. | A pane when the history is shorter than the range. |

## Setup tabs and Shared services words (LOOK192)

| Words | Where |
| --- | --- |
| Setup; Repositories, Pool, Shared services | The title of Setup and the three tabs of its tab row (Setup sections). |
| Repositories, the pool and the services every machine shares. Change things here. | The lead under the title. |
| More about the pool | The pane on Pool with two rows. |
| Runners; Every runner of the pool, with its state, and how to delete or replace one | The row that opens the runner list. |
| Sizes and backends; The job sizes, what each machine allows and what the pool is asked for | The row that opens the sizes page. |
| Shared services | The pane on the Shared services tab; also the place line of each page under it. |
| Cloud overflow; Where a job goes when it waits too long for your machines | The row to the cloud page. |
| Image registry; The mirror of upstream images, its budgets and the image of each machine | The row to the registry page. |
| Images and caches; Base images, cached layers and how much room they take | The row to the images page. |
| GitHub App; The App, its webhooks and the name of the pool | The row to the GitHub App page; also the title of that page. |
| The crsp App, whether its webhooks deliver, and the name of the pool. | The lead of the GitHub App page. |
| Back to Shared services | The way back on each page under Shared services. |
| Back to Pool; Sizes and backends | The way back and the title of the sizes page under Pool. |

## Pause and remove words (CRSP712)

The words of pausing and removing a machine or a runner from the lists. A word of the Row action words is not repeated here.

| Word | Where and meaning |
|---|---|
| Pause {n} runners, Pause {n} machines; Resume {n} runners, Resume {n} machines; Remove {n} runners, Remove {n} machines | The buttons of the action bar of Runners and Machines. They are in the bar before any row is ticked, disabled, with the bar's own line. {n} counts only the ticked rows the action can act on; with none the word is bare (Pause, Resume, Remove). One: "1 runner", "1 machine". |
| Tick runners to pause, resume or remove them. Tick machines to pause, resume or remove them. | The line of the action bar while nothing is ticked. With rows ticked it says "{n} selected". |
| Only an admin can do this. None of the ticked runners can be paused. Only a managed persistent runner can. None of the ticked runners is paused. The ticked runners are already going. None of the ticked machines can be paused. None of the ticked machines is paused. The ticked machines are already going. The controller machine is not paused or removed from here. | Why a bar button is off (read out, not drawn). |
| {machine} is the controller machine. It is not paused or removed from here. {machines} are the controller machine. It is not paused or removed from here. | The note over the Machines list when the controller machine's row is ticked. The controller machine is never paused or removed. |
| Remove these runners? | Title of the question card of the runner Remove. Primary: Remove (busy word Removing). |
| A runner with a job running finishes the job first. Its row says finishing jobs, then removing, until it is gone. A runner that is not working goes at once. | The line of the runner Remove question. |
| Remove these machines from the pool? | Title of the question card of the machine Remove. Primary: Remove (busy word Removing). |
| A machine with a job running waits for it: the job is never cut. Its row says finishing jobs, then removing, until it is gone. Then its runners, images, caches, settings and key go. | The line of the machine Remove question. |
| Machine {name}; Runner {name} | The lines of the Remove questions. The jobs that run are listed under them. |
| paused | State word of a runner that keeps its registration and takes no new job (Runners, Runners on a machine). Not the same as stopped, which is a stopped service. |
| finishing jobs, removing | State words of a runner that was removed while it works (finishing jobs) and then while it goes (removing). They were both deleting. |
| {n} paused | The part of the line of a machine in By machine: "3 runners, 1 busy, 2 paused." The summary line over the list says "{n} paused" before "not ready" when a runner is paused. |
| It is not idle or busy now. | Why Pause is off on a runner page when the runner is not idle or busy. |
| Could not pause or resume. {why} | Problem message over the lists when a Pause or Resume fails. |
| {n} runner(s) failed. The State column says why. Press Register again on its row, or press Remove on it, then add runners again. / Press Register again on a row that offers it. Press Remove on any other one, then add runners again. / Press Remove on a row, then add runners again. | The banner over Runners when a runner failed: it names the press each failed row really offers (CRSP712; it said "tick it and press Delete", a button that showed only after a tick). |

## CRSP, Pool and Setup words (CRSP724)

The menu: **CRSP** (the overview), **Pool** (Repositories, Runs, Jobs), **Setup** (Repositories, Pool configuration, Machines, Runners, Shared services), Doctor, Analytics, Settings, Help. Each page keeps what has no place on the screen in one collapsed section at its end, **More**. In Pool configuration only "Only my machines" works; the other modes say **Not built yet**.

| Key | Word |
| --- | --- |
| `wait` | Waiting for a runner |
| `notStarted` | not started |
| `notQueued` | not queued yet |
| `skipped` | skipped |
| `queueWait` | Queue wait |
| `queueWaitAll` | Queue wait in all |
| `waited` | Waited |
| `runningFor` | Running for |
| `took` | Took |
| `result` | Result |
| `ranOn` | Ran on |
| `needs` | Needs |
| `jobs` | Jobs |
| `machines` | Machines |
| `started` | Started |
| `ended` | Ended |
| `queued` | Queued |
| `finished` | Finished |
| `run` | Run |
| `job` | Job |
| `repo` | Repository |
| `ref` | Branch or PR |
| `machine` | Machine |
| `runner` | Runner |
| `status` | Status |
| `cpuNow` | CPU now |
| `cpuAvg` | CPU on average |
| `memPeak` | Memory at its peak |
| `disk` | Disk written |
| `usageTitle` | What this job used |
| `usageLead` | Measured on the runner while the job ran. Not the whole machine. |
| `usageEmpty` | Shown once the job starts on a runner. |
| `stepLegend` | Press a step to open its log below. |
| `jobLegend` | Press a job to open its log below. |
| `lineLegend` | Press a job to see its details. |
| `noStepYet` | The job has not started: no step has a time yet. |
| `noJobYet` | No job is queued yet. |
| `cancelRun` | Cancel run |
| `cancelling` | Cancelling |
| `forceCancel` | Force cancel |
| `rerunFailed` | Re-run failed jobs |
| `rerunAll` | Re-run all jobs |
| `rerunJob` | Re-run this job |
| `asking` | Asking GitHub |
| `onGitHub` | See it on GitHub |
| `everyJobPassed` | Every job passed |
| `noLiveRun` | No run is waiting or running here. Change the filters to see more. |
| `noRepoRun` | No run is waiting or running in this repository. |
| `noRepoMatch` | No repository matches. Choose All or clear the search to see them. |
| `noLiveJob` | No job is waiting or running here. Change the filters to see more. |
| `noFinishedRun` | No finished run matches. Choose All or another repository, machine or runner to see them. |
| `noFinishedJob` | No finished job matches. Choose All or another repository, machine or runner to see them. |
| `noPickedRun` | No run is picked. Pick one or more runs above. |
| `more` | More |
| `moreLead` | Everything else crsp keeps for this page. |
| `notBuilt` | Not built yet |
| `noRunner` | no runner |

### Pool list page tops (CRSP770, owner 08 Dec 2026)

The title line facts of Repositories, Runs and Jobs (`TOP_WORDS`, a number before each): *run going* / *runs going*, *job waiting* / *jobs waiting*, *repository* / *repositories*, *going*, *waiting*, *failed*, *running*, *stuck*, *finished*. The live mark shows *live* and the time; its description is *Live. Last change {time}, from the runner (GitHub confirms in a few seconds).*

| Key | Word |
| --- | --- |
| `live` | Live |
| `history` | History |
| `issues` | Issues {n} (the Jobs tab, with its count) |
| `list` | List |
| `timeline` | Timeline |
| `view` | View (the name of the view tab row) |
| `stuck` | Stuck jobs |
| `stuckEmpty` | No job is stuck. Every waiting job waits for a free slot. |
| `failedHour` | Failed in the last hour |
| `failedHourEmpty` | No job failed or timed out in the last hour. |
| `allFailed` | Every failed job |

The tab rows are named *Repositories sections*, *Runs sections* and *Jobs sections*. Table pane titles: *Repositories*, *Going now*, *Finished runs*, *Active jobs*, *Finished jobs*.

The state words are in `states.ts` (the one map): not queued yet, waiting, running, failing, passed, failed, timed out, skipped, cancelled, not started, idle, result not known yet (a done job GitHub has not given a result yet; the `resultUnknown` word of `words.ts`).

## Pool lists and overview words (CRSP732)

| Key | Word |
| --- | --- |
| `overviewLead` | What runs, what waits and what needs you. |
| `overviewOpen` | A card opens its page. |
| `cardRunsNow` | Runs now |
| `cardJobsNow` | Jobs now |
| `cardWarnings` | Warnings and errors |
| `warnNone` | Nothing needs you now. |
| `runnersAllWell` | Every runner takes jobs. |
| `repoUsing` | using the pool |
| `repoNeeds` | need you |
| `repoOff` | not using the pool |
| `topRuns` | Most runs, last 24 hours |
| `noRunDay` | No run in the last 24 hours. |
| `passed24` | Passed, last 24 h |
| `longestWait` | Longest wait now |
| `waitP50` | Typical wait (p50) |
| `waitP95` | Slow end (p95) |
| `activeTrend` | Active, last 2 h |
| `jobsTrend` | Running, last 30 min |
| `repositoriesHistory` | Repositories history |
| `runsHistory` | Runs history |
| `jobsHistory` | Jobs history |
| `howFarBack` | How far back |
| `searchJobs` | Search jobs |
| `activeRuns` | Active runs |
| `waitingJobs` | Waiting jobs |
| `last10Runs` | Last 10 runs |

## Run page and job page words (CRSP733)

The words of `crsp/common/runPageWords.ts`; the others of these two pages are in the table above (`words.ts`).

| Key | Word |
| --- | --- |
| `prevJob`, `nextJob` | ‹ Prev job, Next job ›: the two steps beside the job's title; the line after them says (2 of 3). |
| `otherJobs` | Other jobs of this run: the name of that navigation for a screen reader. |
| `timeline` | Timeline: the title of the pane with the run's jobs on one clock, and of the pane with the job's steps. |
| `searchLogs`, `searchLogsPlaceholder` | Search all logs; Search the logs of every job in this run. Drawn only when the controller can search the logs of a whole run. |
| `searchResults`, `backToResults` | Search results (the name of the results table); Back to results. |
| `noLogLine` | No log line holds "{text}". |
| `matches` | {n} match in this run. / {n} matches in this run. |
| `moreTitle`, `moreRun`, `moreJob` | More; and the line inside it: Why it waits, what went wrong, annotations, artifacts, attempts, follow-ups and the checks of this commit. / Why it waits, the job card, CPU and memory, and the debug session. |
| `attemptOf` | attempt {n} of {m}, re-run by {actor}; attempt 1 of {m}, then re-run. |
| `failedAt` | at step {n}, {step name}. The failure line reads: {job} failed at step 3, Unit tests. {first error line} |
| `timedOut`, `failed`, `thisJob` | timed out; failed; This job (the failure line on the job page). |
| `checksOfCommit`, `githubRunId` | Checks of this commit; GitHub run id (facts in More). |
| Only an admin can do this. | The reason beside Cancel run, Force cancel and Re-run for a viewer (the buttons are disabled, never left out). |
| Force cancel appears only when the run is still open 8 seconds after Cancel run was asked. | The rule of the two buttons; the line the bar then says: The run has not stopped 8 s after the cancel. Force cancel stops its runners now. |


## Setup repositories words (CRSP734)

Setup > Repositories, the Add and Remove repository wizards, the repository page head, and Pool configuration. The keys are those of `SETUP_WORDS` in `screens/crsp/setup/repositories/words.ts`.

| Key | Word |
| --- | --- |
| `addTitle` | Add a repository |
| `addLead` | crsp opens a pull request that points its workflows at the pool. You merge it. |
| `addRepo` | Repository |
| `addStart` | Add repository |
| `addNone` | Every repository the crsp App sees is on the pool. |
| `addGuide` | Pick the repository. Nothing changes until you press Add. |
| `addDone` | is on the pool. |
| `addMissing` | Missing one? |
| `removeTitle` | Remove a repository |
| `removeLead` | Its jobs stop using your machines. You merge the pull request that puts its workflows back. |
| `removeStart` | Remove repository |
| `removeFacts` | Its jobs go back to GitHub-hosted runners. The pool keeps its other repositories. |
| `removeGuide` | Nothing changes until you press Remove. |
| `removeDone` | is off the pool. |
| `removeNotOn` | This repository is not on the pool. |
| `stoppedNote` | Stopped. What finished stays; Continue picks up where it stopped. |
| `failedNote` | Nothing else was changed. Try again runs the work again. |
| `pausedNote` | Lost touch with crsp. Continue reads the work again. |
| `reloadNote` | Finished earlier. This is what the log kept. |
| `cancel` | Cancel |
| `back` | Back to repositories |
| `continue` | Continue |
| `logEmpty` | No log yet: nothing has started. |
| `planStep` | Plan the change |
| `planLine` | Reading the repository and planning what changes. |
| `noPr` | The pull request is not part of this log. Open it from the repository page. |
| `listTitle` | Repositories |
| `search` | Search repositories |
| `stateNeeds` | Needs you |
| `stateUsing` | Using the pool |
| `stateOff` | Not using the pool |
| `fix` | Fix |
| `turnOn` | Turn on |
| `remove` | Remove |
| `runs` | Its runs |
| `runsNow` | Runs now |
| `runsDone` | finished runs |
| `installMore` | Install the App on more |
| `poolTitle` | Pool configuration |
| `poolLead` | Where the jobs of your repositories run. |
| `poolMode` | Where jobs run |
| `poolMine` | Only my machines |
| `poolMineLine` | Every job runs on a machine you own. |
| `poolAws` | Only AWS |
| `poolAwsLine` | Every job runs on an AWS instance crsp starts and stops. |
| `poolGh` | Only GitHub runners |
| `poolGhLine` | Every job runs on a GitHub-hosted runner. |
| `poolMix` | Mix with priority order and budgets |
| `poolMixLine` | Jobs take the first source in your order that has room, until that source's budget is spent. |
| `poolPane` | My machines |
| `poolNothing` | Nothing to save |
| `poolNoChange` | Nothing changed |
| `poolMore` | More about the pool |
| `poolRunners` | Every runner of the pool, with its state, and how to delete or replace one |
| `poolSizes` | The job sizes, what each machine allows and what the pool is asked for |

## Setup Shared services and Add a machine words (CRSP735 C18)

| Word | Where |
|---|---|
| Shared services; What every machine and repository uses. Nothing needs you. | Title and lead of the fifth Setup tab. |
| Service, State, Now | The three columns of its table. One row each: GitHub App, Image registry, Images, Cloud connectors. States: working, not running, up to date, needs a rebuild, needs you, on, off. |
| Run one command on the computer. It joins the pool, crsp makes its runners and the machine shows up in Setup. | The lead of Add a machine. |
| Open Machines | The primary on Done of Add a machine (replaces Back to Pool). |

## Setup Runners list and runner page words (CRSP735 C17)

| Word | Where |
|---|---|
| Runners; Search runners; All runners | Title of the list, its search box and its pane. The lead and the four tiles (Runners, Busy, Idle, Not taking jobs) carry no load bar. |
| Every state, Every machine, Any system, Any isolation, Any kind, Any size | The boxes of the filter bar. |
| Select all N, Clear | The selection buttons in the filter bar (UX-12). |
| More filters; More filters · n | The button of the filter bar that opens the filters after the third (Isolation, Kind, Size on Runners). n is how many of them are set; with none set the word stands alone. The group of folded filters is named More filters (CRSP742). |
| Now, Last 10 jobs, Setup, Recommendations | The panes of the runner page. Recommendations is hidden when the controller has none. |
| nothing, none, Open the log | Empty values of the Now pane and its log link. |
| No job ran on this runner yet. | The note of Last 10 jobs. |
| Keep downloaded dependencies; Pool default: Yes | The setting row of a persistent runner (saved at once). |

## Setup machines words (CRSP735)

| Where | Words |
| --- | --- |
| Setup > Machines, tiles | Machines online `{n} of {m}`; Slots busy `{busy} of {slots}`; CPU on average; Memory on average; Disk used, the fullest (each a percent). |
| Setup > Machines, filters | Search machines; State: All, Online, Finishing jobs, Paused; System: Every system, Windows, macOS, Linux; count `{n} machine(s)`. |
| Setup > Machines, table | Pane All machines {n}; table Every machine of the pool, problems first; columns Status, Machine, Slots busy, CPU, Memory, Disk used, System, Pool size, Version, Last seen; the Status word is the console's (Online, Taking jobs, Paused, Finishing jobs, Offline, Removing, Needs recovery, Needs a look); a load the machine does not report reads `no data`; the row opens Runners. |
| Setup > Machines, hidden | `{n} machines are hidden by the search and the filters. Clear them to see all.` |
| Setup > Machines, empty | `No machines yet. Use Add a machine below to start.` |
| Setup > Machines, Runners row | `No runner is on {name}.`; columns Runner, State, Running (`nothing`). |
| Setup > Machines, issues | Pane Machine setup issues {n}; one line `{name}: {reason}` per machine with a problem. |
| Setup > Machines, action bar | Tick machines to pause, resume or remove them; Pause, Resume, Remove (with `{n} machine(s)`); primary Add a machine. |
| Setup > Machine page | One page: the head, Needs a look, the load, Running here, Waiting for this machine, runners, Disks, Job stats, Jobs over time, Machine facts, the actions (Pause, Restart the service, Remove), then More (Facts, Runners, Limits, Uptime, When it works, Docker disk, Backends, Budget and slots, Disk, Pool size) and the Save bar. |

## Help topic words (CRSP740)

Help is the approved prototype documentation site (`helptopics214.tsx`, `HELP_WORDS`), ported to the console by CRSP740 (owner decision 07 Dec 2026). The page words are in `apps/controller-console/src/screens/help/helpWords.ts`; each topic's title, intro line and body are in `topics.tsx`. A word that names a page the console does not have is not written as a link.

| Where | Word |
|---|---|
| Page title | Help |
| Lead | How crsp works and how to do things with it. |
| Name of the tree (navigation landmark) | Help topics |
| Search box | Search topics |
| Button that opens the tree on a phone | Topics |
| Group titles | Getting started, Concepts, Guides, Reference |
| Link words under a topic | Previous, Next |
| Search finds nothing | Nothing matches. Clear the search to see every topic. |
| Unknown address, title | No such topic |
| Unknown address, text | There is no help topic at this address. Pick one from the list. |
| Diagram name for a screen reader | Diagram |
| While Help loads | Loading Help, Loading the page |
| Links from a topic to the jobs pages (CRSP742, today's addresses `/jobs` and `/jobs/history`) | Open Jobs, Jobs, Job history |

The topics, in the order of the tree:

| Address | Group | Title | Intro line |
|---|---|---|---|
| `/help/what` | Getting started | What crsp is | crsp turns your own computers into one shared pool of CI runners. |
| `/help/add-machine` | Getting started | Add a machine | Put a computer in the pool so it runs jobs. |
| `/help/add-repository` | Getting started | Add a repository | Let a repository run its jobs on the pool. |
| `/help/crsp-page` | Getting started | Read the CRSP page | The first page: what the pool does now, and what needs you. |
| `/help/pool` | Concepts | The pool | One shared line of jobs and one set of machines for all your repositories. |
| `/help/runner-kinds` | Concepts | Runner kinds and sizes | How a runner is made, how big it is, and whether it lives on. |
| `/help/how-crsp-picks` | Concepts | How crsp picks a machine | Five questions, asked in order, for every job. |
| `/help/limits` | Concepts | Limits | How much of a machine the jobs may use, so your own work keeps the rest. |
| `/help/live-history` | Concepts | Live and history | How the console stays live, and what a History page is. |
| `/help/remove-repository` | Guides | Remove a repository | Take a repository off the pool. |
| `/help/drain-machine` | Guides | Drain or pause a machine | Stop giving a machine new jobs without cutting the ones that run. |
| `/help/change-limits` | Guides | Change a machine's limits | Give CI less (or more) of one computer. |
| `/help/failed-log` | Guides | Read a failed job's log | Find the step that failed and its last lines. |
| `/help/rerun` | Guides | Re-run failed jobs | Run only what failed, or the whole run again. |
| `/help/update` | Guides | Update crsp | Install a new version. Running jobs finish first. |
| `/help/fix-offline` | Guides | Fix: Machine offline | A machine stopped reporting. Reconnect it. |
| `/help/fix-draining` | Guides | Fix: Machine draining | A machine takes no new jobs while it finishes its own. |
| `/help/fix-docker` | Guides | Fix: Docker not running | Linux jobs cannot start on a machine whose Docker is down. |
| `/help/fix-disk` | Guides | Fix: Disk full | A machine is nearly out of disk. Clean it up. |
| `/help/fix-mac-queue` | Guides | Fix: macOS jobs wait | One Mac runs 2 virtual machines at a time. Add a second Mac to shorten the line. |
| `/help/fix-permission` | Guides | Fix: Missing Actions read permission | crsp cannot read the Actions settings of a repository. |
| `/help/fix-cpu-cap` | Guides | Fix: CPU cap failed | The machine kept its own limit, so jobs may use more CPU than you set. |
| `/help/fix-runner` | Guides | Fix: Runner trouble | A runner is not taking jobs. Each kind of trouble has its own button. |
| `/help/fix-service` | Guides | Fix: Runner service did not start | The runners of a machine take no jobs until its service runs. |
| `/help/fix-github-only` | Guides | Fix: Runner only on GitHub | GitHub lists a runner that crsp has no record of. |
| `/help/fix-crsp-only` | Guides | Fix: Record only in crsp | crsp has a record of a runner that GitHub does not know. |
| `/help/fix-webhook` | Guides | Fix: Webhook not answered | GitHub does not answer the webhook, so new jobs are found late. |
| `/help/fix-leftovers` | Guides | Fix: Leftovers of an older install | Services and folders of runners that no longer exist. |
| `/help/words` | Reference | Words | What the words in the console mean. |
| `/help/settings` | Reference | Settings | Every setting, in one line. |
| `/help/ports` | Reference | Ports and addresses | Where the console and the agents listen. |
| `/help/cli` | Reference | CLI | The crsp commands for what you do in the console. |

## Doctor words (CRSP745)

The Doctor of the prototype's LOOK214 (`DOCTOR_WORDS`), ported to the console by CRSP745. One source in the code: `apps/controller-console/src/screens/doctor/doctorWords.ts`; the problem table of the machine, runner and repository pages reads the same words. They replace the LOOK171 Doctor words where both say the same thing (Needs you, Checks, Fix it: crsp will ...).

| Where | Words |
|---|---|
| Page title | Doctor |
| Title line counts | {n} to fix · {m} pass |
| Live mark sentence | {n} to fix, {m} pass · {time} / Nothing to fix, {m} pass · {time} |
| Lead before the first run, and its button | No check has run yet. / Run checks |
| Pane of the problems, its table column, its row button | To fix / Problem / Fix |
| Row expand names | Why, Fix does, Target, Needs an admin, Help, Caused by, Command: {object} |
| Row expand values | yes, on that machine / no; Open the guide |
| Fix does, by action | the fix engine's own words as a sentence (Let the machine take jobs again. Start the container engine. ...); Removes the runner from the GitHub runner list. Cannot be undone. / Deletes the crsp record only. The machine and its other runners are not touched. / Stops and deletes the services, deletes the folders. The runners that work now are not touched. / Gives the account the right to log on as a service again and starts the service. |
| Row buttons other than a fix | Remove {n} (busy Removing {done} of {n}); Start (busy Starting); Add a machine; I did this, check again (busy Checking) |
| Row of similar problems (LOOK237) | {n} runners on {machine} offline on GitHub; {n} repositories: {problem}; {n} machines {k} leftovers of an older install. Its button names the action and the count: {action} {n} (busy as the action), Remove {k}; its expand lists each one. |
| Row with no automatic fix (LOOK237, LOOK483) | Open {name}: the page of the machine, runner or repository the row is about, or the one setting that holds the answer (Row action words); never Open Runners, Open Machines, Open Repositories or Open Doctor. With nothing to open, or when the page is the one the row is on: I did this, check again. |
| Counts that add up (LOOK496) | Title line and live mark: {n} to fix · {f} failed · {w} warnings · {p} pass · {o} other. other counts the notes and the checks that did not apply, so failed + warnings + pass + other is the number on the Checks tab. The line after a run: Checked at {time}, in {s} s: {n} results. |
| A runner GitHub does not list yet (LOOK496) | {runner}: waiting for GitHub to see it (for 5 minutes after crsp made it; no button), then {runner} is not registered on GitHub with Remove. |
| Row that opens the machine to size or add runners (LOOK496) | Open {machine} runners; Open {machine} settings (the pool size is too big for the PC). Same answer as the Runners tab. |
| Step 1 of the Actions permission (LOOK496) | On the App's Permissions page, expand "Repository permissions", set Actions to "Read and write", then press Save changes at the bottom. |
| Result of a fix that is done (LOOK237) | {title}: fixed. {message} |
| The fold of the steps by hand | I'll do it myself |
| The door into the wizard (container engine problem) | Get this machine ready |
| Status words of a row | offline, draining, problem, GitHub only, crsp only, left over, late, waits |
| Dialog of a fix that asks first | {action label}; crsp will {does}. This cannot be undone.; Cancel |
| Dialog of a runner only GitHub knows | Remove the runner {name} from GitHub? No machine runs it and crsp has no record of it, so no job uses it. It cannot be undone; the runner would have to register again. |
| Dialog of a record only crsp knows | Delete the crsp record of {name}? GitHub has no runner of that name. The machine and its other runners are not touched. |
| Action bar | Fix all {n}; {n} safe to fix at once.; Fixing {n} |
| Messages | {title}: the fix failed. {reason} / Fix all stopped at {title}. {reason} / Could not run the checks. {reason} Try again. / The checks failed to run. Run them again. If it fails again, look at the controller log. / The {n} leftovers are handled. |
| Pane of the passing checks | Passing; {Area} {n} pass; Run checks again (busy Checking) |
| Its table columns | Level, What it checks, Now (the prototype says Check, a retired word in this version) |
| Status word of a passing check | pass |
| Analytics line | {n} suggestion(s) could save {m} min a week |
| More | More; Last full check; Webhook address; Events; not set |
| Events values | webhooks on, polling every 15 s as a fallback / webhooks off, polling every 15 s / webhooks failing, polling every 15 s until they answer |
| Reason of every disabled button for a person who is not an admin | Admins only. |
| Leftovers pane title | Remove {n} leftovers? / Removing {n} leftovers / Leftovers: {k} of {n} removed |
| Leftovers lead before | These {n} items were made by an older install. No job uses them. Removing them frees their names and about {size}. |
| Leftovers lead after | Freed about {size}. {k} item(s) was/were kept, see its line below. {k} could not be removed, see its line below. The runners that work were not touched. |
| Leftovers status line | Services are stopped, then deleted; folders are deleted. The runners that work now are not touched. / {done} of {n} removed. / Done. This list stays until you leave the page. |
| Leftovers item words | service, folder, account, download; queued; removing; removed; already gone; kept; failed; Result: {word}: {reason}. |
| Leftovers buttons | Remove {n} items (busy Removing {done} of {n}); Cancel |
| Element pages | Needs you; Machine and runner setup issues; Runner setup issues; Repository issues; No repository has an issue. |
## Analytics words (CRSP746, prototype LOOK215)

The words of the Analytics area as the owner's review build says them. They replace the page words of the LOOK181, LOOK182, LOOK183 and LOOK191 sections for these pages; the Tests, Guardrails, Insights and finding pages keep theirs.

| Word | Where |
| --- | --- |
| Overview; Suggestions; Savings; Compare; Charts; Run elsewhere; Run failures | The tab row of Analytics (the area's second row), in this order. |
| Range; 24 h, 7 days, 14 days, 30 days, 90 days | The first filter of every Analytics page, one value for all of them. |
| the last 24 hours; the last {n} days | The range in a sentence. |
| No finished job yet. Analytics fills in as jobs finish.; No history yet. | The note of a pool with no finished job in the range, and the Overview's lead then. |
| Analytics; {n} change to make / changes to make; {n} job waiting / jobs waiting | The Overview title and its facts. |
| Live. Numbers include every job up to {now or today}, and move as jobs finish. {lead} Waiting now: {n} jobs. | The live dot's sentence on the Overview. |
| {n} change saves / changes save about {m} min a week. Saved {money} in {range}.; Nothing to change. Saved {money} in {range}. | The Overview's lead (minutes are the API's estimate a week, Q-A7). |
| Could save; Saved; Pass rate; Pool busy; {busy} of {slots} | The four tiles of the Overview. |
| All suggestions; Nothing to save: every suggestion is applied or hidden. | The Suggestions pane of the Overview. |
| Slower; Waiting why; Runner or code; Every repository within 5% | The three panes of the Overview and the line of Slower when nothing moved. |
| Repository; Change; Median; {n}% slower, {n}% faster, same | The columns of Slower. |
| Slow end of the wait by system, {range}; slow end {time}; Jobs for {system} | The bars of Waiting why. |
| The code; A flaky test; The runner or machine; Cancelled by a newer push; Failed by code; Flaky; Failed by the runner; Cancelled; Failed jobs by cause, {range} | The bars of Runner or code and their link names. |
| More; Tests, guardrails, waits by {n} label sets, run failures, queue; Waits by runner label; Labels asked for; Jobs; Slow end; Run failures: Which workflows fail most; Queue: Load and slots, on Setup > Machines | The More fold at the end of the Overview. |
| Ranked by minutes saved a week. Nothing changes until you press its action. | The lead of Suggestions. |
| Status; All; open; applied; hidden; {n} suggestion / suggestions | The Status chips of Suggestions and the count. |
| Suggestions; Saves; About, a week; Confidence; Action; {n} min | The columns of the suggestions table. |
| Apply, Applying; Show again, Showing; applied; Details | The one action of a suggestion and its busy words. |
| The change failed. Open the suggestion for the details. | The reason under Apply when the change failed. |
| No suggestion matches. Choose All. | The table's empty line. |
| Why; Measured; First seen; {time}, last {time} | The row detail and the facts of one suggestion. |
| Saves about {n} min a week. Confidence {sure, likely or a guess}. | The lead of one suggestion. |
| Measured; Steps; Hide 7 days, Hiding; What; Now; After; Changes for {title} | The panes, the hide button and the change table of one suggestion. |
| Applied. crsp checks the saving on the next runs.; Hidden for 7 days. It comes back if it still holds. | The notes of an applied or hidden suggestion. |
| No such suggestion; It was applied or removed. | A suggestion that is not there. |
| Against GitHub-hosted runners, {range}.; View; By repository; By machine; Minutes; Machine | Savings: the lead, the view switch and the columns. |
| Rates: Linux ${a}, Windows ${b}, macOS ${c} a minute. Public repositories count minutes, not money. | The footer of the Savings table. |
| {repo} on crsp and on GitHub-hosted runners, {range}.; On crsp and on GitHub-hosted runners, {range}. | The lead of Compare (with and without a repository). |
| Median On crsp; Median GitHub-hosted; about {time}; Slow end wait; crsp {time}, GitHub-hosted {time}; Trend; {repo} run time | The facts of Compare. |
| Job; On crsp; GitHub-hosted; Runs; Would cost; Jobs of {repo}; This repository cannot be compared. | The jobs table of Compare and its note. |
| Per day, {range}. Forecast hit {n}% (aim 80%). | The lead of Charts. |
| Jobs per day; Wait per day, slow end; Run time per day; CPU and memory, pool average; Forecast, next {n} days; Busiest hours; Jobs by weekday and hour | The chart panes of Charts, in this order. |
| Jobs; Forecast; Median run time; CPU; Memory; Jobs, forecast; No jobs in this range.; Export as CSV | The series names, the empty text and the export button of Charts. |
| {n} job / jobs ran off the pool in {range}, {money}.; Every job of the range ran on the pool. | The lead of Run elsewhere and its line when nothing left the pool. |
| Reason; no crsp label; Cloud overflow; not on the pool | The Reason chips of Run elsewhere. |
| Job; {job} of {repo}; Ran on; Cost; Action | The columns of Run elsewhere. |
| Move to the pool; Keep on the pool | The row action (Keep opens Cloud overflow). |
| crsp cannot open the pull request yet. Copy the runs-on line from Details into the workflow. | Why Move to the pool cannot be pressed yet (owner question CRSP746). |
| Its runs-on has no crsp label, so GitHub gave the job to its own runner.; It waited over 10 minutes and Cloud overflow sent it to GitHub-hosted runners.; The repository is not on the pool yet.; runs-on for {job} | The row detail of Run elsewhere. |
| Run failures | The title of Run failures (its other words are in "Analytics: Charts and Run failures"). |

## Analytics Legacy tab (CRSP754, owner decision D394)

The last tab of Analytics lists the console pages the prototype has no tab for, until the owner decides which to keep.

| Word | Where |
| --- | --- |
| Legacy | The last tab of the Analytics tab row and the title of its page. |
| Pages the console had before the new Analytics. They still work. Tell us which to keep. | The lead of Legacy. |
| Tests: The slowest, flaky, duplicated and assertion-free tests.; Guardrails: Which guardrails hold, and what each one stopped.; Insights: Waits, failures and busy repositories, and the findings behind them.; Queue analysis: What waits, why it waits and where running jobs are going. | The four rows of Legacy, title and its line. |
| Findings; No open finding.; Open the finding {title} | The list at the end of Insights and its empty line and link names. |
## Images page words (CRSP768)

The Images page of Setup > Shared services (prototype LOOK145-review-1207 `ImagesScreen`, owner decision D346): one page for the images, their builds and the registry. It replaces the words of the page title, lead and folds of "Images and caches words (LOOK187)" and the title and lead of the Image registry page; the state, button and busy words of that section stay.

| Words | Where |
| --- | --- |
| Images; {n} of {all} images up to date; failed | Title and title-line facts of the page. |
| Live {time}. Needs you: / Working: {n} of {all} images up to date. | The live mark's sentence: its name starts with the words it shows. |
| Build failed: {image}. {why} The last good image is still used. / No good image exists yet. | The message of a failed build above the tabs, with Build again. |
| Images tabs; Images, Builds, Profiles, Caches, Mirror, Retention, Scans, Settings | The tab row's name and its tabs, in this order. Each tab is its own address (`?tab=`). |
| Images in the registry; Image, Key, State, Size, Pulls 7 d, Used by, Build, Scan | The pane and the columns of the Images tab. |
| queued, building {n} of {total}, build failed, cancelled, built {when} | The Build cell of an image version. |
| not scanned yet, queued, scanning, scanned, scan failed | The Scan cell and the Scans tab. |
| Builds; Image, State, Step, Time, Machine, Reason, Failure class, When; {took}, typical {typical}; Log tail | The Builds tab table, its time cell and the log in a row's details. |
| first runner, layers changed, pin updated, base updated, asked, stack changed, not in the registry | The reason of a build. |
| No builds yet. A machine builds its image when its first runner starts. | Empty Builds table. |
| Image of each machine; Machine, State, Base, Size, Built | The pane under the builds with Rebuild now. |
| Profiles; Profile, Kind, Layers, Toolchains, Used by, Services; No profiles yet. | The Profiles tab. |
| Caches of each machine; Cache, Size, State, Entries, Machine, Last cleared; Could not clear it. {why} | The Caches tab table under the shared cache. |
| Downloads | The pane of the Mirror tab under the mirror. |
| Recommendations; Clean up now; Cleaning up; Could not clean up. {why} | The Retention tab under the budgets. |
| Scanned; Not scanned yet; Scan failed; Pushed | The facts and the column of the Scans tab. |
| Where it runs; Machine; Folder; New folder; State; not running, read-only while it cleans up, running; Weekly cleanup; Next cleanup; Last 7 days; Pulls; Builds avoided; Time saved; Pulled from the internet | The Settings tab. |
| Open the images | The link back from an image page and the replace wizard (was Open the registry). |

## Audit log words (CRSP769)

- Audit log: title `Audit log`; lead `Who changed what, newest first.`; columns `When`, `Who`, `What`, `From`; From chips `All`, `People`, `crsp and machines`; Who box `Everyone`; search `Search the audit log`; empty `No changes yet. A change somebody makes in the console shows up here.`; no match `No change matches. Choose All or clear the search.`; count `1 change`, `n changes`.
## CRSP767 Machines and Pool configuration words

The words of Setup > Machines and Setup > Pool configuration, as the review build draws them (CRSP767, RELEASE-131). Words that already stand in "CRSP, Pool and Setup words" are not repeated.

| Where | Word | Rule |
|---|---|---|
| Machines, title line | `Machines`, then `N machines · N need a look` and the live mark | One machine reads `1 machine`; one that needs a look reads `1 needs a look`. |
| Machines, tabs | `List`, `Default settings`, `Issues N` | Each tab has its own address: `/pool/machines`, `/pool/machines/defaults`, `/pool/machines/issues`. `Issues` shows its count and the problem tone when above 0. |
| Machines, filter row | `System` (chips: `Every system`, `Windows`, `macOS`, `Linux`), `Size`, `Type`, `N machines` | |
| Machines, Size | `Every size`, `Small (under 16 GB)`, `Medium (16 to 63 GB)`, `Large (64 GB and more)` | From the memory the machine reports. |
| Machines, Type | `Every type`, `Docker containers`, `Tart VMs`, `Host runners`, `Other virtual machines` | A machine matches when one of its runners runs that way. |
| Machines, table heads | `Status`, `Machine`, `System`, `Slots busy`, `CPU`, `Memory`, `Disk used`, `Version`, `Last seen` | `Disk used` is a whole percent. |
| Machines, empty | `No machine matches. Choose Every system, size or type.` / `No machines yet. Use Add a machine below to start.` | |
| Machines, bottom bar | `Agent installers`, `Add a machine` | The only two. Pause, Resume and Remove are on the machine's page. |
| Default settings, pane | `Default settings N` and the lead `A machine keeps its own value until you apply the default. Apply asks first when some machines differ.` | |
| Default settings, heads | `Default for every machine`, `Machines with this value`, `Apply` | `Machines with this value` reads `4 of 5`. |
| Default settings, rows | `CPU budget`, `Memory budget`, `Keep free on disk`, `Clean the workspace` | Each with its one-line help (below). |
| Default settings, help | `The share of the CPU the jobs may use before crsp stops giving the machine new jobs.` / `The share of the memory the jobs may use before crsp stops giving the machine new jobs.` / `crsp cleans caches when less than this is free.` / `When a runner wipes the folder a job worked in.` | |
| Default settings, choices | `50%` `60%` `70%` `80%` (CPU); `75%` `85%` `90%` (memory); `10 GB` `20 GB` `50 GB`, `Not set` (disk); `After every job`, `When the runner is idle` (workspace) | A value a machine has that is not in the list is added to it. |
| Default settings, apply | `Apply to all machines`, busy `Applying`; disabled `Choose a default first.` when Keep free on disk has no default | `Not built yet` on Clean the workspace: the controller has no such setting. |
| Default settings, dialog | `Apply {setting} to all machines`, `These machines have another value than the default {value}. Tick the ones to overwrite; the others keep theirs.`, `Has {value} now`, `Overwrite N machines`, `Tick at least one machine.` | |
| Default settings, result | `{setting} is now {value} on N machines.` / `Could not save the default. {why}` / `Could not apply the default. {why}` | |
| Issues, pane | `Machine and runner setup issues N`, empty `No machine or runner has a setup issue.` | Rows are the Doctor's own, each with its fix. `Could not check again. {why}` |
| Pool configuration, pane | `Pool N` with rows `Pool name` (`Rename`), `Public repositories` (`On` / `Off`), `Job timeout` (`min`), `Queue order` (`Oldest first`, `Shortest first`, `Fair share`) | Right side: `Default: {value}`, and `Use the default` only when the value differs (LOOK330: no `Same as default`). |
| Pool configuration, reasons | `Type a new name.`, `Set by CRSP_POOL_NAME on the service.`, `Use a value from 1 to 1440 min.`, `Could not save. {why}` | |
| Pool configuration, modes | `Not built yet` only on Only AWS, Only GitHub runners and Mix; Only my machines has no such line | |
| Settings | The rows `Memory jobs may use`, `CPU jobs may use`, `Public repositories`, `Job timeout` and `Queue order` are gone; the group `Pool` is gone with them | `/settings/memory` and `/settings/cpu` open Machines > Default settings; `/settings/public`, `/settings/timeout` and `/settings/order` open Pool configuration. |

## CRSP767 header and overview words

The header holds the brand, Commands and the version link (to Settings, Updates), nothing else. The CRSP overview words are the prototype's (`overview205.tsx`); these are the ones the console adds or says differently.

| Where | Words | Rule |
| --- | --- | --- |
| Header, version link | `v` and the running version, `v0.1.75`; links to Settings, Updates | The only place the header says the version. No status line, no live line, no Needs you count. |
| Overview, title line facts | `N runs active`, `N jobs active`, `N machines online`, `N need you`; one for 1 | The counts of the overview, muted ` · ` between them; `need you` is the one that takes a tone. |
| Overview, live mark | `live` and the time; the tooltip says `Live. Every card updates as the runners and machines report (HH:MM:SS).` | Replaces the lead sentence and the `Live. Last change` line. |
| Overview, pane titles | `Repositories N`, `Runs now N`, `Jobs now N`, `Machines N`, `Runners N`, `Warnings and errors N` | The count is the pane's own, shown after the title. |
| Machines pane | `N of M online, N of M slots busy.`; a machine's `CPU`, `Memory`, `Disk` in whole percents, `no data` when the machine does not report it | One row per machine; its name opens the machine. |
| Warnings pane | `N errors, N warnings, worst first.`; one row per problem kind, `<title> (N)` when the kind has more than one finding | Worst first: errors, then warnings. |

## CRSP767 Runners and Shared services words

Runners (`/pool/runners`, `/pool/runners/issues`) and Shared services (`/pool/shared`), as the review-build prototype writes them.

| Word | Where |
| --- | --- |
| Runners; `N runners · N busy · N idle · N not taking jobs` | The title line of Runners; the live dot at its end says `live` and the time. |
| Live. State and load update as the runners report (HH:MM). | The full text of the live dot (hover, tap). |
| Runners sections; List; Issues N | The tab row of Runners; each tab has its own address. Issues is in the problem tone when N is above 0. |
| State; Every state; busy; idle; finishing; offline | The State chips of the Runners filter row. Finishing is a runner that ends its job and then stops; offline holds an offline, failed, not registered, stopped or unknown runner. |
| Machine; Every machine | The Machine select of the same row. |
| All runners | The pane of the list (with its count). |
| Status; Runner; Machine; Type; System; Size; Running; CPU; Memory; Jobs today | The columns of the Runners list. |
| no data | A CPU, Memory or Jobs today cell the controller has no number for. |
| N runners are hidden by the filters. Choose Every state or Every machine to see all. | The note when the filters hide every runner. |
| Runner setup issues | The pane and table of the Issues tab. |
| No runner has a setup issue. | The Issues tab when no runner has a problem. |
| Problem; Fix | The column heads of the Issues table; Fix holds the one press of the row (Register again, Start, Clean up now, Remove, Delete registration, Replace). |
| not managed | The state word of a runner the pool does not manage (its press is Replace). |
| Full error | The row button that opens the whole text of a failed runner's reason, on the Issues tab. |
| GitHub App; Images; Cloud connectors | The three rows of Shared services (Image registry is no row: its facts are in the Images row). |
| Installed on OWNERS, the webhook last delivered AGO. | The Now text of GitHub App; OWNERS are the accounts the App is installed on. |
| Installed on OWNERS, jobs are found by checking GitHub every 15 seconds. | The Now text of GitHub App when the App has no webhook. |
| The GitHub App is set up. | The Now text of GitHub App when the installations cannot be read. |
| N of N images up to date, registry X GB of Y GB, caches X GB of Y GB, building NAME. | The Now text of Images (the prototype's line); the caches and building parts are left out when there is none. |
| needs you; waits for you; building; up to date | The state words of the Images row. |

## CRSP763 Doctor and Analytics extras words

The words CRSP763 adds for owner decisions D405, D409 and D410 (prototype LOOK145-review-1207: `doctor214.tsx`, `ready6.tsx`, `setup6.tsx`, `pool11.tsx`, `analytics215.tsx`). Doctor words live in `apps/controller-console/src/screens/doctor/doctorWords.ts`.

| Where | Words |
|---|---|
| Problem row expand: what crsp measured (CRSP760 `saw`) | crsp saw |
| Problem row expand on Doctor: the repositories the problem blocks, each a link (CRSP760 `affects`) | Blocks |
| Problem row expand on a repository page: the machine or runner problem that blocks it | Caused by |
| The Done primary of Get this machine ready inside Doctor | Back to Doctor |
| Machine page tabs, label "NAME sections" | Overview; Runners; Jobs; Settings; Health |
| Run failures pane | Passed on a re-run |
| Run failures chart label | Failed jobs run again, by cause, the last 14 days; Failed jobs run again, by cause, the last 24 hours |
| Run failures row | N of M passed on a re-run; N of M passed on a re-run, last RESULT D Mon, HH:MM |
| Run failures row link name | Failed jobs of CAUSE, run again |
| Charts on the 24 h range | Jobs per hour; Wait per hour, slow end; Run time per hour; Per hour, the last 24 hours. |

## Runner page tabs and action bar words (CRSP772, owner decision D425)

| Word | Where |
|---|---|
| Runner sections; Overview, Setup, Health, Events | The tab row of the runner page (`?tab=`). |
| Live. State and jobs update as the runner reports ({time}). | The live line under the runner page title. |
| Jobs, last 7 days; Success rate; Average duration; Average queue wait; no finished job | Facts of the Now pane from the runner's job stats. |
| Runner version; Registration; Pool runner, Organization scope, Repository scope, {n} registrations | Facts of the Setup tab. |
| Checks for this runner; Test, Result, Detail; Online, Registered with GitHub, Service started, Workspace clean; passes, fails | The checks table of the Health tab. |
| GitHub shows the runner online. GitHub does not show the runner online. GitHub runner id {id}, {n} registrations. The runner has no registration at GitHub. The service of this runner runs. Cleaning up now. The last job left nothing behind. | Detail sentences of the checks table. |
| Events of this runner, newest first; When, What, Kind; done, reported, refused; No event is recorded for this runner yet. | The Events tab: its table, the kind words and its empty note. |
| Runner; Pause, Resume, Drain, Remove; Pausing, Resuming, Removing; Remove {name}?; Cancel | The one action bar of the runner page and its in-place question. |
| crsp did not make this runner. A one-job runner is not paused. Use Drain. | Reasons a Pause button gives when it is locked. |

## Repository and GitHub App page tab words (CRSP772, owner decision D423)

| Word | Where |
|---|---|
| {repository} sections; Overview, runs-on, Rules, Runners, Advice | The tab row of the repository page (`?tab=`). |
| GitHub App sections; Repositories, Webhooks, Permissions, People, Settings | The tab row of the GitHub App page (`?tab=`). |
| Repositories; Webhooks; Deliveries; Permissions; The App | Pane titles of the GitHub App page tabs. |
| Repositories the App sees; Last delivery of each repository; Permissions by installation | Table captions of the GitHub App page. |
| Repository, The App sees it, Last delivery, Variables, Installed on, Repositories, Permissions | Table columns of the GitHub App page. |
| yes; all of them; the ones you chose; suspended; missing: {names}; all granted; gone; installed; none yet; polling; webhooks | Cell words of the GitHub App page tables. |
| Jobs are found by; Webhooks; App; Owners | Fact names of the Webhooks and Settings tabs. |
| The App sees no repository yet. Install it on one to start. | Empty note of the Repositories tab. |
| This list is read only. Pool on or off and the rules of a repository are on its page. | Lead of the Repositories tab. |
| No repository yet, so no delivery. | Empty note of the Deliveries table. |
| The App is not installed on an account yet. | Empty state of the Permissions tab. |
| Install the App on more | Button of the Repositories tab; the same word as the Add a repository page (one short line, UX-72). |
| Loading | A tab body while its data loads. |

## Repository page words (LOOK233, prototype `LOOK145-review-1207`)

The repository page head and Overview. The keys are those of `REPO_PAGE` in `screens/crsp/setup/repositories/repoPageWords.ts`.

| Word | Where |
|---|---|
| Uses the pool. / Not using the pool. | The first sentence of the lead. |
| 1 problem needs you. / N problems need you. / Nothing needs you. | The second sentence of the lead; the reason its jobs wait (the server's sentence) takes its place when a need waits for a fix and there is no problem. |
| Live. Checked against the machines that are online now (TIME). | The text of the live mark of the head. |
| Advice N | The fifth tab: N is the failed CI checks plus the job slots advice. |
| Where its jobs go | The pane of the runs-on lines of its workflows, with a count. |
| served; no runner; hosted | The state word of each line. |
| No job has asked for the pool yet. | The pane when no workflow line is known. |
| runs-on: [self-hosted, LABELS] | The title of each line, as the workflow carries it. |
| in FILE (JOBS, N more). Runs on MACHINES. | The detail of a served line. |
| No online machine has these labels: bring one back or change the line. | The detail of a line no online runner serves. |
| Runs on GitHub-hosted runners. | The detail of a line that asks for a GitHub-hosted runner. |
| Checked live by crsp | The pane of the live checks, with a count. |
| All N checks pass; N of N checks need a look | The fold line of the pane; it opens when a check needs a look. |
| ok; problem; polling | The state word of a check. |
| Jobs can run; Variables; GitHub App; Forks; Webhook; Capacity | The title of each check. |
| Every job of this repository has a runner. | Jobs can run, when nothing waits. |
| Repository variables are set. | Variables, when they are set. |
| The variables are saved; a need still waits for a fix. | Variables, while a need waits for a fix. |
| The crsp GitHub App is installed on this repository. | GitHub App. |
| Fork pull requests do not run on the pool. / Fork pull requests run on the pool: their code is not yours. | Forks. |
| Webhooks arrive; polling is the backup. / crsp asks GitHub for jobs instead of waiting for webhooks. | Webhook. |
| Its jobs have a runner that takes them one at a time. / No ephemeral runner capacity: jobs would wait. | Capacity. |
| Last checked TIME; crsp checks again every N seconds. / Not checked yet. Scan it on the Runners tab. | The line under the checks. |
| Rollout | The pane of the steps before the first job. |
| done; next | The state word of a rollout step. |
| The crsp App is installed on the repository. / A workflow asks for the pool. / Every line has a runner that serves it. / A job has run on the pool. | The four rollout steps. |
| Repair checks the App, the webhook and the variables again and fixes what it can. | The Repair line; *Repair* opens the repair wizard. |
| Its last jobs | The pane of the three latest jobs, with a count; *Runs now* and *finished runs* link to the runs of the repository. |
| No job of this repository ran yet. | The pane when no job ran. |
| Repository; Machines used; none yet | The fact row at the end of every tab. |
| How its jobs are routed | The Rules pane of the facts the old State grid held. |
| Stop using the pool | The Rules pane with the button *Stop using pool*. |
| NAME is off the pool. Its jobs run on GitHub-hosted runners until you turn it on. | The message of a repository that is off, with *Use pool*. |

## Look picker words (LOOK259)

The Look settings page (Layout and Colour scheme), added by LOOK260 for the Themes as CSS port (D459).

| Word | Where |
|---|---|
| Layout | The row title of the layout picker. |
| Colour scheme | The row title of the scheme list. |
| How the console is drawn. Every layout shows the same pages. | The hint of the Layout row. |
| The colours. Any scheme works with any layout. | The hint of the Colour scheme row. |
| Colour scheme | The name of the one scheme list (LOOK287; read by a screen reader, the row title shows it). |
| Phosphor; Tokyo Night; Catppuccin; Gruvbox; Solarized; Nord; Green; Amber; Ice; btop; Dracula; Mocha | The 12 schemes at the top of the one list, in this order (LOOK287): the six Terminal palettes are named without "Terminal". 24 schemes in all with the three machines (LOOK359). |
| VT100 green; IBM amber; Micro (C64) | The three 80s machine schemes (LOOK359), after the six Terminal palettes in the one list and before the nine layout palettes. |
| CRT; Off; Subtle; Full | The name of the CRT strength and its three values (LOOK359). The words are held here for the control that LOOK361 adds to Look settings; no screen shows them yet. |
| Terminal; Radar; Bulletin; Phosphor; Neon; Gate Board; Prompt; Mission Control; Pixel; Worksheet | The ten layout names, in this order (existing words, listed once here). |
| Colour themes; Terminal palettes; Layout palettes | No longer shown (LOOK287): the three groups are one list. |
| Default colours | No longer shown (LOOK287): the stored `default` checks the scheme it paints. |
| Radar palette; Bulletin palette; Phosphor CRT palette; Neon palette; Gate Board palette; Prompt palette; Mission Control palette; Pixel palette; Worksheet palette | The name of each layout palette: *{Layout} palette*. |
| Theme: {layout} · {scheme} | The line under the list that names the Theme in force. |
| Signed in to GitHub | The accessible label of the account button's dot while the GitHub sign-in is active. |
| GitHub sign-in ended | The accessible label of the account button's dot when the sign-in ended (existing word, now also shown while it is active). |

## Pool view words (LOOK259)

The view tab row of Pool > Runs and Pool > Jobs (component 139), added by LOOK260 (D458). *List* and *Timeline* are existing words.

| Word | Where |
|---|---|
| Steps; Board; Radar; Tree; Table; Pool map; Gates; Telemetry; Yard; Session; Worksheet | The tab names after List and Timeline, in this order. The keys are `TAB_WORDS` in `apps/controller-console/src/screens/crsp/common/words.ts`. |

## Run page and Pool picture words, LOOK292 to LOOK296

Review prototype only (D328; owner decisions D524, D525). Source of truth: `apps/ci-run-prototype/src/themes-css/snap/console/screens/crsp/common/runPageWords.ts`, `common/words.ts`. The run and its jobs are one frame (a job list on the left, the run or the picked job on the right); Radar and Pool map are their own Pool pages.

| Where | Words |
|---|---|
| Job list (left), first entry | Run Summary (LOOK302: bold, primary bar, a rule under it; the run's facts and the Timeline and Flow tabs; it is current when no job is picked) |
| Job list, label | Jobs of this run |
| Run Summary side, tabs | Timeline · Flow (how the jobs are shown) |
| Run Summary, line under the title | Run of {repo} · {PR} · {branch} · commit {sha} · by {actor} · {state} · {time} · Started {time} · all checks of {sha} (LOOK306: Started and the checks link moved here from the More fold; the job view's line does not have them) |
| Run Summary, after the tabs | Only what has content, no "None" boxes: Waiting banner, layer a queued job waits for, Artifacts, Attempt tabs, Earlier attempts, Task, Started next, Should end. No More fold (LOOK306). |
| Run Summary, Queue wait in all | The saving of the run as a second muted line under the fact, only when there is one, such as "The run would end 4 min sooner if build started as soon as queued." |
| Job view, header | Debug shell (a button next to Cancel run and See it on GitHub; only while the job runs on a crsp runner; opens the Debug access card of the job above its steps) |
| Job view, banner | Waiting: {reason word}. {sentence} It needs: self-hosted, {labels}. {next action button} {said line}. Or: Not queued yet. It queues when {jobs} finish. (Same place as the failure Problem banner. It never says "waiting for a runner" or how long: the first row of the Steps timeline does, once.) |
| Run and job view, tabs | Run: Timeline · Flow · Info (Timeline first; the facts, the savings line, Artifacts, Task, Attempts, Follow-ups and the run's Waiting note are the Info tab; address `?tab=info`). Job: Steps · Info (Steps first; the job's facts are the Info tab; `?tab=info`). Tab row label: How the jobs are shown / How the job is shown. (LOOK311, D541, D542) |
| Problem banner, hide | Hide (button, name "Hide this problem"; right-aligned in the banner; the banner stays hidden for this session on that run or job; another failed run or job shows its own). The banner has one ✕, its leading glyph. |
| Run and job Info, groups | Failures (only when something failed; Job, Failed step, Exit code, Annotations, Error lines, "Show all N lines") · Outcome · Timing · Where it ran · Workflow (run) · Dependencies (job). Facts: Jobs, Wall time vs job time, Queue wait in all, Slowest job, Longest wait, Job time, Ended, Workflow, Trigger; Result, Steps, Slowest step, Started, Ran on, Runner labels, Matrix, Needs, Needed by, Attempt. |
| Run and job Info, layout | One shared InfoPanel: one label column for every group, label and value on one baseline, groups of a row as tall as the tallest, a group that holds a table full width. The content of a tab has no frame and no title (`Pane plain`); the tab names it. |
| Job view, no More | The job view has no More fold (LOOK307, D537). Machine ready in, Waited in line, Ran, Start to end, Runs on, the steps source and CPU and memory are gone. |
| Picked job, frame title | Steps (one frame: the step rows of the timeline, each opening to its log lines) |
| Steps frame, tools | Search this job's logs (highlights every match and opens its steps; Enter goes to the next match) · Timestamps · Expand all · Collapse all · Follow (a running step). No Prev, Next or Copy: copy by selecting the text. |
| Job line above Steps | {state} in {time} · {runner} on {machine} · {labels} (a waiting job: just the state word; its labels and why it waits are in the Waiting banner. No CPU or memory: LOOK307) |
| Job list, group row | counts with their icons, such as ✕1 ✓2 (hover: the words, such as 3 jobs: 1 failed, 2 passed); a child with the group's own name reads {name} (shard {n} of {total}) |
| Step timeline legend | A row of five samples of the bars, each followed by its word: Waiting, Running, Done, Failed, Not started. Then Dashed line: now (+x). Press a step to open its log. (LOOK309, D540; the samples are drawn by the bars' own rules, so the hatch, stripe and cross-hatch show as the bars do) |
| Run Timeline row | One line: caret, state symbol (✓ ✕ ▶ ◷, no word; its word is the symbol's name and tooltip), job name, bar, time. Tooltip and open part: on {machine} · {runner} · started {time} (LOOK309, D543, D544) |
| Timeline, a failed step | Opens to its error and the lines before it. A running step shows its last 3 log lines. |
| Pool tabs, in order | Repositories · Timeline · Board · Radar · Pool map · History (LOOK304, D532 to D534; Runs and Jobs are a switch inside Timeline, Board and History) |
| Runs views | Timeline · Board · History |
| Radar page | Title: Radar. Summary line: {n} going · {n} waiting · {n} failed. Filters: Repository, Machine, Runner (no State). The picture has Full screen and Pause. |
| Pool map page | Title: Pool map. Summary line: {n} going · {n} waiting · {n} failed. Filters: Repository, Machine, Runner (no State). The picture has Full screen. |

## Pool tabs and the Runs | Jobs switch words

Review prototype only (LOOK304; owner decisions D532, D533, D534). Source of truth: `apps/ci-run-prototype/src/themes-css/snap/console/screens/crsp/common/words.ts` (`TAB_WORDS`), `shell/areas/pool.ts`.

| Where | Words |
|---|---|
| Pool tab row, in order | Repositories · Timeline · Board · Radar · Pool map · History (the row is named "Pool sections") |
| Switch on Timeline, Board and History | Group name: Show. Choices: Runs · Jobs. Runs is the default. |
| Title line of a page | Runs, or Jobs when the switch says Jobs |
| Addresses | `/pool/timeline`, `/pool/board`, `/pool/history`, `/pool/radar`, `/pool/map`; Jobs adds `?show=jobs` |
| Run page and job page | The Timeline tab is lit. Breadcrumb: Pool / Timeline / {run} (/ {job}); Timeline opens `/pool/timeline`. |

## Setup management words, LOOK327 to LOOK331

Prototype only. Setup is the management and configuration of the pool; what runs is in Pool.

| Where | Words |
|---|---|
| Runner and machine states in Setup | online · offline · paused · removing · Draining · Over budget · Taking jobs · not reported |
| Runner page, Setup | Runner version |
| Repositories, Action column | Fix · Turn on · Turn off |
| Turn off repository | Turn off a repository · Turn off repository · Nothing changes until you press Turn off. · Its jobs go back to GitHub-hosted runners. The pool keeps its other repositories. You can turn it on again. · Turning off |
| Repositories, access link | Give crsp access to more repositories · A repository missing here: give the crsp GitHub App access to it. |
| Pool configuration tabs | Pool · GitHub App · Images · Cloud connectors · Pool configuration sections |
| Removed | Shared services (tab, page and words) · Jobs today · Slots busy · Running · Same as default · Add a repository (button on the list) · Remove (row action on the list) · Live. State and load update... (Setup lines) |

## Machine page, budget hint (LOOK334)

| Where | Word |
| --- | --- |
| Hint on the memory and CPU budget fields | Recommended: {pct}% (about {n} GiB, {n} CPUs). |
| Settings groups | When it works · Budget and slots |
| Short facts | Status · System · Hardware · Memory · Runners live as · Agent · Controller · Runner app · Docker · WSL · Power · Sleep |

## Runner page, dependencies (LOOK335)

| Where | Word |
| --- | --- |
| Pane | Dependencies |
| Setting | Keep downloaded dependencies · Pool default: Yes |
| Line, kept | Temporary files of each job are always removed. Downloaded dependencies stay for the next job. |
| Line, not kept | Temporary files of each job are always removed. Downloaded dependencies are removed after each job too. |
| Fact (only when measured) | Dependency cache size |
| Button | Clear now; busy: Clearing |
| Confirmation title | Clear the dependencies? |
| Confirmation line | Removes the downloaded dependencies of {runner} now. About {size} is freed. The next job downloads them again. |
| Bar status (only when changed) | Keep downloaded dependencies: Yes / No |
| Fact name | GitHub runner ID |

## Machine questions without job names (LOOK339)

| Where | Words |
| --- | --- |
| Pause a machine, lines | Running jobs finish first, for up to {n} min. · Nothing is removed. Resume undoes it. |
| Remove a machine, lines | Running jobs finish first. A running job is never cut. · Its runners, images, caches, settings and key go. |
| Drain a runner (page text) | Drain lets its job finish, then stops. |
| Removed words | Disk used (Machines list) · Over budget · Hosted minutes this month |

## Pool view frame words (LOOK341, from LOOK283, LOOK314, LOOK332)

The shared `ViewFrame` (component 140) passes these as `words`; the page gives the title.

| Word | Where |
|---|---|
| Full screen | The button at the end of the first control line of a Pool view, with the key hint `f`. |
| Exit full screen | The same button while the view fills the screen. |
| Filters on | The accessible name of the read-only line of the filters that are on (shown in full screen). |

A Setup list passes `fullScreen={false}`: no button and no key `f` (LOOK332).
## Picture part words (LOOK342)

| Words | Where |
| --- | --- |
| Waiting / Running / Done / Failed / Not started | The five samples of the state swatch legend (State swatch, component 147). |

## Timeline and log words (LOOK343, ported from LOOK276, LOOK297 and LOOK309)

The words the ported timeline and log parts draw by default; a page may pass its own.

| Word | Where |
|---|---|
| Waiting; Running; Done; Failed; Not started | The five samples of the state legend (component 148). |
| Press a line to see its details. | The timeline's hint under the ruler. |
| Fold the jobs of {run}; Show the jobs of {run} | The caret of a run header. |
| Search logs; no match; {n} of {total} | The search of a timeline whose rows open to logs, and its count. |
| Timestamps; Follow | The log switches; Follow only while a step runs. |
| +{n} more; Show {n} more {step} jobs of {repository}; Show fewer; Show fewer {step} jobs of {repository} | A crowded cell of the rich Step board and its button. |
| Fold {repository}; Open {repository} | The lane header of the rich Step board. |

## Run page and list words of the port (LOOK345)

Words the port snapshot's data layer adds to `words.ts` and `runPageWords.ts` (Release A: no screen shows them yet; the Pool and run pages of Release B do).

| Word | Where |
|---|---|
| Debug shell | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Error lines | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Exit code | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Exit full screen | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Failed step | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Filters on | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Flow of the run | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Full screen | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Hide jobs | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| How the job is shown | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| How the jobs are shown | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Jobs of this run | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Machines of this run | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Matrix | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Motion | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Needed by | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Newest shown. The rest are in History. | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| No job matches. Change the filters to see more. | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| No run matches. Change the filters to see more. | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| No run to show. Pick one in Timeline. | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Outcome | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Progress rings | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Run Summary | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Runner labels | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Show all jobs | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Slowest step | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Sweep | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| This run has no jobs yet. | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Timing | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Trails | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Waiting for pending jobs | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Wall time | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| Where it ran | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| of job time | `apps/controller-console/src/screens/crsp/common/words.ts` or `runPageWords.ts`; shown by the Pool lists and the run and job pages of Release B. |
| How a job finds a runner | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Open job page | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Open machine page | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Run #<n> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Slot <n> on <machine> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| On <machine> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Not on a slot yet | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Waiting <time> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Running <time> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Ran <time> | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Done ring words (finished jobs by machine, passed, failed, timed out, cancelled, skipped, just now, n min ago) | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Open full size | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Fit to width | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |
| Load not reported | `packages/ui/src/layouts/` (Bulletin pool map, Radar workspace and Done ring, the plain Runs board); LOOK351. |

## Pool map in-place words (LOOK348)

The words of the Pool map's fold and of a row that opens in place (`packages/ui/src/layouts/bulletin/pool/mapWords.ts`).

| Word | Where |
| --- | --- |
| How a job finds a runner | The fold under the gate row; opens the legend of the seven gates. |
| Open job page; Open machine page | The link button of a picked job or machine row. |
| Run; State; Runner; Time | The labels of the facts of a picked job; Time reads `waiting 2 min 5 s` or `running 40 s`. |

## Remove a runner words (CRSP809, D626)

The words of the Remove a runner wizard, the one line of the runner page while a removal runs, and the Runners list word (`apps/controller-console/src/screens/crsp/setup/runners/words.ts`, `REMOVE_WORDS`).

| Word | Where |
| --- | --- |
| Remove a runner | The title of the wizard. |
| Confirm; Removing; Done | The three steps. |
| Look at what goes. Nothing is removed until you press Remove. | The guide of Confirm. |
| Remove {runner} from {machine}. This goes: | The lead of the list of what goes (the controller names each item). |
| Its dependency cache ({size}) | The last item, when the runner has a measured cache. |
| Nothing is kept. crsp can make the runner again. | The line under the list. |
| Remove; Removing; Cancel | The danger primary (busy word Removing) and the left button of Confirm. |
| The steps are fixed. Each one is done before the next starts. | The guide while it runs. |
| Step {k} of {n}: {step}; Stopping after this step | The live line while it runs, and after Stop. |
| Wait for the job of {target}; Take {target} off GitHub; Stop the service of {target}; Delete the service and files of {target}; Delete the record of {target} | The names of the five kinds of step. |
| already gone | The note on a step whose target was already gone (it ends done). |
| Resume; Close | The primary of a stopped removal; the left button once it has started. |
| Removal stopped before step {k} of {n}. {runner} is still there, partly removed, and takes no new job. Resume goes on from that step. | The note of a stopped removal. |
| Step {k} of {n} did not finish: {step}. {reason} Nothing after it ran. Try again goes on from this step. | The note of a failed removal; its primary is the shared Try again. |
| {runner} is removed; Its registrations, services, files and record are gone.; Open Runners | Done, and the primary of Done. |
| No such runner.; The console did not answer. Close this and open the runner again. | A runner and a removal that are not known; a first read that failed. |
| Removing: step {k} of {n}; Removal stopped before step {k} of {n}; Removal failed at step {k} of {n}; Open | The one line of the runner page while a removal is on its way, with its link to the wizard. |
| removing {k}/{n}; removal stopped; removal failed | The status word of the Runners list. |

## Add runners count words (CRSP813, prototype LOOK365, owner D638)

The words of the runner count on Add runners step 1 (`apps/controller-console/src/screens/runners/fitWords.ts`). `{room}`, `{size}`, `{machine}`, `{memory}`, `{cpus}`, `{recommended}` and `{reason}` come from the controller's answer to `getMachineRunnerFit`; the page asks for the size the person chose, `medium` first (OPS143).

| Word | Where |
| --- | --- |
| Size | Label of the size field of step 1 (OPS143 D5). Help: How much of the machine each runner holds. The choices are the size words of the runner model: Small: up to 2 CPUs, 4 GB, Medium: up to 4 CPUs, 8 GB, Large: up to 8 CPUs, 16 GB (`SIZE_WORD`). |
| Runners to add | Label of the count for a persistent runner. Help: Each runner runs one job at a time. |
| Most at once | Label of the count for an ephemeral runner (help in the words of Runners above). |
| Room for {room} more {size} runners on {machine} ({memory} GiB and {cpus} CPUs each). Recommended: {recommended} — {reason}. | The line under the count. `runner` and `CPU` in the singular for 1. |
| (estimate until 24 h of measurements) | Added at the end of that line while the controller's basis is `measuring`. |
| {machine} has room for {room} more {size} runners; asked for {count}. | The error of the count above the room and the reason of the disabled Next; the controller's own refusal (409 `runners_do_not_fit`) says the same, with `runner` in the singular for 1. |
| No room for another runner on this machine. | The reason of the disabled Next when nothing more fits. |
| {machine} has no room for another {size} runner: it is short of {memory, CPUs, memory and CPUs, or memory in the Docker VM}. To make room: {what frees room, in the controller's words, with `;` and `or`}. | The note when nothing fits; the count is disabled. |
| Pool configuration | The button of that note; opens Pool configuration. |
| Room not known yet. | The line when the machine's budget is not known: no limit is checked. |

## LOOK357 Pool configuration tabs and install notices

Pool configuration is one page with a tab row (`/pool/configuration`, `/pool/configuration/github`, `/pool/configuration/images`, `/pool/configuration/cloud`). Shared services is gone (words retired: Shared services, Back to Shared services, Open Shared services).

| Word | Where |
|---|---|
| Pool configuration; Where the jobs of your repositories run. | Title and lead of the page, above every tab. |
| Pool configuration sections | The name of the tab row for a screen reader. |
| Pool; GitHub App; Images; Cloud connectors | The four tabs. |
| The crsp App, whether its webhooks deliver, and who may sign in. | The lead of the GitHub App tab (one text line, muted); its panes are open, with no second tab row. |
| GitHub saved the App installation. The list below is read again. Tick the repositories you want and press Turn on. | The notice at the top of the Repositories page after an install (it moved from the old More section). |
| GitHub sent the install request to an owner of the account. The repositories show here when they approve it. | The notice at the top of the Repositories page after an install request. |

## Controller PC and agent installer words (LOOK386)

The words of D681 (the controller's own PC leaves and rejoins the pool) and D682 (agent installers show as a notice). Code: `apps/controller-console/src/screens/machines/MachineActions.tsx`, `screens/crsp/setup/machines/MachinesPage.tsx`, `screens/settings/installerStatus.tsx`.

| Word | Where |
| --- | --- |
| Add this PC to the pool | The secondary button of the Setup > Machines bar while the controller's own PC is out of the pool; opens Add a machine on its Add this PC choice. |
| The controller keeps running on this PC. Add this PC puts it back in the pool. | The last line of the Remove question of the controller's own PC. |
| Agent installers are missing for {systems}. A new machine of that system cannot download its installer yet. | The notice on Setup > Machines and Add a machine while an installer is missing; {systems} is each missing system and CPU, for example Windows amd64. |
| Import the agent installers | The link of that notice; opens Settings > Updates > Agent installers > Import. |
| {system} stored, {system} missing | The value of the row Agent installers in Settings: one entry per system and CPU, for example Linux amd64 stored, Windows amd64 missing. |
| No installer listed yet | The value of that row while the controller lists no installer. |
| Not read yet | The value of that row when the controller did not answer. |

## Runner model words (CRSP820)

The words of the runner model (runners R5.219 to R5.223, scheduling R5.112 to R5.115, machines R5.96 to R5.98, github-integration R5.129, R5.130, web-console R5.201 to R5.206, doctor R5.72; owner decisions D87 to D110, D646 to D661, D678 to D680, D683 to D695; UX-123 to UX-125). Not built: the console takes them in the runner model's code release. `{system}` is Linux, Windows or macOS; `{size}` is Small, Medium or Large.

| Word | Where |
| --- | --- |
| Linux jobs run in a fresh container each time. | The system line for Linux (UX-123): Add runners, the machine page Overview, Done of Add a machine. |
| Windows jobs run on a kept runner, cleaned between jobs. | The system line for Windows. The same for macOS with its name. |
| Linux jobs: a fresh container each time, up to {n} at once. | The machine page Overview, one line per system (machines R5.97). Windows and macOS: *Windows jobs: a kept runner, cleaned between jobs.* |
| Linux jobs: off. Turn on containers in Settings. | The same place when the machine has Docker and the container backend is off. |
| Fresh container | The Type value of a container made for one job (runners R5.151). |
| Kept runner | The Type value of a runner that stays between jobs (runners R5.151). |
| Run Linux jobs in fresh containers on this machine? | The container question of Add a machine (machines R5.96). Answers: Yes (recommended), No. |
| Linux jobs will not run on this machine. | The line under No. |
| Linux jobs in fresh containers | The setting on the machine page Settings tab, with Turn on / Turn off. |
| CI budget | The label of the machine's budget (UX-125). Fields: CPUs, GB. |
| CI may use up to {cpus} CPUs and {gb} GB. | The line of the CI budget on the machine page and in the Pool size words. |
| Recommended from this machine's use | The help of the recommendation, with the button Use the recommendation. |
| Measuring this machine: CI uses {cpus} CPUs and {gb} GB until 24 h of measurements. | The note while the basis is measuring (machines R5.71). |
| Up to {n} CPUs of jobs at once: {cpus} CPUs, CPU shared 1.5 times | The CPU sharing line when the basis is measured (scheduling R5.113). |
| CPUs must be a whole number from 1 to {cores}. GB must be from 4 to {memory}, in steps of 0.5. | Mistakes on Save of the CI budget. |
| Small (2 CPU, 4 GB) | Size. Also Medium (4 CPU, 8 GB) and Large (8 CPU, 16 GB). There is no XL. |
| Memory | The Machines list filter that was Size (D661). |
| Pool | The first Setup tab, which was Pool configuration (LOOK374). |
| Overview, Runners, Settings, Disks, Events, Actions, Issues | The machine page tabs in this order (D680, D685, D694); the tab row is named {machine} sections. Issues shows the problem mark and the count above 0. |
| {n} issues need a look | The Overview line that opens the Issues tab (D694); *1 issue needs a look*. |
| See every time it took no jobs | The link under the uptime cards on Overview; opens Events (D686). |
| When, What, Lasted, Why/Who | The Events columns (D686). |
| Nothing happened on this machine yet. | The empty Events tab. |
| Restart the agent | The Actions tab row that opens the machine restart wizard (D695); was Restart the crsp service. |
| The controller keeps running. Add this PC brings the agent back. | The line of the Actions tab on the controller's PC (D695). |
| Where jobs run | The Settings section of the backends by job system (D689): Linux jobs, Windows jobs, macOS jobs. |
| Kept runner, Hyper-V VM, macOS VM, WSL 2 (where Docker runs) | The values of Where jobs run; Linux jobs show the engine name (Docker, Podman, nerdctl). |
| Linux jobs run here in a fresh container each time; add runners only for Windows or macOS. | The empty state of the machine page Runners tab. |
| Linux jobs run on {machine} too, in a fresh container each time. | The System step of Add runners, one line per machine that runs Linux containers (D678). |
| Linux jobs run in a fresh container each time; turn on containers on a machine. | The same step when no machine runs Linux containers. |
| {machine} runs Linux jobs only; they need no runner. | The reason of a greyed Linux-only machine in the Machine step of Add runners (D678). |
| AWS rents a Mac only as a whole host, paid for at least 24 hours. | The reason of greyed macOS on an AWS machine (D679). |
| Linux jobs run in fresh containers; turn on Keep caches between jobs on a private repository for a kept Linux runner. | The refusal of a Linux runner plan. |
| Keep caches between jobs | The setting of a private repository (runners R5.221), with Turn on / Turn off. Help: Linux jobs use kept runners, so tools and caches stay between jobs. The kept runners serve every pool repository that turns this on. |
| Private repositories only | The reason of the greyed Keep caches between jobs on a public repository. |
| CRSP adds kept Linux runners on {machine}. | The line before Turn on, when no kept Linux runner exists yet. |
| Weight | The repository field (1 to 10, default 1). Help: A repository of weight 2 gets two turns for each turn of a repository of weight 1. |
| Recycle kept runners after | The machine Settings row, with the fields jobs (0 to 10 000) and days (0 to 90). Help: 0 turns that limit off. A runner is drained and registered again from clean; a running job is never cut. |
| Recycles after {n} more jobs or on {date} | The runner page line of a kept runner. |
| This job asks for {size}; no {system} machine can hold it. | The too-large line (scheduling R5.114, web-console R5.203). Actions: Open Machines, Run on GitHub-hosted. |
| Run {size} {system} jobs on GitHub-hosted? | The question card of Run on GitHub-hosted for a size. Line: GitHub may bill the minutes these jobs use. |
| Add 1 kept {system} runner on {machine} | A proposal row at the Review of Turn on the pool (component 151; {n} kept runners for more). |
| Run {system} jobs on GitHub-hosted | A proposal row for a system no machine runs, or a public repository's Windows and macOS jobs. |
| Add a machine for {system} jobs | A proposal row for a system no machine runs. |
| Run {size} {system} jobs on GitHub-hosted | A proposal row for a too-large need. |
| Apply | The one primary of that Review (busy word: Applying). |
| The pool is turned off for {repository}. | Wait reason `repository_off` (scheduling R5.115). Action: Open the repository. |
| No machine runs {system} jobs. | Wait reason `no_machine`. Actions: Add a machine, Run on GitHub-hosted. |
| Public repositories do not run {system} jobs on kept runners. | Wait reason `public_not_kept`. Action: Run on GitHub-hosted. |
| Every {system} machine is offline. | Wait reason `machine_offline`. Action: Open Machines. |
| Every {system} machine is paused or in a maintenance window. | Wait reason `machine_paused`. Action: Open Machines. |
| No runner carries the labels {labels}. | Wait reason `no_runner`. Action: Add runners. |
| The CI budget of {machine} is in use: the job needs {cpus} CPUs and {gb} GB; {free_cpus} CPUs and {free_gb} GB are free. | Wait reason `budget_used`. Action: Open {machine}. |
| No room now: all job slots are busy; {n} jobs ahead. | Wait reason `no_room`. No action. |
| Waiting | The column of the Jobs queue that shows the one wait reason (web-console R5.205). |

## Settings home tabs, LOOK401 (owner D727, D728, D729)

Settings home is five tabs, like the machine page, the repository page and Settings > Look. The tab is in the address (`?tab=`); You is the page without it, so every old link to /settings still works. Each tab shows its groups as frames stacked in one column, each titled with its row count. The "Last change ... Open the audit log" line stays under the frames on every tab. A setting's page has the frame's trail "Settings > {setting}"; Settings goes back to the tab that holds the setting.

| Tab (label shows its row count) | Frames |
| --- | --- |
| You | You (Look, Stay signed in) |
| Access | People and access (Users, Sign-in address, CLI tokens, Tray links); GitHub (GitHub App key, Webhooks) |
| Updates and notices | Updates (Update window, Agent installers); Notices (Notices) |
| Data | Data and history (Keep job history, Log retention, Backups, Config export, Audit log) |
| Network and jobs | Network (Network ports, Metrics; Scan the local network when the console has it); Jobs (Defaults for new machines, Cloud overflow) |

| Where | Words |
| --- | --- |
| Tab row label | "Settings sections" |
| Tab labels | "You 2", "Access 6", "Updates and notices 3", "Data 5", "Network and jobs 4" |
| Defaults for new machines | The Budgets row is renamed. Row value: "Job slots {n}, longest wait {n} min; each machine's Overview can change it". Page lead: "Used when a machine is added: how many jobs run at once and the longest a job waits for a slot. Each machine's Overview overrides it." After Save: "Applies to machines added after you save; a machine keeps its own on its Overview." Pane title "Defaults for new machines"; its line: "crsp uses these when a machine is added. Each machine's Overview overrides them for that machine. A machine that already joined keeps its own, so no runner restarts and no running job is waited for." |
| Cloud overflow | An Open row: it opens Pool > Configuration > Cloud. The old /settings/cloud address goes there. |
| Stay signed in | "1 hour", "2 hours" (singular for one). |
| Help, Settings topic | Intro "Settings has five tabs. Each setting has its own page. Press its name to change it there." One heading per tab; under it each group's name in bold and its settings, one line each. |


## Place tab that is Off, LOOK447

The tab of a place that is off in Where jobs run (*GitHub-hosted runners*, *AWS*) has its label struck through and the word *Off* after it (owner 21 Dec).

The tab of a place that is Off opens and starts with that place's On switch (LOOK497, owner 22 Dec): the line under it is *GitHub-hosted runners are off, so no job goes to them. Turn them on here, or in Where jobs run.* or *AWS is off, so no job goes to it. It is turned on here, or in Where jobs run.* The AWS switch cannot be pressed to On and says *This controller cannot start AWS machines.* (the same sentence as the Add a machine row). Save in Where jobs run that finds a place on without its label says *Nothing was saved. Fix the field marked below.* and, for the place, *AWS needs a label while it is on.* or *Other runners by label need a label while they are on.*; the field is marked and has the cursor. A system no machine offers that still fails: *Jobs for a system no machine offers still fail, so turning a place on changes nothing for them.* with the button *Send them to the places at once*.

## Pool settings, LOOK428

Page title *Pool*; tab row *Pool sections*; tabs *Pool*, *GitHub App*, *Images*, *Where jobs run*, *GitHub-hosted runners*, *Cloud connectors*. Pool pane: *Rename* (row menu), *Rename the pool*. Line under the pane: *crsp sets the timeout of each job, the order of the queue and the clean-up of each runner by itself, and shows its reason where it matters.* Where jobs run and GitHub-hosted runners: the words of `whereWords.ts` (lead *Your machines first, for $0. When they can't take a job, crsp sends it on by itself to the cheapest place that is on and has money left.*; *Places, in order*; *Always first*; *Most money a month*; *GitHub-hosted runners are off, and no money is spent there...*). Images: *N of M images up to date. crsp keeps images and caches in X of the controller's disk and removes the least used first.*; row menu *More*: *Clean up unused images*, *Wipe this image*.

## Doctor, Runners and Look words (LOOK427, port of LOOK410 and LOOK415)

| Where | Words |
|---|---|
| Doctor, count of issues (D756) | "N to fix" counts the red issues only; the warnings follow as "1 warning" or "N warnings" on the title line and in the live sentence ("2 to fix, 1 warning, 5 pass"); the To fix pane count is the red count |
| Runners list, Kind column (D754, D757) | Header Kind; values Fresh, Persistent, Persistent (keeps caches) (only a Linux runner placed for Keep caches); the isolation word is the hover text |
| Look, Display, Motion (D793) | Row label Motion; choices On, Off, Follow system; On is the default |
## Add a machine scanning words (LOOK389)

One source in the code (`SCAN_WORDS` in `screens/machines/scanWords.ts`).

| Where | Words |
|---|---|
| Step name | Scanning (after Where, Local machine only) |
| Guide | crsp looks for computers on your network that it can run on. Nothing is installed yet. |
| Permission line (Needs you) | crsp may scan your network for machines to add. It does not until you allow it. Buttons: Allow scanning (busy: Saving) · Open the setting |
| Firewall line (Needs you, only when the controller says so) | Windows may block the scan. In Windows Security, allow crsp through the firewall and turn on network discovery, then press Rescan. Button: Rescan |
| Progress | Scanning your network: {done} of {total} addresses, {n} machines found (1 machine found) · Done: Scanned {total} addresses, {n} machines found. |
| Table | Caption Machines found on your network. Columns Name · Address · System ({system} {arch}) · How it can join. Row buttons Pick (then Picked) and Ignore, side by side; a machine already in the pool has no button: Already in the pool as plain text |
| How it can join | SSH is open · Windows remote access is open (crsp does not use it) · No remote sign-in: open a link on that computer |
| Skipped | {n} other devices were skipped. They are phones, printers, TVs and the like, and crsp cannot run on them. (1 other device was skipped. It is a phone, printer, TV or the like, and crsp cannot run on it.) |
| Empty | No machine on your network can run crsp yet. Check that the machine is on and on this network, then press Rescan. |
| Other ways | Or add it another way: Not listed? Open a link on that computer (You name the machine and pick its system. Then you open a short link on it.) · This PC (The PC the controller runs on joins by itself.) |
| Next, locked | Pick a machine from the list, or one of the other choices. |
| Failed | Could not scan the network. {reason} |
| Setting (Settings, System) | Name Scan the local network. Why: Lets the controller look for computers on your network when you add a machine. When you choose: Add a machine lists the compatible machines it finds. Nothing is installed by a scan. Check: Scan the local network for machines to add (help: The controller sends a short question to each address on your network and lists the computers crsp can run on. Off until you allow it.) Value in the list: On · Off, not allowed yet |

## Add a machine Find tabs words (CRSP825, LOOK507)

One source in the code (`SCAN_WORDS` in `screens/machines/scanWords.ts`). A reason is about how a machine is deployed, never about the service on it: Plex, Home Assistant, DNS and media are never a reason.

| Where | Words |
|---|---|
| Tabs (shared Tabs part, label Machines found) | Can join {n} · Found but not valid {n} |
| Can join, hint | Machines that crsp cannot use are on the Found but not valid tab, each with the reason. |
| Can join, empty | Nothing you can use yet. See Found but not valid. |
| Found but not valid, table | Caption Machines found that crsp cannot use. Columns Name · Address · System · Why not. Each Why not reads {reason} crsp saw: {what crsp saw}. No Pick, no Ignore, no override |
| Found but not valid, empty | Nothing was ruled out. |
| Reason, Proxmox host | This is a Proxmox host. crsp runs in a VM on it, not on the host. (crsp saw: web page on port 8006.) |
| Reason, router or access point | This is a router or access point. It is not a computer for CI jobs. (crsp saw: the address is the network gateway · it answers as an internet gateway device (UPnP) · it answers as a Wi-Fi access point (UPnP) · a router web page · a network-equipment maker on its network card) |
| Reason, already in the pool | This machine is already in your pool. (crsp saw: same name and system as a machine in Machines.) |
| Reason, container (read after sign-in) | This is a container, not a machine. crsp needs a full machine or VM. (crsp saw: machine type: lxc, read after you signed in.) |
| Sign-in stop, container | {address} is a container, not a machine. crsp needs a full machine or VM. Nothing was installed. Go back to Find: it is now on Found but not valid. |
| Another way (table under the tabs) | Caption Another way; the AWS machine row (Your AWS account · Linux or Windows · crsp starts an EC2 instance for you), its Pick off with: This controller cannot start AWS machines. |
| Retired | The Already in the pool and Not on the host row texts (the Pick column of the list no longer holds a machine that cannot join) |

## Add a machine join words (LOOK390)

One source in the code (`JOIN_WORDS` in `screens/machines/joinWords.ts`; the scan words added here are in `SCAN_WORDS`).

| Where | Words |
|---|---|
| Steps (Local machine, not This PC) | Where · Scanning · Sign in (SSH) or Open on that computer (no remote sign-in) · Review · Joining · Get ready · Check · Done. This PC: Where · Scanning · Joining · Done. Cloud machine unchanged |
| Scan source line | Scanned by the controller · Scanned by {machine} on {network} |
| No pool machine on the network | No pool machine is on {network} yet, and the controller cannot see it. Type an address, or open a link on that computer. (Only Type an address and Open on that computer are offered.) |
| Range (folded: Scan another range) | Label Range to scan. Help: A private range such as 192.168.2.0/24. Private means 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16. At most 1,024 addresses. Button Scan this range (busy: Scanning) |
| Range refused | {range} is not a private range. crsp scans only 10.0.0.0/8, 172.16.0.0/12 and 192.168.0.0/16, never the internet. · {range} has {n} addresses. crsp scans at most 1,024 at a time, so use /22 or a smaller range. · Write the range like 192.168.2.0/24: an address, a slash and a size. · Type a range first. |
| Type an address | Choice Type an address (One machine, by its address. crsp looks at that address only.), field Address, button Look at this address (busy: Looking). Refused: {a} is not a private address. crsp looks only at 10.x.x.x, 172.16.x.x to 172.31.x.x and 192.168.x.x. · Nothing answered at {a}. Check the address and that the machine is on. · Write the address like 192.168.1.40: four numbers with dots. Next, locked: Look at the address first, then pick the machine it finds. |
| Ignore | Row button Ignore. Fold: {n} ignored, table Machines you ignored, row button Undo |
| Settings, Scan the local network | Ignored machines: table Name, Address, System, row button Remove; help Add a machine does not list these. Remove one to see it again.; none: No machine is ignored. Add a machine lists every machine it finds. |
| Settings, Look tabs (compare 112) | Tab row label Look sections; tabs Layout, Colour scheme, Display; the Look row value reads Layout · Colour scheme name · mode, for example Terminal · Dracula · dark |
| Settings, Budgets, Defaults for new machines (compare 112) | No memory or CPU share fields. Line: A new machine's CI budget is set on its own page, in CPUs and GB. Until crsp has measured the machine's own use for 24 hours, new jobs keep to 2 CPUs and 4 GB. Pointer: Each machine's Overview |
| Sign in guide | Sign in once so crsp can install its agent. Nothing is installed yet. |
| Sign in fields (LOOK391) | Pane Sign in over SSH. Sign in with: User and password / Key file first; then User (An account on the machine that may use sudo (an administrator on Windows).) and Password of {user} (Password of this user while no user is typed; Kept in memory for this join only, used for sudo too, never stored.) side by side, or User then Key file (Paste the content of the private key file. crsp uses it once for this join and never keeps it.); Sudo asks for a different password under the password, then Sudo password (Only for this join. Never stored or logged.); then Host (The address of the machine. It is filled in from the scan.) and SSH port (22 unless the machine uses another port.) in one row. The user field has autocomplete username and the password field current-password. |
| Host key (LOOK391, no dialog) | Review shows crsp checked that this is the same computer it found (host key unchanged). A changed key stops Review with a problem: {name} answers with a different host key than when it was found. It may be another computer, or it was reinstalled. Nothing was sent to it. The one primary is Rescan (busy: Scanning). The password is never sent. |
| Open guide | This machine has no remote sign-in. You open a short link on it. Nothing is installed yet. |
| Open step | Open a short link on {name}. The page there gives you the installer; you run it and approve the administrator prompt once. Fields Machine name (The name the machine will have in the pool. The page on it shows this name.) and System, only for a machine that is not listed. Fold Other ways: Sign in over SSH (when SSH is open) · Open on that computer · Copy a command · Installer file |
| Review | Facts Machine · System · Installer (crsp agent {version} for {system} {arch}) · How it joins · Runner types · Controller fingerprint; pane What crsp does with admin rights (one line each); Nothing stays on {name} but the crsp agent. Then Nothing has changed yet. Primary: Connect and install · Make the link · Get the command · Download the installer |
| Open, waiting | Guide: crsp waits for the link to be opened on the machine and for its agent to join. Four numbered steps (open the link, download and run the installer, approve the administrator prompt once, wait). Pane Link to open on the machine (the link, Copy; the prototype adds Preview the page on that computer), pane QR code, facts Waiting for the machine · Link works for (time) · Controller fingerprint (SHA256 A4F2 91CC 07BE) and: The installer checks this fingerprint. The same short form shows on the page you open on the machine, so you can compare them. |
| The page the link opens (/add/{code}) | Title Add {name} to the {controller} pool. This page needs no sign-in. It gives you the installer for this computer. This computer looks like {system}. Pane What the installer does (Installer, Size, Controller fingerprint), The installer checks the controller's fingerprint {fp}. It is the same one the wizard shows. Button Download {file}. After: {file} is saved. Run it and approve the administrator prompt once. The controller page moves on by itself. Another system (If the page read this computer wrongly, pick the right installer.) The certificate note: Your browser may warn that this address has no trusted certificate. That is expected here: it is the controller on your own network. Go on once. Expired: This link has expired. Make a new one in Add a machine on the controller. |
| Get ready guide | crsp sets up what the runners need on the machine. It never restarts the machine by itself. |
| Get ready | {name} needs a little setup before its runners can work. Table of what the runners need, each Ready · Missing · Installing · Needs a restart. Primary Install for me (busy: Installing); button Not now. Nothing to set up: Nothing to set up on {name}. Everything its runners need is there. Not now: Not set up. {name} joined the pool, but its runners may not work until the setup is done. |
| Restart | {name} must restart to finish. crsp never restarts it by itself. {who} is signed in on it. A restart closes what they have open. Primary Restart now (busy: Restarting); button Later. Restarting: Restarting {name}. This page goes on by itself when it is back. Later: Restart {name} when it suits you. Its Linux containers work only after that. Primary Finish |
| Check guide | crsp proves the machine works: a self-test, then one real job from GitHub. |
| Check | crsp ran a short self-test on the machine. Then GitHub runs one real job on it. Rows The agent is connected · A runner is registered with GitHub · A tiny job ran on the machine · A real GitHub job ran on the machine. crsp ran its check workflow in {repository}. The job goes to the new machine only. Button Open the job. Failed: The check did not pass. {reason} Primary Check again (busy: Checking) |
| Done | {name} joined the pool and passed its check. Stopped after the join: Stopped. The machine joined the pool. Its setup was left as it is. |
| Add runners, LOOK392 | The machine is shown as a fact with Change on the later steps. Linux-only machine: Linux jobs need no runners here: each job starts in a fresh container. Nothing to add. Link Open the machine (in the pick: Open {name}). Next disabled: Pick a machine that runs Windows or macOS. No room: No room for a {size} runner on {name}. Choose a smaller size, or make room on the machine. At the smallest size: No room for another runner on {name}. Make room on the machine first: remove a runner or give the pool a larger budget. |

## Add a machine words, LOOK391

| Where | Words |
|---|---|
| Review, container question (D711) | Run Linux jobs in fresh containers on this machine? Yes, a fresh container for each job (recommended) · No, keep a Linux runner on the machine (Windows: No, this machine runs only Windows jobs). With No on Linux: Install Docker too, for jobs that use containers (on by default). The admin-rights list follows the answer: Install Docker Engine from download.docker.com, if it is not there. Get ready does this after the join. (Windows: Install WSL 2 and Docker Engine in it, if they are not there. Get ready does this after the join.) The Runner types row says A Linux runner on the machine with No. |
| Get ready, per item | Pane titled with the item (Docker engine, WSL 2, Docker in WSL 2, Linux runner). Line: {what and from where}. Version {version}. Steps with Done, {n} s · Running, {n} s ({done} of {total} MB) · Waiting · Failed after {n} s. Docker on Linux: Add Docker's package source · Download · Install the packages · Start the service · Let the runner user use Docker · Test: run a small container. WSL 2: Turn on WSL · Install the Linux kernel update. Docker in WSL 2: Install Docker Engine in WSL 2 · Test: run a small container. Linux runner: Register the Linux runner. |
| Get ready, progress | The bar is the steps done of all the steps, the download by its bytes, never full before the end. {n} s so far, about {m} min left. Fold Show the output (the last lines of the install output, monospace, scrolls inside its box). Primary Install for me (busy: Installing…). |
| Get ready, failure | Stopped at "{step}". {reason in plain words} Button Try again (also the primary). |
| Get ready, nothing to install | Nothing needs installing on {name}. Everything its jobs need is there. |
| Busy button | A busy button is locked and its glyph is ◐, not a play arrow. |
| Done, the machine | The facts are the machine just added: Name, System, CPU, Memory, Set up by crsp ({what}, installed by crsp), Backends found. Done never raises a software or job-system message. |
| Done, Linux | Fresh containers: Linux jobs can run on {name} now: each starts in a fresh container. There is nothing else to set up. Kept runner: 1 Linux runner is ready on {name}. Buttons: Open the machine (primary), Add another machine. |
| Done, Windows or macOS | Buttons: Set up runners (opens Add runners with this machine chosen), Open the machine. |
| Machine page, more than one job system | crsp uses {name} for these jobs. It is the one Get ready set up. |

## Add a machine, one list and facts only (LOOK417, owner D780, D781, D801)

| Where | Words |
|---|---|
| Steps (always six for a machine on the network) | Find · Sign in (or Open on that computer) · Joining · Get ready · Check · Done. An AWS machine: Find · System · Config · Review · Joining · Done. |
| Find, lead | "Pick the machine to add. crsp looks for computers on your network that it can run on. Nothing is installed yet." · table "Machines you can add" with This PC first (only while it is not in the pool) and AWS machine last |
| Find, rows | This PC: "This computer" · "Joins by itself, no sign-in needed" · button "Add this PC" · AWS machine: "Your AWS account" · "crsp starts an EC2 instance for you" · "Linux or Windows" |
| Find, Proxmox | Host: "Proxmox host: crsp runs in its containers or VMs, not on the host" · container: "Proxmox container. SSH is open" · VM: "Proxmox VM. No remote sign-in: open a link on that computer" |
| Find, Mac with Remote Login off | "Turn on Remote Login in System Settings > General > Sharing. Then press Rescan, or open a link on it" |
| Sign in, facts under the fields | Machine · System · Runs · How it joins · "What crsp does with admin rights" (list) · "Nothing stays on {machine} but the crsp agent." Runs: "Windows jobs; Linux jobs in fresh containers (WSL 2)" · "macOS jobs in Tart VMs, 2 at a time" · "Linux jobs in fresh containers" |
| Sign in, user help on a Proxmox container | "An account on the machine that may use sudo. On a Proxmox container this is usually root." |
| Get ready, Proxmox container | item "Docker can run in this container" · "Turn on Nesting and keyctl for this container in Proxmox (Options > Features), then press Check again." · button Check again |
| Get ready, Proxmox VM | item "Windows can run virtual machines here" · "Set the VM's processor type to host in Proxmox (Hardware > Processors), restart the VM, then press Check again." · button Check again |
| Done | Name · System · CPU · Memory · Set by crsp · Runs · "Share for CI": "{n} CPUs and {n} GB. An estimate until 24 hours of use. You change the share on the machine page." |
## Turn on, Review and Done (LOOK441, port T13; D779, D781, D800, D805, D807, D808)

The words of the console's Turn on: Review, Apply and Done. Taken from the prototype as polished in R4.8 (LOOK426). Sections below are the prototype's own, in order.

### Turn on, one story (LOOK418)

| Where | Words |
|---|---|
| Review, Pull requests | pane "Pull requests" · "Turn on opens one pull request per repository. It changes only the runs-on lines to crsp labels. You merge it on GitHub; crsp never merges." · row "{repo}: Changes {n} runs-on lines to crsp's labels" |
| Review, Public repositories | pane "Public repositories" · "This repository is public. crsp changes one organization setting so the runner group of the pool can serve public repositories. Pull requests from forks run on GitHub-hosted runners, never on your machines." |
| Review, Secrets | pane "Secrets" · "{repo} uses {names}. They stay in GitHub: each job gets them when it starts, in its own fresh container or VM, and they are gone when it ends. crsp never reads or stores them." (no line for a repository that reads none) |
| Review, jobs | "A fresh container for each job, on {machine}" (no sizes, no "up to n at once") · pane "What these jobs need" for a Mac with Xcode, the Android SDK, KVM and signing |
| Done, Pull requests | columns Repository, Pull request, State · "Opened: merge it on GitHub" · "Merged" · "Open on GitHub" |
| Done, First job | pane "First job" · "Run a small test job on the pool now, to see it work. Nothing else is needed." · button "Run a test job now" (busy: "Starting the test job") · states Queued, Running, Passed · "On {machine}" · "Waiting for a machine" · "Open in Pool" |
| Repository, one sentence | "1 thing needs you: {what}." / "{n} things need you: {what} and {n-1} more." · button Fix · "Pull request #{n} is open: merge it on GitHub so its jobs reach crsp." · "Pull request #{n} merged" |
| Policy tab | pane "How jobs run" (facts) · "Fair share" rows with the row menu Override and the items "Override parallel jobs" and "Override priority" · "Pull requests from forks run on GitHub-hosted runners, never on your machines." · "Secrets stay in GitHub. Each job receives them when it starts, and they are gone when it ends." |

## Turn on, Review and Done, LOOK422 words
- Review has no question. One table, a row for each repository: "Linux, 3 jobs: a fresh container for each job, on docker-lxc; macOS, 2 jobs: a runner on Mac mini (new), set up and sized by crsp". A job no machine can take reads "stays on GitHub (no machine runs macOS yet)" or "(size large needs 8 CPUs and 16 GB, more than any machine here has)" with the link "Add a Mac", "Add a Windows machine" or "Add a bigger machine". GitHub-hosted is never recommended (D788); "Your answers" is gone.
- Review, below the table: "What these jobs need" (one row for each repository), "Pull requests" (one table: repository, "Changes 2 runs-on lines to crsp's labels"; "Each changes only the runs-on lines to crsp labels. The jobs above run on the pool once the pull requests are merged."), "Public repositories" ("linux-ci is public. crsp changes one organization setting so the runner group of the pool can serve it. Pull requests from forks run on GitHub-hosted runners, never on your machines."), and one "Secrets" sentence for all repositories ("desktop-installers uses A, B; build-server uses C. They stay in GitHub: each job gets them when it starts and they are gone when it ends. crsp never reads or stores them.").
- The button reads "Turn on 5 repositories". It never says it adds a runner (D781).
- Done, one tense for each fact: "The pool is on for 5 repositories." then "N jobs run on the pool now." for what is merged, and "4 pull requests are open. After they are merged, N jobs run on the pool." for what is not. A job that stays reads "N jobs keep their runs-on line and stay on GitHub: no machine can take them yet." Table state words: "runs on the pool", "runs after the merge", "stays on GitHub".
- Done, Pull requests: states "Open", "Merged", "Needs a review on GitHub". "Merge them for me" (D805) merges each open pull request crsp opened; the repository whose branch protection asks for a review stays open with "Open on GitHub". Its line: "Merge them on GitHub, or press the button: crsp merges each one. A repository that asks for a review stays open for you." The button leaves when nothing is left to merge.
- First job: "A small job of crsp's own runs on the pool now, so you see it work before the pull requests are merged." The job runs on the machine the plan picked for the repository.

## Add a machine, LOOK421 words
- Done, Set up by crsp: the names of what crsp installed, joined by a comma ("WSL 2, Docker Engine 27.x"). A Proxmox setting that crsp only checks is its own fact: "Checked: processor type host" (a VM) or "Checked: Nesting and keyctl are on" (a container).
- Sign in refused for root with a password (a Proxmox container): the problem line "Root sign-in with a password is off in this container." with the buttons "Use a key file" (switches to Key file) and "Open a link on it" (switches to the link way).
- The System column of a machine whose Linux containers run in WSL 2: "Windows, Linux containers".

## First run and Add a machine in the background, LOOK423 words
- Add machines in first run: the lead reads "Pick the other computers you want in the pool. Each one goes on joining while you add the next. You can add more any time in Setup > Machines." Above the wizard a table "Machines in the pool" lists every machine of the pool with the columns Machine, State and What is happening, and the line "Machines go on joining while you add the next one. A machine that needs you has its button in its row."
- State words: "Joining", "Needs you", "Ready". What is happening: "{machine} is joining the pool.", "Open {link} on {machine}.", "Installing on {machine}", "Restarting {machine}. This page goes on by itself when it is back.", "Checking {machine}", "{machine} is in the pool and passed its check.", "The link ran out before {machine} joined. Add it again.", "The join code ran out before {machine} joined. Add it again."
- A row that needs the person has its own button, the same words as the wizard: "Check again" (a Proxmox setting or a check that did not pass), "Restart now" ("{machine} must restart to finish. crsp never restarts it by itself."), "Try again" (an install that stopped). "Add another machine" is always there from the Joining step on, not only on a Done.
- No estimate of the time left until it is measured: the Joining step shows "Join code: Works once, for 15 minutes" and the link step "Link works for: 15 minutes, once"; the wizard's progress line has no "about N min left"; the setup line reads "{n} s so far."
- Turn on repositories opens as soon as one machine is Ready (This PC counts from step 1, D807). "That is all my computers" stays and closes Add machines; it no longer gates Turn on. Once a repository is on, the machines still joining stay in the first-run step as the same table.
- Proxmox guests in the Find list name their setting before Pick: "Proxmox container. SSH is open. In Proxmox: Options > Features, Nesting and keyctl." and "Proxmox VM. No remote sign-in: open a link on that computer. In Proxmox: Hardware > Processors, type host, then restart the VM." With two or more guests found, one line above the table: "Set these in Proxmox first, in one visit. Each guest below says its setting."
- Done's "Share for CI" reads the same words and numbers as the CI budget column of Setup > Machines ("2 of 4 CPUs, 7 of 8 GB. An estimate until 24 hours of use"). A Mac runs 2 Tart VMs at a time, so its slots read 2. Two guests on one Proxmox host say so in their CPU fact: "Intel N100, 4 cores, shared with win-vm on pve".
- A Mac's sign-in line reads "Over SSH on 192.168.1.33" until the user is typed, then "Over SSH as admin on 192.168.1.33".
- The Sign in step names the machine once: the Machine fact reads "192.168.1.159" when its name is its address, and "build-box, 192.168.1.20" when they differ (CRSP827).
- Copy a command, CRSP827: the field "Controller address" (help: "The address this PC has on the machine's network. The machine must reach it. Choosing another makes a new join code."); the fold "Paste it in three short steps instead" with the lead "Paste these one at a time. The first downloads the install script, the second checks its sha256, the third installs." and the blocks "Step 1: download", "Step 2: check the sha256", "Step 3: install"; the field "If the machine has no curl or wget" (help: "The command then says which line installs curl. Choosing another makes a new join code.") with the choices Debian or Ubuntu, Fedora or Red Hat, openSUSE and Alpine. The command itself says "install curl first: sudo apt-get install -y curl" (the line of the distro chosen) when neither exists.
## Turn on, Done and the first job, LOOK424 words
- A machine still joining: its rows read "starts when its machine is ready" in the table, and Done says one sentence for each machine: "2 jobs start when Mac mini (new) is ready." When the machine is Ready its runner is made and the rows turn to "runs after the merge" or "runs on the pool"; the page reads the table again by itself.
- A runner of a Ready machine shows at once in Setup > Machines and on the Runners card; crsp sets it up and sizes it, nobody adds it.
- A job that needs KVM (the Android emulator) is placed only on a machine that has it: "A fresh container with KVM for each job, on win-vm". When no machine has it, one row: "Stays on GitHub (needs KVM, and no machine has it: turn on /dev/kvm for docker-lxc in Proxmox, or add a machine that has it)".
- "more than any Linux machine here has" (the system's own word, not "any machine").
- "N jobs keep their runs-on lines and stay on GitHub: no machine can take them yet." (one job: "1 job keeps its runs-on line and stays").
- The machine with no job now: "Mini-PC (this PC) has no job now: crsp uses it when the others are busy."
- First job lead, before the merge: "A small job of crsp's own runs on the pool now, so you see it work before the pull requests are merged." After the merge: "A small job of crsp's own runs on the pool now, so you see it work."
- Done order: the sentence, Pull requests (with "Merge them for me"), First job (with "Run a test job now"), then "Where the jobs run". The wizard's main button is the next action not done yet: "Merge them for me", then "Run a test job now", then "Open the overview"; "Open the overview" stays beside it until the last. No Back on Done in the first run.
- Test jobs that passed and the run a merged pull request starts count as runs: the overview's "Passed, last 24 h" shows them and the Runs list has them.

## LOOK426 (R4-2, R4-5; D808, D781)

- Turn on, a Linux row whose planned machine is still joining: "A fresh container for each job, on docker-lxc (on Mini-PC (this PC) until docker-lxc is ready)". Once the planned machine is Ready the row reads "A fresh container for each job, on docker-lxc".
- Done, one sentence for each machine that runs another's jobs meanwhile: "Mini-PC (this PC) runs 17 jobs until docker-lxc is ready, then they move there." (1 job: "runs 1 job ... then it moves there".) A machine that runs jobs meanwhile is not named as the spare.
- A KVM job is never placed on a machine without KVM: with no Ready KVM machine its row keeps "starts when <machine> is ready", or "Stays on GitHub (needs KVM ...)" when no machine has it.
- Machines list, "Jobs it runs": "macOS: 2 fresh Tart VMs" (a Mac), "Windows: spare, takes jobs when the others are busy" (a Windows machine with no runner yet).
- Machines list, "CI budget" of a guest on a shared host: "2 of 4 CPUs, 7 of 8 GB; shares pve's 4 cores with win-vm".


### LOOK425 words (first run and Add a machine, round 4 polish A)

- Add machines, a machine's row while its link waits: "Open <link> on <machine> now. Its setup takes about 5 minutes and goes on by itself. You can add the others and turn on repositories meanwhile." Its Next step button: "Copy link".
- First run, step 2 after Turn on while machines are not Ready: "2 machines need you." / "1 machine needs you." / "1 machine is still joining." (both parts together when both apply), then the line "In the pool: ..." naming only the Ready machines. When every machine is Ready the step reads the done line, "In the pool: ...".
- "That is all my computers" is gone: Turn on repositories opens from the first Ready machine and closes the step. Once a machine is handed to the table, Add a machine folds into the table: the step shows the table and "Add another machine".

## Add a machine, port words (LOOK439)

| Where | Words |
| --- | --- |
| Machines in the pool, win-vm row | "Open <link> on <name> now. Its setup takes about 5 minutes and goes on by itself. You can add the others and turn on repositories meanwhile." Its next step is the button "Copy link". |
| Machines in the pool, lead | "Machines go on joining while you add the next one. A machine that needs you has its button in its row." |
| Add a machine, after a hand-off | The wizard folds into the table. One button, "Add another machine", opens the next wizard; only one wizard is open at a time. |
| Add a machine, step name | The step after Get ready is named "Verify", not "Check": Check is a retired word, as in the Turn on wizard. |
| Add a machine, AWS machine row | The last row of the Find list: Name "AWS machine", Address "Your AWS account", System "Linux or Windows", How it can join "crsp starts an EC2 instance for you". Its button "Pick" is off, and its reason sits next to it: "This controller cannot start AWS machines." (until the controller can start one). |

## Repository page words, LOOK397 (owner D726)

| Where | Words |
|---|---|
| Tabs | Overview; Setup steps; Jobs; Image; Policy. The tab is in the address (`?tab=`). |
| Overview, Now | One sentence from the steps: "Not using crsp yet: its jobs run on GitHub." / "The pool is on, but crsp has not read the workflow files yet." / "{n} job(s) cannot start on crsp yet: ... wait for a runner." / "Some workflows still send their jobs to GitHub." / "crsp is trying this repository. Rollout step: {step}." / "crsp runs this repository's {Linux and Windows} jobs." Under it: "Next step: {step}." or "Nothing is left to do." The next step is one button. |
| Overview, Topics and Facts | Topics: one line each for Setup steps, Jobs, Image, Policy with Open. "{n} of {total} steps done. Next: {step}." "{n} jobs sized by crsp; {k} set by hand." "{profile} profile, {n} extra packages." "Every setting is at its default." / "{n} settings differ from the default: {names}." Facts: Jobs go to, Why, Variables, Last webhook delivery, Jobs are learned by. |
| Setup steps | "Do the steps in order. A step says what crsp does and what you do. A finished step stays here with its result." Steps: 1. Turn on the pool; 2. Check what the jobs need; 3. Switch to crsp runners; 4. Roll out step by step (optional). Status words: done, now, later, optional. A later step says "Finish the steps above first." Failing workflow file checks show under step 3 as "Workflow file checks to fix"; guardrails under step 4 as "Guardrails to pass before Live". |
| Jobs | Panes: Where jobs run; Job sizes ("crsp sizes each job by itself. Pick a size to override it; Automatic goes back to the size crsp finds."), one Size choice (Automatic, Light, Normal, Heavy) with a quiet line "{Size}, CPU {n}, memory {n}. {Set here. / Measured from past runs. / Guessed from the workflow file. / The default.}"; Copy line; "The cost table is the guess crsp starts from." Open the cost table; Job slots. |
| Image | Image profile (Default: Let crsp decide) with the services note only when it starts some; Extra packages (Default: none); one Save bar. |
| Policy | Panes: Which jobs and how many; Safety; For each job; Hosted fallback. Every setting shows "Default: {value}", one line of when to change it, and Use the default when it differs. |

## Repository page: Setup steps, Jobs, Image (LOOK411, D758 to D766)

| Where | Words |
| --- | --- |
| Setup steps, all done | First line: "Set up. Nothing to do." |
| A done step | One line, with its tip and a small "Show" link: "Pool on", "{n} jobs, all have a runner" ("1 job, it has a runner"), "runs-on reaches crsp". The scan line also has "See jobs". "Show" opens the detail: "The pool is on for this repository.", "Every job has a runner.", "Every runs-on line already reaches crsp. Nothing to change." |
| A step that needs the person | A box titled "2. Check what the jobs need" with its status word (now / later), one sentence, the "?" tip and its button. The box holds a table only of the jobs that have no runner, titled "Jobs without a runner". A later step is one line: "{step}. Finish the steps above first." |
| The "?" tip | The shared tip part. Pool: "crsp registers its runners with this repository and sets its runner variables. Press Turn on; a review shows every change before it is made." Scan: "crsp reads the workflow files and lists the runner each job asks for. Press Scan again after you change a workflow. Fix each row that is not ready: its next step is a button." Switch: "crsp opens one pull request that changes each routed runs-on line to its own runner label. Review and merge it on GitHub; crsp never merges." |
| Removed | The intro line ("Do the steps in order..."), the grey "crsp does X" lines, step 4 "Roll out step by step" and all its words (Observe, Shadow, Canary, Live, "Go to Observe", "Rollout is optional"), the "How jobs run" and "Job slots" boxes, the "Copy line" button, the segmented size buttons, the image profile picker, the Extra packages box, its note and Cancel / Save. |
| Jobs tab | Box "What the jobs need" (the needs table, with Scan again), then box "Job sizes". |
| Job sizes | Read only. Line: "{Size} · CPU {n}, memory {n} · {why}"; why is "set here", "measured from past runs", "guessed from the workflow file", "guessed from the workflow file, low confidence" or "the default"; a file size adds " · also in .crsp.yml: {Size}". Row menu button "Change size" with Automatic, Light, Normal, Heavy (the one in force reads "(now)"). Lead: "crsp sizes each job by itself. Change a size from the menu on its row only when crsp is wrong; Automatic goes back to the size crsp finds." |
| Image tab | Box "What the image holds" with the lead "crsp detects these from the repository. When a job fails for a missing tool, crsp adds the package and reruns the job once by itself." Columns Layer, Adds, Why (for example "Rust toolchain" / "rust-toolchain.toml", "Node 24" / ".nvmrc", "libssl-dev" / "added after build failed 16 Dec, rerun passed"). Box "History" (only when it has lines; columns When, What happened): "Added libssl-dev after build failed; rerun passed." The Overview line: "{n} layers, detected from the repository. Read only." |
| Doctor | A heal that failed: "crsp could not find the package for 'xyz: command not found' in build", button "Open the job log". Job slots advice: "its job limit held jobs back while slots were free", button "Review the change" (opens the Policy tab). |

### LOOK441 words (the Review folds its detail)

| Where | Words |
|---|---|
| Review, Pull requests | The pane keeps its lead; the table is one fold: "{n} pull requests change {m} runs-on lines: see each" (one: "1 pull request changes 2 runs-on lines: see each"). Opens the table with Repository and Pull request. |
| Review, What these jobs need | One fold: "{n} repositories have needs: see each" (one: "1 repository has needs: see each"). Opens the table with Repository and Needs. |
| Done, First job | A test job that did not pass reads "Failed" in the State column (beside Queued, Running, Passed). |
| Done, the sticky bar | While Merge them for me or Run a test job now runs, the bar says "Merging" or "Starting the test job". The pane of the action the bar presses does not draw the same button a second time. |

## Runner proposal words, LOOK461

Owner D821 and D822 (17 Dec). Prototype only. Replaces D781 ("crsp places and sizes the runners itself"): crsp SUGGESTS the runners, the person sees every line, changes it and approves; nothing is made before that. One source in the code: `PROPOSAL_WORDS` in `screens/runnermodel/words.ts`. Kind words stay Persistent and Ephemeral (D748, D757); never "kept" or "fresh". Sizes are Small, Medium, Large (the largest job one runner holds).

| Where | Words |
|---|---|
| Machine page, Runners tab | Pane "Runners crsp suggests" above the pane "Runners". Table columns System, How it runs, Kind, How many, Size per job, Why. A machine that has no runner yet reads (needs-you note): "crsp looked at {machine} and suggests these runners. Nothing is made until you press Make these runners." A machine with runners reads: "These are the runners made on this machine. Change a count or a size, then press Make these runners. Nothing changes before that." The pane "Runners" with none: "No runner is made on this machine yet." |
| How many | A drop-down: Off, then 1, 2, 3 (a runner on the machine) or "Up to 2 at once" (a container or a VM per job). Off switches that system off. |
| Size per job | "Small: 2 CPUs, 4 GB", "Medium: 4 CPUs, 8 GB", "Large: 8 CPUs, 16 GB". A size the share cannot hold is disabled: "The share holds {n} CPUs and {n} GB, fewer than this size needs." |
| How it runs | "On the machine" · "On the Mac" · "Container per job (WSL 2)" · "Container per job (Docker)" · "Container per job (Docker, colima)" · "Windows VM per job (KVM)" · "Tart VM per job" |
| Room line | "If every runner here ran a job at once, they would use {n} of the {n} CPUs and {n} of the {n} GB of your share." Over: "... would need {n} CPUs and {n} GB, more than your share holds ({n} CPUs, {n} GB). Jobs that do not fit wait for room." |
| Buttons | Make these runners (primary; busy "Making runner {i} of {n}", or "Making the changes" when only counts or sizes change) · Back to the suggestion (disabled, quiet: "The numbers are the suggestion already."; its label reads "This is crsp's suggestion" while the rows equal the suggestion) |
| Make disabled | "Choose at least one runner." (nothing made yet) · "Nothing has changed since the runners were made." · the admin reason |
| A line the machine cannot run | The row is grey, the count says "Not offered" and Why gives the reason: "macOS runs only on Apple computers." · "Linux needs WSL 2, and it is not installed on this PC." (link Install WSL 2) · "Linux needs WSL 2. WSL 2 is installed but not ready: {reason}" (link Turn on WSL) · "Docker is not installed." / "Docker is not installed on this Mac, so there are no Linux containers." (link Install Docker) · "Windows virtual machines need KVM, and this machine has none." · "crsp does not run Windows on ARM computers." · "Tart is not installed on this Mac." (link Install Tart) |
| Why, of a line that is offered | "About one runner for every 4 cores. {n} cores and {n} GB, share {n}% ({n} CPUs, {n} GB)." · "WSL 2 and Docker answer. Each Linux job gets its own container. {found}" · "Docker answers. Each Linux job gets its own container. {found}" · "Docker (colima) answers, so Linux jobs get their own container. {found}" · "KVM is on, so each Windows job gets its own virtual machine. {found}" · "KVM is there, but Windows virtual machines are not turned on for this machine. Turn it on here by choosing a count." · "Tart is installed. Each macOS job gets its own VM; an Apple limit allows 2 at a time." · "One persistent runner on the Mac itself, for jobs that need the real desktop or hardware." · "No container engine here, so Linux jobs run on persistent runners on the machine. {found}" · "A repository keeps its caches between jobs, so crsp suggests one persistent Linux runner beside the containers." · "Optional. A persistent Linux runner keeps caches between jobs; crsp suggests one only when a repository asks for it." |
| The share moved | A needs-you note under the lead: "crsp suggests {n} more {System} runner(s) because the share went from {a}% to {b}%." with Keep as is (busy "Keeping") and Make it (busy "Making it"). crsp never changes a runner by itself. |
| Add a machine | A step "Runners" between Check and Done. Guide: "Look at the runners crsp suggests for this machine, change what you want, then make them. Nothing is made before that." The step's own primary is Make these runners; Back to the suggestion sits in the body; no Stop while it makes. Reading: "Reading what crsp suggests". Joined list row: "{machine} waits for you to make its runners." Done fact "Runners made": "2 Windows persistent runners; Linux container per job (docker), up to 4 at once", or "No runner was made. Make them later on the machine's Runners tab." |

## Machines and runners fixes, LOOK498

Owner decision 22 Dec: a runner has one name everywhere, the name GitHub shows. Words only; no rule or token changed. Sources: `WAITING_WORDS` (`screens/runners/waiting.ts`), `PROPOSAL_WORDS` (`screens/runnermodel/words.ts`), `RUNNER_WORDS` (`screens/crsp/setup/runners/words.ts`).

| Where | Words |
|---|---|
| A runner GitHub has not seen yet (list, runner page, machine Runners tab) | State word *waiting for GitHub, {time}* (for example *waiting for GitHub, 2 min*). Runner page note: *Waiting for GitHub to see {runner}. It has waited {time}.* After 5 minutes the note says *GitHub has not seen {runner} after {time}. Remove it and make it again.* with the button *Remove*, and the Issues tabs list it. |
| Drain of a runner that is not online | Off with the reason *It is not online.* (the same reason as Pause) |
| Runners tab lead | Not yet made: *crsp looked at {machine} and suggests these runners. Nothing is made until you press {button}.* Made: *These are the runners made on this machine. Press {button} to make your changes. Nothing changes before that.* with {button} the real button (*Add 2 runners*, *Remove 1 runner*, *Turn on Linux containers*); with no change: *These are the runners made on this machine. Change a count or a size and the button in the title of this pane says what it will do. Nothing changes before you press it.* In the Add a machine step the button is *Make these runners*. |
| Runners tab pane title | *Runners crsp suggests* before runners are made; *Change the runners* after. |
| Button reason with no change | *Nothing has changed since the runners were made.* only when every runner is online; else *{n} runner is not online yet. Nothing else has changed.* / *{n} runners are not online yet. Nothing else has changed.* |
| How many, a count the share cannot hold at the chosen size | The choice is off and reads *{n}: your share holds {m} {Size} runners* (or *no {Size} runner fits your share*). |
| Runners page | One line under the tabs: *Runners are made on a machine.* and the link *Open Machines*. No Add button. |
| Machine Overview, container engine | *{machine} is not ready to run its runners: ...* names a container engine only when a Linux runner (or no runner yet) needs one. |
| Issues {n} | One count rule: Doctor findings about the machine or its runners, the machines and runners the controller flags that no finding names, and the components a machine lacks. A runner waiting for GitHub is not counted. |

## Where jobs run rows, LOOK445

Under *A system no machine offers*: the choice *Don't run: those jobs fail* / *Send them to the places at once* (words of `whereWords.ts`). Places table: *GitHub-hosted runners*, *AWS*, *Other runners by label*. A place that is on opens its own pane under the table, titled with its name: *Label*, *Price per minute (USD)*, *Most money a month*, *Runs Linux / Windows / macOS*; line of the AWS pane *Runners crsp keeps on AWS, which carry one label in the workflow. The label is needed while AWS is on.* Table *Where jobs go now*: *Repository*, *Jobs go to*, *Why*; empty line *Every job runs on your machines now.* GitHub-hosted runners, pane *Runner labels*: line *The label a job takes on GitHub-hosted runners. Leave it empty for the default.*, fields *Label for Linux*, *Label for Windows*, *Label for macOS*, defaults *ubuntu-latest*, *windows-latest*, *macos-latest*.
## First run words, LOOK416

Owner D802; D814 (This PC is not a step). The two consents asked once under Connect GitHub. One source in the code: `FIRST_RUN_WORDS` in `screens/setup/firstRunWords.ts`.

| Where | Words |
|---|---|
| First-run consents (one box, both on) | title "Before you connect" · "Use this PC for CI too" · "crsp uses part of this PC for CI. You can change the share on its page." · "Look for other computers on my network" · "crsp only looks. Nothing is installed on a computer until you pick it." |
| Connect GitHub, done | "GitHub is connected. Pick the repositories crsp may see on GitHub’s page. All is fine; you turn each one on here." · button "Go on" when the person is signed in already |
| Add machines, done | "A machine is in the pool." |
| Turn on a repository, done | "The pool is on for the repositories you picked." |

## First run checklist and guide bar, LOOK446

Owner #414; D812 (checklist and guide bar), D813 (GitHub's way back lands on Pool > Machines with Add a machine open), D814 (This PC is not a step). Replaces the journey line, the embedded Add a machine and Turn on wizards, the "This PC" line, the "Name the pool" step (D791) and "That is all my computers".

| Where | Words |
|---|---|
| Checklist, line | "Connect GitHub" · "Add machines" · "Turn on a repository" |
| Checklist, which step | "Step {n} of 3: {line}." · all done: "All 3 steps are done. Your pool is ready." |
| Checklist, locked line | "This waits for {the line before}." |
| Add machines, current | "Add the computers that run your jobs. This PC is in the list already, if you chose that." · primary "Add a machine" (opens Setup > Machines > Add a machine) · button "I only use this PC" (busy: "Saving") |
| Add machines, done | "A machine is in the pool." Done once one machine besides This PC is Ready, or after "I only use this PC". |
| Turn on a repository, current | "Pick the repository whose jobs crsp runs." · primary "Turn on a repository" (opens Setup > Repositories > Turn on). Opens once one machine is Ready (D807). |
| Not signed in | "Sign in with GitHub to go on." · "Sign in with GitHub" |
| Guide bar | "First run: step {n} of 3, {what}." · {what} = "connect GitHub", "add a machine", "turn on a repository", "turn on a repository, when a machine is Ready" · one button named for the page, none when the person is on that page, none while it waits for a Ready machine · link "Open the checklist". Not shown on /setup; gone when the first repository is on. |
## Job sizes tab and the off place Note, LOOK467 (console port of LOOK460 and LOOK447)

Owner D819 (17 Dec), #415, #416. Setup > Pool gets the tab *Job sizes* at `/pool/configuration/sizes`; the old *Sizes and backends* page is gone. It holds *Size classes* (columns Class, CPU, Memory, Good for; line *Preset: {preset}.*) and *Cost table*, both open, then *Demand*. Backends and Machines are not on it. The page title stays *Pool*.

| Where | Words |
|---|---|
| Tab names | Pool · GitHub App · Images · Job sizes · Where jobs run · GitHub-hosted runners · Cloud connectors |
| GitHub-hosted runners, place off | The page starts with the Note the On switch of the place and *GitHub-hosted runners are off, so no job goes to them. Turn them on here, or in Where jobs run.* (LOOK497). The tab is a normal tab. |

## Repository and runner page tabs, LOOK466 (owner D694, D816, D817, D818)

| Where | Words |
|---|---|
| Repository page, tabs | Overview; Jobs; Settings; About; Issues. Issues is last and its label has the count: "Issues 2" ("Issues 0" with none). There is no Activity tab. The row of tabs is named "Repository sections". The old tab names Setup steps, Image and Policy are not shown; their addresses open Overview, Settings and Settings. |
| Repository page, Issues | Pane "Repository issues". Empty: "This repository has no issue." |
| Repository page, Overview | The setup steps are on the Overview under the sentence of the state. A done step is one line with no "Show" fold. The one next step is the one button of the page: "Turn on the pool" is not repeated in the step list. |
| Runner page, tabs | Overview; Settings; About; Issues. Issues is last and its label has the count ("Issues 0" with none). An ephemeral runner has no Settings tab. The row of tabs is named "Runner sections". |
| Runner page, Issues | Pane "Runner issues". Empty: "This runner has no issue." |
| Runner page, facts | "System", "Runs as" (Persistent or Ephemeral), "Largest job", "State". The lead under the name: "{system}, persistent." or "{system}, ephemeral." |

## Machine page, one share and no Save (LOOK413, ported by LOOK430)

The Overview of one machine in Setup (owner D768 to D771; prototype). One source in the code (`MACHINE_ONE_WORDS` in `screens/runnermodel/words.ts`). The old Budget, Settings, Disks and Actions tabs, the Save bar, the keypad dialog and the `[wsl2]` snippet are gone.

| Where | Words |
|---|---|
| Title row menu | Actions · Restart the agent · Remove from pool (then "Remove {name}?") |
| Share, heading and two sliders (D824) | Share of this PC for CI · sliders "CPUs for jobs" (help: "The most CPUs all CI jobs on this PC may use together.", value "{n} of {total} CPUs") and "Memory for jobs" (help: "The most memory all CI jobs on this PC may use together.", value "{n} of {total} GB") · each saves when let go, as "Saved · CPUs for jobs: {n} of {total}" / "Saved · Memory for jobs: {n} of {total} GB" · the link "See what runs at once" opens the Runners tab · until the machine reports its CPUs and memory: "This machine has not told crsp its CPUs and memory yet. The sliders show when it does." |
| Share, jobs at once | Not said on Settings: how many jobs fit depends on the sizes of the jobs, and the Runners tab says it once (verdict and table of combinations). |
| WSL memory cap line | "WSL memory cap set to {n} GB; WSL restarts when the {n} running Linux job ends" · no Linux job running: "WSL memory cap set to {n} GB; WSL restarted, no Linux job was running" · applied: "WSL memory cap is {n} GB" · restarting: "Restarting WSL to set the memory cap to {n} GB." · failed (problem message): "The WSL memory cap was not set. {why}" (jobs end when the count is not 1; the line shows only when the machine reports a WSL cap) |
| Pause control (heading When it takes jobs, label This machine) | Take jobs: Takes jobs at any time, on battery too. · Pause until…: Takes no new job. The jobs that run finish. · Pause on battery: Takes jobs, and none while it runs on battery. · Pause until: In 1 hour / I resume it |
| Saved line (shared part Saved and Undo) | "Saved · {what}" with Undo, then "Undone · {what}": Share of this PC: {n}% · Take jobs · Pause on battery · Paused for 1 hour · Paused until you resume · {Setting}: {value} |
| Problem | Could not save. {error} Try again. |
| Disk | Disk · "{free} free of {total} ({pct})" · "crsp cleans old images and caches by itself when free space is low." · warning only when cleaning cannot help: "This disk is full in about {n} days and cleaning cannot free enough. Add disk space or remove files you no longer need." · Not reported yet |
| Found on this machine (read only) | WSL 2 · Docker · Podman · nerdctl · Tart · Windows jobs / macOS jobs / Linux jobs · "Version {v}" · Not installed · "{Version v, }installed, not used" · "Hyper-V off · crsp turns it on when Windows VM jobs start (one restart)" · "Run on persistent runners on this machine, cleaned between jobs" |
| Advanced (fold) | Advanced · "Override what crsp works out, and the few settings that rarely change" · "crsp works these out. Change one only when it is wrong for this machine." · columns Setting · Now · Change · rows Time to finish running jobs, Wait for the job-started hook, CPU cap while someone uses the PC, Free disk to keep · row menu Change with "Follow the share" |
| Events lines | "crsp set the WSL memory cap on {machine} to {n} GB (.wslconfig saved with a backup). WSL restarts when no Linux job runs." · "Cleaned {n} GB of old images on {machine}, because free space was low." · "{who} set the share of {machine} for CI to {n}% ({n} of {n} CPUs, {n} of {n} GB)" |

## Machine page, jobs panes (LOOK475)

The two Overview panes that the machine's jobs model feeds (owner D718, D721, D768; prototype LOOK394, LOOK395). One source in the code (`MODEL_WORDS` in `screens/runnermodel/words.ts`). The jobs line under the share slider is gone since the two sliders (D824, LOOK463): the Runners tab says the jobs at once.

| Where | Words |
|---|---|
| Overview, pane In use now | In use now · "{n} of {n} CPUs and {n} of {n} GB of the CI budget in use" · bar named "CI budget in use now" with the legend "Windows jobs (CPUs)" / "macOS jobs (CPUs)" / "Linux jobs (CPUs)" / "Free (CPUs)" · Waiting: "No job waits for room." or "{n} Linux job(s) (needs {n} CPUs)" · "One budget for all jobs. Nothing is reserved for a runner or a system: Windows jobs use the room Linux jobs leave, and the other way round." (one system: "One budget for all jobs. Nothing is reserved for a runner.") |
| Overview, pane Jobs | Jobs · list named "This machine runs": ephemeral · persistent · none yet, then "Linux jobs: a container for each job" · "Windows jobs: cleaned between jobs" · "macOS jobs: cleaned between jobs" · "Linux jobs: run on the machine itself, cleaned between jobs (no Docker here)" · "No persistent {system} runner yet: one is added when a repository needs it." · "Largest job up to {size}" · "They start clean again after {n} jobs or {n} days." · one line per system: "Linux jobs" / "Windows jobs" / "Linux jobs (WSL 2)" with "up to {n} at once" |
| Both panes, while the model is read | "Loading how this machine runs jobs" (the shared loading line) · "Could not load how this machine runs jobs" with Try again (the shared could-not-load state) |

## Machine page tabs (LOOK430)

The tabs of one machine page in Setup (owner D816, D694, D818; LOOK454). One source in the code (`MACHINE_TABS_WORDS` in `screens/crsp/setup/machines/machineTabWords.ts`).

| Where | Words |
|---|---|
| Tab row (label: Machine sections) | Overview · Runners · Components · Settings · About · Activity · Issues {n} (the last carries its count, a missing component counts too, and the problem mark above 0) |
| Overview, Now pane | Now · "{n} persistent runner(s), {n} busy" / "{n} persistent runner(s), none busy" · "No persistent runner on this machine." · "{n}% of this PC is for CI · " with the link "Change it in Settings" |
| Activity, Events pane | Events on this machine · columns When · What · Who · "Nothing has been recorded for this machine yet. It is new: its first events show here." |
| Issues, empty | "No issue on {name} or its runners." |
| Settings, pause control | "Paused until {time}." |
| Settings, Advanced, Docker disk saved lines | Docker disk · Compact the Docker disk above · Compact the Docker disk after idle (as "Saved · {Setting}: {value}") |

## Setup tab labels, LOOK473 (console port of LOOK374, LOOK408, LOOK407, LOOK372)

Owner 18 Dec, all four. Words only; the tab names of Setup > Pool in the table above are replaced by the line below.

| Where | Words |
|---|---|
| Setup menu | Pool · Repositories · Machines · Runners (Pool first; the page title and the route heading are *Pool*, no longer *Pool configuration*) |
| Pool tab names | Pool · GitHub App · Images · Job sizes · Where jobs run · GitHub-hosted runners · AWS. The tab *Cloud connectors* is renamed *AWS* and holds the same form at `/pool/configuration/aws`; the old address `/pool/configuration/cloud` opens Where jobs run. |
| Repositories tabs | Private {n} · Public {n} · Issues {n} (*Issues* alone at 0). They were *List* and *Issues*. Public is at `/pool/repositories?tab=public`. |
| Public repositories, switch Off | One line above the Public list: *Public repositories are off.* with the link *Change in Pool* (opens the Pool tab, where the switch is). The State of such a row is *Public, off*; its button *Turn on* is disabled with the reason *Public repositories are off.* |
| Empty tab | *No public repository.* · *No private repository.* |
| Help, How jobs run, and sizes | The topic *Runner kinds and sizes* is now *How jobs run, and sizes* (`/help/runner-kinds`); the link *Open Job sizes*; the sentence *A job runs only on a machine whose CI budget holds its size.*; *Ephemeral containers and persistent runners*; the sentence *A persistent runner stays and takes job after job; crsp cleans it between jobs and, by default, starts it clean again after 100 jobs or 7 days.* |

## Runner words, LOOK463

Owner D823, D824, D825 and the GameRoomPC recordings (17 Dec). Per-job runners (Linux containers, Windows VMs, Tart VMs) have only On and Off; the size of each job is learned (Job sizes); persistent runners keep a count and a size. Supersedes the LOOK461 words "Up to {n} at once", "Not offered" rows, the room line and the size-too-big line. One source: `PROPOSAL_WORDS` (`screens/runnermodel/words.ts`). The share sliders (D824) and the Components tab (D825) are in "Machine page tabs (LOOK430)" and "Components tab, LOOK463".

| Where | Words |
|---|---|
| Count choices | Off, 1..n (n = as many Small runners as the share holds; the same rule for every row). A per-job row: "Off" and "On". |
| Size choices | "Small 2 CPU", "Medium 4 CPU", "Large 8 CPU". A size the share cannot hold says why in the choice: "Large: needs 8 CPUs; your share is 5" (or "needs 8 GB; your share is 6"). |
| Per-job size | Column "Size per job" holds a choice "Never bigger than": "Automatic" (default, no limit), "At most Small 2 CPU", "At most Medium 4 CPU", "At most Large 8 CPU". Under the table: "Each job gets the size it needed before, as many at once as fit in your share ({n} CPUs, {g} GB)." with the link "Job sizes". |
| A system the machine cannot run | One muted line: "{System} is not offered: {why}" and its fix link. No row. |
| Verdict | OK: "Fits: at most {a} of {b} CPUs and {c} of {d} GB in use when every runner here has a job." Warning: "Over your share by {x} CPUs and {y} GB: some jobs will wait. Lower a count or a size, or raise the share in Settings." The peak is the fullest row of the table of combinations. |
| Size notes | "Your {System} jobs need {c} CPUs and {g} GB; a {Size} runner holds {c2} CPUs and {g2} GB, so they would not fit. Choose a bigger size." and "Your {System} jobs need {c} CPUs; your share holds {s}, so at most {n} runner(s) of that size." (or "not even 1 runner of that size"). |
| Combinations | Table "Combinations that fit the share of {machine}", columns "Runners at once", "CPUs", "GB", cells "{used} of {share}". Rows are only mixes that say something, at most 6: "2 Windows (Small) + 2 Linux jobs of 2 CPUs", "no Windows runners + 2 Linux jobs of 2 CPUs", "no Linux jobs". Zero is written in words. With one system on there is no table: "At most {mix} at once, using {a} of {b} CPUs and {c} of {d} GB." Nothing on: no line. |
| Where sizes come from | "From your jobs' sizes: a typical Linux job needs 2 CPUs and 4 GB; a Windows job needs 4 CPUs and 8 GB." A system with none: "No job sizes learned yet for {System}; crsp sizes after the first runs." Link "Job sizes". crsp never guesses. |
| Status line | One line under the buttons, always there: "Adding runner {i} of {n}", "Removing runner {i} of {n}", "Making the changes", the reason Make waits, the difference ("Will add 1 Windows runner and remove 2 Windows runners.", "Will turn on Linux containers.") or "Ready to make." The buttons never move; the label of the primary is the same while it works. |
| Machine Runners tab | Pane "Runners" counts real runners only. A table "Runners on {machine}" has the row "Linux containers · per job · as many as fit" (also "Windows VMs", "macOS Tart VMs") with its limit. After everything is turned off: "The runners on this machine were turned off." (not "No runner is made on this machine yet"). |
| Buttons of the Runners tab | Secondary: "Use crsp's suggestion" (puts every row back to crsp's values; changes nothing on the machine; disabled while the rows equal the suggestion). Primary says what it will do, from the difference: "Add 1 runner", "Remove 2 runners", "Add 1, remove 2", "Create {n} Linux runners" (a per-job line turned on; {n} is the line's "as many as fit" number), "Turn off Linux containers", "Apply changes" (a size changed), "Make {n} changes" (when the label would be long), "No changes" (disabled, and it looks disabled). |
| Why column | "{n} cores and {g} GB." and the reason; the share is not repeated here. |
| Get this machine ready | Steps: Choose, Review, Installing, Verify, Done (Look is crsp's own reading, no step). Line above the states: "Checked {machine} at {time}." with Check again (busy "Checking", stays on the step). Headline "This PC is missing {names}". Choose has the primary "Install {names}" and the quiet "Do it myself"; "Use another machine" is gone. Not now and Back go to the page the person came from. Done: "{machine} is ready. {names} is installed." |

## Components tab, LOOK463

Owner D825 (17 Dec). The machine page has the tab Components, after Runners: what the machine needs to run its systems, what is installed and what is missing, with one action that sets up the missing ones. One source in the code: `COMPONENT_WORDS` (`screens/runnermodel/words.ts`). The rows are what the agent reports; nothing is invented.

| Where | Words |
|---|---|
| Pane | Components {n} · caption "Components of {machine}" · columns Component · State · Version · Needed by |
| State | Installed · Missing (the program is absent) · Does not answer (it is installed but the server got no answer; the server's reason is shown as given, CRSP829) |
| Rows | WSL 2 · Docker engine · Hyper-V (Windows); Tart · Docker engine (macOS); Docker engine · KVM (Linux); crsp agent (every machine, with its version) · version empty when the agent reports none, "not reported" for an installed component without one (never "not installed" as a version) |
| Needed by | "Linux containers need WSL 2 and Docker engine." · "Linux containers need Docker engine." · "Windows virtual machines need it." · "macOS virtual machines need it." · "Every runner needs it." · when missing, the reason follows ("It is not installed." or what the agent said) |
| Line above the table | "{machine} has everything it needs." · "{machine} is missing {n} component(s). crsp can set it/them up for you." |
| Action | "Set up what's missing" (a plain button, UX-4; opens Get this machine ready and brings the person back here) · disabled with "Everything this machine needs is installed." when nothing is missing, or the reason a viewer cannot |
| Issues tab | A row "{name} is missing" (or "{name} does not answer", word "does not answer") with the reason and the link "Open Components"; one fault is one row; the primary "Run checks again" (busy "Checking"; failure line "Could not check again. {why}") shows whenever there is an issue |
| Runners tab | A system that is not offered keeps its fix link and gains the link "See Components" |


## Repository list tick words and AWS tab words (LOOK370, LOOK-compare112)

| Where | Words |
|---|---|
| Repository list, bar under the list (a row that does not use the pool has a tick) | Nothing selected; {n} selected; the primary Turn on, or Turn on {n}; disabled reason: Tick at least one repository under Not using the pool.; tick label: Tick {name} to turn it on |
| AWS tab (Setup > Pool configuration) | Note: AWS is off in Where jobs run, so no job goes to it. (Open Where jobs run); lead: When a job leaves your machines and AWS is the next place, crsp starts one AWS machine for that job...; panes AWS (Status on or off, Label, Spent this month), Limits (Label, Price per minute (USD), Most money a month, Minutes for one repository a month, Minutes for all repositories a month, Runs {system}) and AWS machines now (empty line: No job runs on AWS now.); errors: AWS needs a label while it is on.; saved: AWS saved. |

## Doctor words (LOOK492, LOOK493)

The words the port of the prototype's Doctor adds or changes (owner 21 Dec 2026). One source in the code: `apps/controller-console/src/screens/doctor/doctorWords.ts`. They replace the CRSP745 rows where both say the same thing.

| Where | Words |
|---|---|
| Title line counts | {n} to fix · {f} failed · {w} warnings · {p} pass (to fix = the rows of the To fix tab) |
| Live mark sentence | {n} to fix · {f} failed · {w} warnings · {p} pass · {time} / Nothing to fix · 0 failed · {w} warnings · {p} pass · {time} |
| Tabs of the page (label Doctor) | To fix {n} (To fix when none) / Checks {n} / Failed {n} / Warnings {n} / OK {n} |
| Empty tabs | Nothing to fix. Every check passes or only gives a note. / No check failed. / No check gives a warning. / No check passed yet. |
| Tab notes | Every check crsp runs, each with its last status and the time it ran. While a run is going, each row shows its own state. / The checks that failed, each with its own result. The To fix tab says what to do. / The checks that give a warning. Nothing stops, but each needs a look. / The checks that passed at the last run. |
| Checks table | Last checked, Status, Area, Machine or item, Issue; link See issue; caption All checks; line {f} failed · {w} warnings · {p} passed · Last run {time} |
| Checking | Checking {done} of {total} (button and header); Starting the checks; Stop checking (busy Stopping); Checks done (the Progress bar) |
| While it checks | Each check keeps its result of {time} until its new result arrives. / Each result appears as its check ends.; Waiting on {check} ({s} s) / Waiting on {check} ({s} s) and {n} more; row states waiting, checking, last result, no result yet |
| After it | Checked {total} checks at {time}, in {s} s. / Stopped after {done} of {total}. The other checks keep their result of {time}. |
| Row button, nothing for the owner to press here | Check again (busy Checking); it replaces I did this, check again |
| Missing-runner finding | Open {machine} runners / Add a machine |
| App permission row and dialog | Give the App the permission; title Give the App the Actions permission; step 1 the App's permissions page, toggle Actions: Read and write; step 2 accept on the installation page; status words done, now, later; Close; line while it waits; Done, the permission is on |

## Runners pane counts and jobs line, CRSP830

Words on the machine's Runners tab, pane "Runners" (source `PROPOSAL_WORDS`, `runnermodel/words.ts`). The pane no longer shows one number: rules and running runners are counted apart.

| Where | Words |
|---|---|
| Counts line | {r} rule(s), {n} running now (for example "1 rule, 0 running now") |
| Jobs line, one per per-job rule | Jobs start containers as needed, up to {n} at once (virtual machines for a VM rule) |
| Primary after a per-job line is turned on | Create {n} Linux runners |
| Secondary while the rows equal the suggestion | This is crsp's suggestion (disabled) |

## Fix did not finish and a component that is silent, CRSP829

| Where | Words |
|---|---|
| Fix row after 90 s without an end | Did not finish in 90 s (the fix button is there again) |
| Components, State | Does not answer (installed but silent); reason: It is installed but does not answer. when the server gives none |
| Issues row of such a component | {name} does not answer |
| Components, Version | not reported (installed, the agent gave no version) |
