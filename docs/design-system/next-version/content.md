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
| Stop new jobs | Stop a machine taking new jobs; the running ones finish. A secondary button, with the hint line "Running jobs finish first. Resume takes jobs again." Question card title "Stop new jobs on {machine}?"; busy word Stopping new jobs. The API and CLI keep the name drain. | Drain, Pause, Disable |
| Resume | Let a machine that stopped new jobs take jobs again. | Enable, Undrain |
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
| Use pool | Turn on (D655, LOOK370) |
| Stop using pool | Turn off (D655, LOOK370) |
| Reload | Refresh |
| Abort | Stop |
| Dismiss | Hide |
| Check | Review (to look over, or to open what waits), or Try again (to ask once more for a state) |
| Try again | Try again |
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
| done, working, waiting, failed | The state word after a progress row, with its glyph (✓, ▍, ○, ✕). |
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
| Retry | The failed primary of the Remove wizards of the review prototype (LOOK229): the same press as Try again (owner decision D386). Retry stays in Retired words for the product apps until the owner un-retires it; the prototype is outside the guard. |
| Stopped | Status word (kind off, ○) on the work step of a stopped wizard; Done is not reached (D386). |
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

## Restart and new build words

Used while the service restarts for an update and when an open page is older than the service (CRSP244; UX-6, UX-26, UX-28; CORE-1, CORE-7). Built from the shared Message, Loading, Failed and Button parts.

| Where | Words |
|---|---|
| Note over the last copy, or the loading line with no data | The service is restarting, back in a moment. |
| Route error page, new build (reloads once first: *The service has a new version. Refreshing*) | The service has a new version. Refresh to get the new version. |
| Route error page, any other fault | This page could not open. Refresh the page. If it keeps happening, the details are in the service log. |
| Button | Refresh |

## Empty, failed and waiting states

- **Empty:** say what will appear here, and offer the action that fills it. "No reports yet. Add a report to start."
- **Failed:** say what failed, why, and what next.
- **Waiting:** name what is happening. "Loading 3 of 12 reports."

## Dates, times and numbers

| Kind | Format | Example |
|---|---|---|
| Date | Year-month-day. | 2026-11-02 |
| Time | 24-hour, local time. | 14:30 |
| Date and time | Date, a space, then time. Always on one line (UX-78). | 2026-11-02 14:30 |
| Short date and time | Day, month name, time; only where a cell is narrow (UX-72). The detail shows the full form above. | 18 Nov 13:28 |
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
| Not taking jobs | State word of a machine that stopped new jobs and has no running job. The filter says the same. |
| Time to finish running jobs | The setting field (machine and pool defaults), in minutes. Help: "How long running jobs may take to finish when new jobs are stopped. crsp never cuts a job." (pool: "...when a machine stops new jobs.") |
| Waiting for jobs to finish | Section title of the job that holds a machine that stopped new jobs. |
| Stop new jobs on {machine}? | Question card title. Lines: "Running jobs finish first, for up to {m} min." and "Nothing is removed. Resume undoes it." Primary: Stop new jobs. |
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
| Graphs help | How charts are drawn in every theme; bars keep their blocks. The choice is saved at once. |
| Graphs choices | Blocks, Dots |
| Text size label | Text size |
| Text size help | How big the text is, in percent of the standard size. The choice is saved at once. |
| Text size choices | 80%, 90%, 100%, 110%, 120%, 130% |
| Theme names | Phosphor, Tokyo Night, Catppuccin, Gruvbox, Solarized, Nord, Terminal Green, Terminal Amber, Terminal Ice, Terminal btop, Terminal Dracula, Terminal Mocha |
| Mode label | Mode |
| Mode help | System follows your device. The choice is saved at once. |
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
| Public repository | Run on GitHub-hosted runners is open to it too (D653, LOOK370); no reason line. |
| Fields | Monthly cap of hosted minutes (help: 0 means no cap. Once the cap is reached this month, jobs wait again.), Hosted label for {os} (optional; help: Blank uses {default}.) |
| Note | GitHub may bill these minutes for a private repository. crsp switches back as soon as a machine is up. |
| Button | Save fallback (busy word: Saving) |
| Question card | Title: Run on GitHub-hosted runners? Lines: GitHub may bill the minutes that run on GitHub-hosted runners for a private repository. / Jobs of {repository} run there only while no crsp machine can take them. crsp switches back as soon as a machine is up. Action: Turn on (busy word: Saving) |
| Done | Saved. |
| Column and fact | Jobs go to: crsp machines, GitHub-hosted runners, waiting for a machine, pool off |
| Why | A crsp machine is up. / No crsp machine for {os} is up, so jobs run on GitHub-hosted runners. / No crsp machine for {os} is up. Jobs wait for one. / No crsp machine for {os} is up. Jobs move to GitHub-hosted runners if none comes back soon. / The monthly cap of hosted minutes is reached. Jobs wait for a crsp machine. / No crsp runner can take the jobs of this public repository and its hosted fallback is off. Jobs wait for a crsp machine. |
| Fact | Hosted minutes this month |
| Overview line | {n} repository runs on GitHub-hosted runners because no crsp machine is up. / {n} repositories run on GitHub-hosted runners because no crsp machine is up. |
| Doctor, waiting | Jobs of {repository} wait: no crsp machine is up for {os} |
| Doctor, on hosted | Jobs of {repository} run on GitHub-hosted runners ({os}) |

## Joining a machine, idle and busy, and webhook health words

The words of the Add a machine wizard (machines R5.3a, R5.4a), the runner states (web-console R5.23) and the webhook health of a repository (github-integration R5.50).

| Where | Word |
|---|---|
| Join choice | How the machine joins (help: Copy one command and run it on the machine, let crsp sign in over SSH once, or download a file to open on the machine.): Copy a command, I have SSH, Download an installer |
| Windows note | Copied command: Run the command in an administrator terminal. / Over SSH: A Windows machine needs the OpenSSH server, and the user must be an administrator. |
| SSH fields | Host, User, SSH port, SSH key file (help: Paste the content of the private key file. crsp uses it once for this join and never keeps it. There is no password option; the user needs sudo without a password. On Windows: the user must be an administrator.) |
| SSH errors | Enter the host name or address. / Enter the user name. / Paste the SSH key file. |
| Done: the machine first | Under the Done banner: Name, System, CPU, Memory, Backends found (compact facts). Then This machine can run: the one container question, and the CI budget, its basis and the job slots. A Linux machine with Docker draws no Linux line that repeats the question. |
| Sign in over SSH | The pane that holds the SSH fields. Host (help: A name or an IP address the controller can reach, for example build-box.lan or 192.168.1.20.), User (help: An account on the machine that may use sudo without a password. On Windows: An administrator account on the machine.), SSH port (help: 22 unless the machine's SSH server uses another port.), SSH key file (help: Paste the content of the PRIVATE key file, for example ~/.ssh/id_ed25519. It starts with the line BEGIN OPENSSH PRIVATE KEY. The matching public key must be in that user's authorized_keys file. crsp uses the key once for this join and never keeps it. There is no password option.) |
| Joining: the command | Steps. Linux and macOS: On the machine, open a terminal as a user that may use sudo. / Paste the command below and press Enter. It asks for the sudo password. The code in it shows once. / Wait. The agent installs and connects, and this page moves on by itself. Windows: On the machine, open PowerShell as administrator: right-click PowerShell and choose Run as administrator. / Paste the command below and press Enter. The code in it shows once. / the same last step. |
| Joining: the installer | Steps. Find the file {name}. This page saved it when you pressed Download the installer. / Copy it to the machine, for example with a USB drive, a file share or scp. / Windows: On the machine, double-click it and accept the administrator prompt. macOS: On the machine, open it. If it does not open, run it with sh in Terminal. Linux: On the machine, open a terminal and run it with sh. It asks for sudo. / The join code inside works once and lasts 15 minutes. Delete the file after you use it. This page moves on by itself. |
| Review facts | System, How it joins (A copied command / Over SSH as {user} on {host} / A downloaded installer), Join code (Lasts 15 minutes and works once) |
| Review lines | crsp signs in once with your key, runs the install command and signs out. The key is not stored. / Next you get one command with the join code in it. Run it on the machine. / Next you get an installer file for this system with the join code in it. Open it on the machine, then delete the file. |
| Join command | Run this command on the machine now. The code shows once. / crsp ran the install command over SSH. Waiting for the agent. |
| Installer saved | The installer is saved as {file name}. It holds a one-time join code, valid 15 minutes. Delete the file after you use it. Then, per system: Windows: On the machine, double-click it and accept the administrator prompt. Waiting for the agent. / macOS: On the machine, open it. If it does not open, run it with sh in Terminal. Waiting for the agent. / Linux: On the machine, run it with sh. It asks for sudo. Waiting for the agent. |
| Installer wait | Making the installer (the wait text while the file is made) |
| Installer failure | Could not make the installer. {reason} |
| Join steps | Waiting for the agent, Agent connected, Machine ready; each says done, in progress or not yet |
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
| Columns | Organization, Runners, Runner group, Repositories in the group, Use organization runners |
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
| Row line, with layers | Adds {layer names, comma separated}. |
| Row line, none | Adds no layers. |
| Services line (note under the choice) | Starts {service name} ({image}), comma separated. |
| Services line, none | Starts no services. |
| Action | Use this profile; busy: Saving |
| Off reason, nothing changed | Pick another profile first. |
| Done | Image profile saved. The pool image builds again with its layers. |
| Failure | Could not save. {reason} |
| Load failure | the image profile |

## Runs-on pull request words

The words of the pane *Switch to crsp runners* on the Repositories list and on a repository's page (github-integration R5.113, web-console R5.123).

| Where | Word |
|---|---|
| Pane title | Switch to crsp runners |
| Lead, one repository | crsp opens one pull request on this repository. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges. |
| Lead, all | crsp opens one pull request on each repository with the pool on. It changes each routed runs-on line to its own runner label. You review and merge it; crsp never merges. |
| Action | Switch to crsp runners (one repository), Switch all to crsp runners (all); busy: Reading the workflows |
| Open | Open the pull request (one), Open the pull requests (several); busy: Opening |
| Preview line | {n} file changes in {repository}. / {n} files change in {repository}. / Nothing to change in {repository}. / {repository} is not yours, so crsp opens no pull request there. / Could not read {repository}. {reason} |
| Code block label | Change in {repository} |
| Skipped | Not changed (runs-on is not on one line): {jobs} |
| No repository | No repository has the pool on. |
| Done | Pull request opened on {repository}. / A pull request is already open on {repository}. / Nothing to change in {repository}. / {repository} is not yours, so crsp opens no pull request there. |
| Nothing to switch (LOOK117) | All jobs run on crsp. (a quiet line on a repository's page, in place of the pane, when no runs-on line is on a GitHub-hosted runner) |
| Link | Open on GitHub |
| Failure | Could not read the change. {reason} / Could not open the pull request. {reason} |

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
| Turn on {n} | Primary action of the action bar on Repositories, for the ticked repositories (Turn on while none is ticked). Also the action on a repository's page: Turn on. Replaces the retired Use pool (D655). |
| Turn off | The action on the page of a repository that uses the pool, and the row action on Repositories. Replaces the retired Stop using pool (D655). |
| Nothing selected | Status line of the action bar on Repositories while nothing is ticked. |
| {n} selected | Status line of the action bar while {n} rows are ticked. |
| Tick at least one repository under Not using the pool. | Reason of the disabled Turn on while nothing is ticked. |
| Discard changes? | Title of the question when the person leaves an edit screen with unsaved changes. Body: You changed this page and did not save. If you leave now, the changes are lost. Answers: Keep editing, Discard. |
| Changed | The mark on a field whose value differs from what is saved. |
| Unsaved changes ({n}) | Status line of the action bar on an edit screen while {n} things differ from what is saved. |
| Saved | Status of the action bar after a save that left nothing changed; shown a few seconds, then quiet (LOOK114). |
| Public repositories are off. Turn them on in Settings first. | The reason of a disabled Turn on, and of a repository that Add runners cannot choose. |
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
| GitHub saved the App installation. The list below is read again. Tick the repositories you want and press Turn on. | Done message on Repositories after GitHub's return with setup_action install or update. Action: Turn on. |
| GitHub sent the install request to an owner of the account. The repositories show here when they approve it. | Needs-you message after the return with setup_action request. |
| No repository is waiting. Install the App on a repository to turn the pool on for it, or open Repositories to see the ones that already use it. | Needs-you message in Turn on the pool when no repository is free. |
| {n} runners failed. The State column says why. Remove a failed runner with Remove, then add runners again. | Needs-you message in Runners. |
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
| Keep downloaded dependencies | Check box on Add runners step 1 for a persistent runner (on by default) and on the runner page. |
| Temporary files of each job are always removed. | Help line of that check box. Not a setting. |
| Most ephemeral runners at once | Label of the count for an ephemeral runner. Help: The pool makes a fresh container for each job, up to this many at the same time. |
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
| persistent, keeps state between jobs / ephemeral, fresh for every job | Runner type (UX-61). |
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
| Open run | Row action of a run row (Queue, Running, Done): opens the Run page. |
| Open | Row action of a group row (By repository, machine, runner, runner type, job type). The group's name is already in the row. |
| Why | Row action of a job row in the Jobs list (Pool > Jobs): opens the inspector of the job beside the list. A press, not a link. |
| Open job | Row action of a job row (Jobs view of Queue, Running, Done): opens the Job page. |
| Remove | Row action of a failed runner (Runners): removes it and does not open a page. A press, not a link. Admin only (busy word: Removing). |
| Start | Row action of a managed runner whose service is stopped (Runners). A press. Admin only (busy word: Starting). |
| Register again | Row action of a managed runner that is not registered (Runners). A press. Admin only (busy word: Registering). |
| Edit | Row action of a user (Settings, Access): opens the change of its role. A press, not a link. Admin only. |
| Replace | Row action of an unmanaged runner (Runners): replaces it with one the pool manages, after a question. A press. Admin only (busy word: Replacing). |
| Delete registration | Row action of an offline managed runner (Runners): deletes its registration on GitHub, after a question. A press. Admin only (busy word: Deleting). |
| Copy line | Row action of a job size (Repository page, Job sizes): copies the line for `.crsp.yml` and says what it copied. It changes nothing. A press. |
| Copy | The button of a code block in a cell (Doctor, a finding's command): copies the text and says Copied. It changes nothing. A press. |
| On, Off | The word of a switch in a cell (Repositories, the pool for a repository): it shows the state; pressing it changes the state. Admin only. |
| Why, Details | Button inside a cell that has a long text, to read it whole. Not a row action. |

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
| Run page, pane | Savings |
| Run page, notes | This run was superseded; This commit ran twice; This code was tested again; This run went on after its first failure |
| Demand section (Setup › Pool › Job sizes, after the Cost table; LOOK460, D820) | Demand; columns Labels, Slots, Busy, Jobs an hour, Wait, middle, Wait, slow end; the estimate and queue-grows lines. |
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

## Budget and slot words (CRSP500, LOOK372)

The fields CPUs for jobs, Memory for jobs, Job slots and Longest wait for a slot, on the machine page (section CI budget and slots). One source in the code (`screens/budgetWords.ts`), so every screen says the same. LOOK372 (owner D646): a machine's CI budget shows and is edited in CPUs and GB of that machine, never as a percent, everywhere it shows (machine page, Machines list, Add a machine Done, machine facts, load meters). Settings, Budgets and Machines, Default settings no longer offer a budget share for every machine. Each field has one plain help line: what it limits and what happens at the limit. Built from the shared NumberField part.

| Where | Words |
|---|---|
| Name of the setting | CI budget |
| Section title | CI budget and slots |
| The budget, one line | Jobs may use {c} of {C} CPUs and {g} of {G} GB |
| The budget, list cell | {c} of {C} CPUs, {g} of {G} GB |
| CPUs for jobs, help | How many of the {C} CPUs of this machine jobs may use. At the limit, new jobs wait. (unit "of {C} CPUs") |
| Memory for jobs, help | How many of the {G} GB of this machine jobs may use. At the limit, new jobs wait. (unit "of {G} GB") |
| Recommendation on the fields | Recommended: {n} CPUs. · Recommended: {g} GB. (the machine's measured recommendation; while measuring, the measuring line of the Jobs on this machine pane) |
| New machines (Settings, Budgets) | A new machine's CI budget is set on its own page, in CPUs and GB. Until crsp has measured the machine's own use for 24 hours, new jobs keep to 2 CPUs and 4 GB. |
| Load meters | {g} GB in use; CI budget {b} of {G} GB · {c} CPUs in use; CI budget {b} of {C} CPUs |
| Job slots, help | How many jobs run at once. When every slot is busy, new jobs wait. |
| Longest wait for a slot, label | Longest wait for a slot (the unit shows as "2 min") |
| Longest wait for a slot, help | The longest a job waits for a free slot, in minutes. Never more than 2. |
| Mistakes on Save | CPUs for jobs must be from 1 to {C}. Memory for jobs must be from 1 to {G} GB. Job slots must be at least 1. Longest wait for a slot must be from 1 to 2 minutes. |
| Retired words | Load budget · Memory budget · CPU budget · Budget the pool may use · any budget as "{n}% memory, {n}% CPU" |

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
| How big is a slot? | Card 6. Answer: The pool is what is left after the load budget. Link: Open Setup > Pool > Job sizes. |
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
| Pool and load budget | Lead: The pool is the memory and CPUs crsp may use for jobs on a machine. The load budget is the most the whole machine may use. Point 1: The default budget is 85% of memory and 60% of CPU, for everything on the machine, not only jobs. Point 2: You set the pool size on Size and backends. A size that does not fit the budget is refused, and the page names the sizes that do. Point 3: Over the budget, a new job waits until the load is under it. Jobs that already run are never stopped for it. Point 4: When crsp cannot measure the load, a new job waits until it can. Point 5: A machine over its budget while jobs run shows a warning. It clears after a minute under the budget. Link: Open Setup > Pool > Job sizes. |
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
| Pool > Machines, note | This page shows what runs where. To change a machine, its pool size or its load budget, go to Setup > Machines. |
| Pool > Machines, link | Change {machine} in Setup > Machines |
| Pool > Machines, runner table | In each machine card: the line Runners on {machine} above a table; columns Runner, Type, Size, Doing now (Size is the class: small, medium, large or xl; idle when the runner holds no job). Empty: No runner is on this machine. (LOOK66) |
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
| Job sizes, panes (LOOK460) | Size classes (columns Class, CPU, Memory, Good for; line Preset: {preset}.) and Cost table, both open. Backends, Machines and Demand are gone from this page. |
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

## Machine page words, LOOK137 (prototype, owner D214)

The prototype machine page (`/pool/machines/{id}`): problems first, the rest folded. `{os}` is *Linux*, *Windows* or *macOS*.

| Where | Words |
|---|---|
| Problems, pane | Needs a look; Nothing on {name} needs a look.; link: See it in Doctor |
| Problems, reasons | {name} has not reported its health yet. The controller has heard nothing from {name} since {time}, so every value below may be out of date. {name} restarted without being asked. Swap is {n}% used ({size} of {size}). Jobs slow down when memory spills to disk. {drive} ({roles}) fills in about {n} days: {size} free of {size}. The clock is {n} s ahead of / behind the controller. A restart is pending ({reason}) and it may stop running jobs. {name} cannot reach GitHub. |
| Disks, pane and table | Disks; Disk ({drive} — {roles}: system, crsp data, Docker); Free; Size; Days until full (free space is not falling); Docker in use |
| Machine facts | Machine facts (folded); {n} facts: uptime {x}, connected, last heartbeat {time}; the fact names of the live page plus Status, System, Hardware, Runners live as, Labels it offers, Budget the pool may use, Docker images, build cache, volumes, containers |
| Machine facts, unknown | A value the system does not report reads `*`; one footnote: * Unknown on {os}: {os} does not report it to crsp. |
| Job stats | Job stats; Job stats window (24 h, 7 days); Jobs that finished in {window}.; Succeeded, Failed, Cancelled, Timed out, Over memory, Stopped by crsp, Average run time, Average queue wait, Busy, Last failure, Top failing; Runners of this machine; no jobs yet |
| Jobs over time | Jobs over time; Past to the left, forecast to the right. Slots busy at the same time are one strip; Show slots draws each slot that had or will have a job.; Busy slots of {name}; busy slots; {n} busy; Slots of {name}; slot {n}; Show slots; Hide slots; Running now; Next; nothing; nothing planned; No job ran, runs or waits on this machine in this recording. |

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
| Install {n} items / Install 1 item (busy: Installing) | The primary of Review. Cancel is on its left. |
| Version, Comes from, Download, Disk space, Time, Administrator, Restart, Licence, To undo | The facts of each item on Review. Needed / Not needed, Likely / Not expected. |
| Download {size}, disk space {size} of {size} free, about {n} minutes, needs an administrator, one restart. | The summary line of Review. |
| I have the right to use Docker Desktop | Licence tick; the primary stays off until it is ticked. |
| Tick the licence box first. | Reason beside the off primary. |
| Show the log | Folded live log of the work step. |
| On {machine}. You can leave this page; the work goes on. | Line of the work step. |
| Restart needed to finish. | Paused. Primary Restart this PC now (asks first), other Later. |
| Restart {machine} now? / The machine restarts at once. crsp goes on when it is connected again. | The question before the restart. |
| Stopped. {n} items were installed. The rest was not started. | Stopped. Primary Continue, other Undo what was installed. |
| Undo what was installed on {machine}? / Only what crsp added in this run goes. Software that was there before stays. | The question before the undo; it names each item. |
| Undone. What this run added was removed. Software that was there before was not touched. | After the undo. |
| Installing {items} did not finish. {why} {what next} | Failed. Primary Try again; others Show the steps for myself, Undo what was installed. |
| {machine} is ready. Docker answers and a test container ran. | Done. |
| Installed by crsp: Nothing, Engine version | Rows of Done. |
| To undo, remove only what is listed above. crsp can do it for you: Undo what was installed. | Done, how to undo. |
| Continue, Continue where you were, Open the machine | Primary of Done (back to the task, or the machine page). |
| No container engine answers on {machine}. Linux runners need one. | Door note on Add machine and Setup. |
| {machine} cannot run Linux containers yet. | Door note on Add runners. |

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

## Filter bar phone words, LOOK221

The shared filter bar folded on a phone (under 700 px, owner decision D362): one line with Filters and the count, the filters that are on as chips, the controls opened in place.

| Where | Words |
|---|---|
| Line, filter button | Filters; Filters · {n} when n filters are on |
| Chips, one per filter on | {Filter}: {value} (Repository: api); Search: {words} |
| Chips, read-out name of each | Remove {Filter}: {value} |
| Chips, group name (read out) | Filters on |
| Open panel, buttons | Clear all; Done |
| Clear all, read-out reason when off | No filter is on. |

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
| System checkboxes | {target} serve Linux, {target} serve Windows, {target} serve macOS |
| Saved | Cloud overflow saved. |
| Save failed | Could not save. {reason} |
| Refused | AWS EC2 runners need a label while they are on. The label of {target} must be one label of up to 100 characters, without spaces, commas or quotes. Minutes of {target} must be from 0 to 1000000. Total minutes of {target} must be from 0 to 1000000. Budget of {target} must be from 0 to 1000000 dollars. Price per minute of {target} must be from 0 to 1000 dollars. |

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
| Name the pool | The first-run step and the wizard name at the first setup. Primary on Review: Name the pool. Busy word: Saving. |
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
| Passing message | Saving the layout. / Saving the theme. |
| Failure | Could not save the layout. / Could not save the theme. |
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
| A layout's own theme, Radar, Pool Map and Pulse | Radar (Default), Pool Map (Default), Pulse (Default) (D151) |
| Colour scheme groups (LOOK398), in this order | This layout's scheme, Layout schemes, 80s machines, Classic |
| Colour scheme names (LOOK398) | Layout schemes read `<layout> palette` (Radar palette, Worksheet palette); 80s machines VT100 green, IBM amber, Micro (C64); the 80s machines show Dark only |
| Saved line (LOOK398) | `<Setting>: <choice> saved` (Colour scheme: Tokyo Night saved), shown under the tabs for about 4 seconds, cleared when the tab changes; failure `Could not save <setting>: <choice>` |
| Now line (LOOK398) | `<Layout> · <Colour scheme> · <mode>` (Terminal · Tokyo Night · system) |

Layout names and their one line (the Layout picker):

| Layout | One line |
|---|---|
| Terminal | An 80s terminal: purple-blue, box frames, reverse-video rows and CRT lines. |
| Bulletin | A dial-up board: ANSI blocks, a numbered menu, big banner titles. |
| Mission Control | One status sentence, then a wall of telemetry in simple colours. |
| Phosphor | An old terminal: one glowing ink, a legend of function keys along the bottom. |
| Radar | The pool as a radar: machines on a ring, waiting jobs falling inward. |
| Pool Map | The pool as a map of machines and their slots. |
| Pulse | A live strip of pulses along the top, then the pool. |
| Frames | Every pane in a titled frame, a Needs-you strip on top and count tiles with coloured edges. |
| Neon | Deep purple-black with flat fills and a glow on live things only. |
| Gate Board | The seven gates as columns: each waiting job sits where it is stopped. |
| Pixel | 8-bit and playful: chunky pixels, game-like badges and bars. |
| Sheet | A keyboard-first spreadsheet: rows, cells, and a cursor. |
| Ledger | A thermal receipt roll: a narrow strip of lines, newest at the bottom. |
| Greenhouse | Machines as planters and runners as plants. |
| Tree | Two outlines side by side: the work that waits and the pool that runs it. |
| Prompt | A shell session: the place is a prompt line, each section the output of a command. |

The layout's own theme takes the layout's name: "Frames (Default)", "Neon (Default)". The words a layout needs beyond these (Pixel's, Sheet's) are added here when that layout is built, never in the layout's code (UX-108).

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
| Scan line | Scanned {time ago}.; Not scanned yet. |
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
| Cost table link on a repository's page (CRSP512) | Open the cost table (it opens the Job sizes tab of Pool, LOOK460) |
| Cost table on Job sizes, load failure noun (CRSP512, LOOK460) | the cost table |
| Repository insight panes without a service (CRSP512; no Try again) | CI checks are not collected by this controller yet.; Guardrails are not collected by this controller yet.; Job slot advice is not made by this controller yet. |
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
| Repository page, breadcrumb | Repositories > Repository (the name is the page title, once) |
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
| Check failed (Needs you) | {Layer} layer is in place, but the launch check failed: {why}. Press Try again, or rebuild the image from Setup, Pool, Images. |
| Refused | Could not add {layer} layer. {why} |
| Automatic mode, the image builds (IMG8) | Building image with {layer} layer: the pool switches to it when it is idle. No job is stopped. |
| Automatic mode, switching (IMG8) | Switching when idle: the pool moves to the new image when no job runs. |
| Automatic mode, the retry button after a failed check (IMG8) | Try again |
| Automatic mode set from the row | Layers from job needs is now Automatic. Change it in Settings, Pool. |
| A run that waits, wait reason (run page and the All list) | Waits for: {layer} layer |
| A run that waits, the line under it | A job of this run needs {layer} layer, which this pool lacks. |
| Needs row while crsp adds the layer (LOOK115), Status | Adding layer (the Needs banner "Needs you" is not shown: nothing waits for the user) |
| Needs row while crsp adds the layer, Why | Jobs of this repository need {layer} layer, which this pool lacks. |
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
| First run, header line | Step {n} of {N}: {step}. It takes about {m} minutes. Next: {next step}. |
| First run, header line, last step | Step {n} of {N}: {step}. It takes about {m} minutes. This is the last step. |
| First run, every step done | All {N} steps are done. Your pool is ready. |
| First run, a finished step | GitHub is connected.; The pool has its name.; A machine is in the pool.; This PC, {host}, is in the pool.; The pool is on for a repository. |
| First run, under the machine step | You can add more machines later, in Setup, Machines. |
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
| Section help | A sign-in ends after a time without use or at its maximum age, whichever comes first. Clicks, typing and saving count as use; a page that only refreshes itself does not. |
| Field | Sign out after no use; help: From 0.25 hours (15 minutes) to 720 hours (30 days). Default 12. |
| Field | Maximum sign-in age; help: From 1 hour to 2160 hours (90 days). Default 168 (7 days). |
| Field unit | hours |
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

## Setup element words, LOOK153

LOOK155 replaced the hub below with three tabs (see "Setup tabs words, LOOK155"). Setup has two elements, Repositories and Machines (a runner lives inside its machine). A problem shows on its element with the same title, fix text and Fix button as Doctor (prototype only; no rule, token or component changed).

| Word | Where |
|---|---|
| Open repositories / Open machines | The link at the foot of the two boxes of the Setup page. |
| Pool settings | The list under the two boxes: GitHub App, Sizes and backends, Images and caches, Cloud overflow, Pool name. |
| Needs you | The state of a repository or machine row with a problem, the title of the pane on its page, and the mark on a Pool settings line. |
| Fix | The row action of a repository or machine that needs you; it opens the element at its problem. |
| Where / Open | A Doctor problem names its element ("Machine Linux server") and Open goes to it at the problem. |
| Caused by {machine} / Open it | A repository problem that a machine causes links the machine. |
| Runners it uses / Slots for it | The table of machines and runners that serve a repository. |
| Workflow advice | A folded pane on a repository: suggestions about its workflow files, never Needs you. |
| Right now | The pane of a machine page that holds its draining and stopped lines. |
| Live view / {machine} in Pool | The link from a machine's Setup page to its live page in Pool. |
| Fix it in Setup / Open {machine} in Setup | The one line that replaces the Problems pane of the live machine page. |
| Not found | The page every unknown address shows; there are no redirects. |
| Live log | The last lines of the job a runner runs, on its page. |

## Setup tabs words, LOOK155

Setup stays one main section and draws three tabs with the shared tab row: Repositories, Pool, Shared services. Every Setup address lives under its tab (`/setup/repositories`, `/setup/pool`, `/setup/shared`), so the row marks the right tab on every page of it; `/setup` opens Repositories (Pool while there is no machine). An address that is gone answers Not found, with no redirect (prototype only; no rule, token or component changed; CORE-1, CORE-3, CORE-5, UX-4).

| Word | Where |
|---|---|
| Repositories / Pool / Shared services | The three tabs of Setup. |
| Pool | The title of the Pool tab: "{n} machines, {n} runners, {n} slots." and how many machines need you. |
| Runners and slots | The pane of the Pool tab that says, for each machine, its runners and how many of its slots are busy. |
| Sizes | The pane of the Pool tab that links to Job sizes (runner sizes small to xl). |
| Add runners | The open pane (never folded) to add runners to a machine; its first field, Machine, picks the machine. |
| Add a machine | The one primary of the Pool tab. |
| Shared services | The title of the Shared services tab: what every machine and repository uses. |
| Cloud connectors | A line of the Shared services tab and its page: where a long-waiting job may run in the cloud (today's cloud overflow). |
| Image registry | A line and a page: the mirror of the images jobs pull, with Clean the registry (the one primary of that page). |
| Images | A line and a page: base image, cached images, layers and caches. |
| GitHub App | A line and a page of Shared services. Its action is Open the GitHub App, or Fix the GitHub App while a problem needs you. |
| Shared services: GitHub App | The Where words of a Doctor problem about the App. |

## Runs lists words, LOOK196

Runs (`/runs`, D302, LOOK197) is the first area of the console and the screen that opens at `/`. It holds two lists of CI runs on the pool: Running now (every run with a job queued or running, live) and Past runs (the latest 20 that finished, newest first). A row opens in place to the run's jobs on one time axis; the run name opens the run page and a job bar opens the job page. Prototype only.

| Word | Where |
|---|---|
| Runs | The first item of the main menu and the page title. |
| Running now | The title of the first list: runs with a job queued or running. |
| Past runs | The title of the second list, with the count that matches the filters. |
| running / waiting / failing / passed / failed / cancelled | The status of a run. _failing_ is a run that still runs and has a failed job. |
| Branch or PR | The column that says `ready PR #864`, `draft PR #865`, `push to main` or `tag v1.12.0`. |
| Machines | The pool machines the run's jobs use, as a short list with a count. |
| Elapsed / Started | Columns of Running now. |
| Took / Ended | Columns of Past runs. |
| Jobs | The word of the row that opens the run's jobs; each job bar says where it ran, `{runner} on {machine}` or `GitHub-hosted`, then `queue {time}`; it says `waits {time}` while queued and its duration at the right. |
| GitHub-hosted | Where a job ran when GitHub ran it on its own runner, not on a pool machine; also in the Machines column. |
| waiting {time} in the queue for a runner on {machine} / a GitHub-hosted runner | The detail of a queued job bar. |
| Result: All, Passed, Failed, Cancelled / Every repository | The filters of Past runs. |
| No run is queued or running on the pool. | Running now when it is empty. |
| No finished run matches. Choose All or another repository to see them. | Past runs when the filters match nothing. |
| No job is queued yet. | The jobs of a run before any job is queued. |


## Information architecture words, LOOK198

Owner decisions D303 to D306 (prototype only). The main menu reads in order of relevance: Repositories, Runs, Jobs (reporting, each with Live and History), then Pool (management: Repositories, Pool configuration, Machines, Runners), Doctor, Analytics, Settings, Help. `/` opens Repositories. The frame's place line is the only breadcrumb: a page draws no trail and no Back link (CRSP715). The layout's own visual (Radar, Timeline, Board cards and so on) is a view of Runs and Jobs, no longer a page.

| Word | Where |
|---|---|
| Repositories | The first menu item (reporting) and a Pool page (management). |
| Live / History | The two pages of Repositories, Runs and Jobs. |
| running / queued / idle | The status of a repository: it has an active run, only queued jobs, or nothing. |
| Active runs / Queued jobs / Last 10 runs / Passed | Columns of the Repositories list; the last 10 runs are marks (a glyph and, for a screen reader, the count in words). |
| View: List, Timeline, {layout visual name} | The view switch of Runs Live and Jobs Live: the same data as a list, a timeline or the layout's visual. |
| Machine / Runner: Every machine, Every runner | The filters of Runs and Jobs; the runner list follows the machine. |
| Show: Every run {n} | The run picker of Runs > Timeline (LOOK226, D373): the lead word and the first chip; its group is named *Runs on the timeline*. A run chip names the whole title, the state, *{done} of {n} jobs done* and the time, as tooltip and screen-reader name. |
| Runs history / Jobs history / Repositories history | The titles of the History pages. |
| Timeline of the jobs / Job timeline / Live log tail / Metrics / Report | Panes of a run page and a job page: where each job ran, the log tail of a live job, its load and, once finished, its report. |
| Waiting for a runner | The first bar of a job timeline. |
| Active jobs / Finished jobs | Titles of the Jobs lists. |
| Pool configuration | A Pool page: Where jobs run, with the modes Only my machines, Only AWS, Only GitHub runners, Mix with priority order and budget. |
| AWS is not built yet. The values below are mock data; Save keeps them in this session only. | The note of the AWS pane. |
| Priority order of the sources / Monthly budget / Wait before a job moves to the next source / Spent this month | The fields of the Mix mode. |
| Machines online / Slots busy / CPU on average / Memory on average / Disk used, the fullest | The overall metrics of Machines. |
| Default settings / Default for every machine / Machines with this value / Apply to all machines | The defaults of every machine; Apply to all machines asks first when some machines differ. |
| Apply {setting} to all machines / Overwrite {n} machines | The dialog that lists the machines that differ, a tick each; the unticked keep their value. |
| CPU budget / Memory budget / Keep free on disk / Clean the workspace | The default settings. |
| System / Memory: Every system, Every memory | The filters of the Machines list (Type retired, D651; Size renamed Memory, D661); memory ranges are Under 16 GB, 16 to 63 GB, 64 GB and more. |
| Slots busy `n of m` | The Machines column, with a small bar. |
| Machine and runner setup issues / Repository issues | The lists of problems from Doctor on Machines and on the Pool Repositories page. |
| No machine or runner has a setup issue. / No repository has an issue. | Those lists when empty. |
| Runners / All runners / Not taking jobs | The Runners page and its columns (Jobs today and Running left in LOOK326). |
| History / Recommendations / Recommendation / Why / Where | Panes and columns of the machine page and the runner page. |
| Turn off / Turn off {repository} | The row action of Setup > Repositories (was Remove, LOOK328). |
| GitHub App / App installed / Webhooks / Owners | The panel of Settings (moved from Shared services). |

## Density words, LOOK199

Owner feedback 07 Dec (prototype only). Resource pages show all their data and settings in compact strips, tables with inline bars and side-by-side panes; no small pane is folded. crsp shows runs, jobs, steps, logs, artifacts and timings itself; a link to GitHub is only a second way to see them.

| Word | Where |
|---|---|
| Run | The facts strip of a run page: result, jobs, queue wait in all, CPU, memory, workflow, commit, event, machines, artifacts. |
| Job | The facts strip of a job page: result, run, runner labels, where it ran, queue wait, load at start. |
| Queue wait | A column of the jobs table of a run and a fact of a job. |
| Download | The button after an artifact: the file comes from crsp. |
| Load / Load now / Running and waiting here | Panes of a job page and a machine page. |
| Approve here / Approve the deployment here | The next step of a job that waits for a fork approval or a reviewer, done from crsp. |
| See it on GitHub | The second way to see a run or a job; never the only one. |


## Settings and Analytics words, LOOK215

Review prototype only (D328); the console takes them when the screens are ported. Source of truth for the prototype: `apps/ci-run-prototype/src/words.ts` (`SETTINGS_WORDS`, `ANALYTICS_WORDS`).

| Where | Words |
|---|---|
| Settings sections | Appearance and sign-in · Updates · Notices and history · Advanced |
| Settings lead | App-wide settings. A change saves at once. Pool and machine values are in Setup. |
| Setting row | Default: {value} · Use the default (shown only when the value differs, LOOK330) |
| Viewer | Only an admin changes settings. · You are a viewer: you can look, an admin changes settings. |
| Updates | Installed · Available · up to date · Update now · Updating |
| Advanced actions | Back up now · Backing up · Export config |
| New settings | Viewers · Sign-in address · Backups · CLI tokens end after · Metrics address · Tray links |
| Audit log | Who changed what, newest first. · When · Who · What · From · People · crsp and machines · No change matches. Choose All or clear the search. |
| Pool configuration | Pool · Pool name · Rename · Type a new name. |
| GitHub App | How crsp talks to GitHub. Webhooks and the App key. |
| Analytics tabs | Overview · Suggestions · Savings · Compare · Charts · Run elsewhere · Run failures |
| Analytics numbers | Could save · Saved · Pass rate · Pool busy · Waiting now |
| Analytics panes | Slower · Waiting why · Runner or code · More |
| Suggestions | Saves · Confidence · Action · open · applied · hidden · Applying · Hide 7 days · Show again · Measured · Why · Now · After · First seen · Nothing to save: every suggestion is applied or hidden. |
| Savings | By repository · By machine · View · Rates: Linux $0.008, Windows $0.016, macOS $0.08 a minute. Public repositories count minutes, not money. |
| Compare | On crsp · GitHub-hosted · Would cost |
| Run elsewhere | Ran on · Cost · Reason · no crsp label · Cloud overflow · not on the pool · Move to the pool · Keep on the pool · Opening a pull request · moved · Every job of the range ran on the pool. |
| Empty | No finished job yet. Analytics fills in as jobs finish. |

## List page tabs words, LOOK216

Owner feedback 07 Dec (prototype). Setup > Machines, Setup > Runners and Pool > Jobs are one page each with tabs; each tab has its own address. No stat cards: the rows hold the numbers and the page lead is the one summary.

| Word | Where |
|---|---|
| List | The first tab of Machines (`/pool/machines`) and Runners (`/pool/runners`): the filters and the table. |
| Default settings | The second tab of Machines (`/pool/machines/defaults`). |
| Issues N | The Issues tab of Repositories, Machines, Runners and Jobs (`/pool/repositories/issues`, `/pool/machines/issues`, `/pool/runners/issues`, `/jobs/issues`); N shows only above 0, with the problem sign and colour; with none the tab says Issues (never Issues 0, LOOK375). |
| Live / History | The first two tabs of Jobs (`/jobs`, `/jobs/history`). |
| Stuck jobs | A pane of Jobs > Issues: waiting jobs no free slot will take (no runner has the labels, the machine drains, too little memory). |
| No job is stuck. Every waiting job waits for a free slot. | Stuck jobs, empty. |
| Failed in the last hour | A pane of Jobs > Issues: failed and timed-out jobs of the last hour. |
| No job failed or timed out in the last hour. | Failed in the last hour, empty. |
| Every failed job | The link from Jobs > Issues to History filtered to failed. |
| Runner setup issues / No runner has a setup issue. | Runners > Issues, and its empty text. |

## Images, GitHub App and time words, LOOK218

Review prototype only (D328; owner decisions D346 to D349, 07 Dec). Source of truth for the prototype: `apps/ci-run-prototype/src/words.ts` (`REGISTRY_WORDS`, `SERVICES_B_WORDS`, `SETTINGS_WORDS`, `TIME_WORDS`).

| Where | Words |
|---|---|
| Images page (`/pool/shared/images`) | Images · Builds · Profiles · Caches · Mirror · Retention · Scans · Settings; a row's build: building, step {n} of {m} · build failed · built {when} |
| GitHub App > Repositories | What the GitHub App sees of each repository. Turn the pool on or off and set its rules on the repository page. · App can see it · Permissions · ok · missing: Actions read · Last delivery · runs-on variables set |
| GitHub App > Settings | Jobs arrive by · webhooks · polling, up to 15 s late (Public repositories left this tab: it lives in Pool configuration only) |
| Settings, top line | Pool values live in Setup: Pool configuration, Machines > Default settings, Agent installers and GitHub App. |
| Setup > Machines | Agent installers (opens Add a machine on its installer files) |
| Time picker | Hours · Minutes · Hour up · Hour down · Minute up · Minute down · {label}, hours and minutes |
| Time picker labels | From · Until (Update window) · At (Backups) · Cleanup time (Images > Settings) |
| Backups | Daily, keep 7 · Daily, keep 30 · Off · Daily {HH:MM}, keep {n} |
| Removed | Update channel · Stable · Beta (D348) · Policy · 2 parallel jobs, normal priority, fork pull requests off (D347) |

## Picker sheet and Doctor words, LOOK219

Review prototype only (D328; owner decisions D350, D357, D358, 07 Dec). Source of truth for the prototype: `apps/ci-run-prototype/src/words.ts` (`DOCTOR_WORDS`, `TIME_WORDS`); the sheet's own labels are in `packages/ui/src/pickers/TimeSheet.tsx`.

| Where | Words |
|---|---|
| Picker sheet (phone, every picker) | the setting's name as the title · the big value (04:00) · Cancel · Done · Hide (the close x) |
| Time sheet | Hours · Minutes · Hour up · Hour down · Minute up · Minute down |
| Doctor, under Passing | {n} suggestions could save {m} min a week (one line, opens Analytics > Suggestions; 1 suggestion could save {m} min a week; hidden when there are none) |
| Removed | Hosted fallback (GitHub App > Settings; Setup > Pool configuration > Mode owns where jobs overflow, D357) |

## Phone menu words, LOOK219

Review prototype only (D328; owner feedback 07 Dec, 393 px). Source of truth: `apps/ci-run-prototype/src/words.ts` (`MENU_WORDS`); the shared defaults are `DEFAULT_PHONE_MENU_WORDS` in `Shell.tsx`.

| Where | Words |
|---|---|
| Menu button (phone) | Menu: {here} (the open area); retired by LOOK224, the bottom tab bar |
| Sheet title | Menu; retired by LOOK224 (the More sheet) |
| Sheet close button | Close (the title bar has the shared cross as well) |
| Sheet, foot | Commands · the app version |
| Page row under the button | {area} sections (the tab list's name for a screen reader) |
| Area with pages | the area's name, the pages under it; a `+` or `-` mark (hidden from speech) |

## Phone tab bar words, LOOK224

Review prototype only (D328; owner decision D367, 07 Dec: "in mobile menu should be sticky in bottom like a mobile app"). Source of truth: `apps/ci-run-prototype/src/words.ts` (`MENU_WORDS`); the shared defaults are `DEFAULT_PHONE_MENU_WORDS` in `Shell.tsx`. The area names are the menu's own (`AREAS`).

| Where | Words |
|---|---|
| Tab bar (phone), its name for a screen reader | Areas |
| Tab bar slots | CRSP · Pool · Setup · Doctor · More (each under its icon; the icon is hidden from speech) |
| More sheet title | More |
| More sheet, its list's name for a screen reader | More |
| More sheet rows | Analytics · Settings · Help |
| More sheet, foot | Commands · the app version |
| More sheet close button | Close (the title bar has the shared cross as well) |
| Page row at the top of the page | {area} sections (the tab list's name for a screen reader) |

## Name suggestions, repository tabs and Add runners words, LOOK219

Review prototype only (D328, D356). Source of truth: `apps/ci-run-prototype/src/words.ts` (`NAME_FIELD_WORDS`, `ADD_RUNNER_WORDS`, `MACHINE_NAME_WORDS`) and `packages/ui/src/components/NameField.tsx`.

| Where | Words |
|---|---|
| Name field | Names from · Default · Comics · Manga · Fruits · Vegetables · Colours · New name · Default name · Pick Comics, Manga, Fruits, Vegetables or Colours first. · It is the default name now. · A runner name has letters, digits, - and _ only. It will be called {name}. · That name is taken in the pool. It will be called {name}. · Names: {list}. |
| Add a machine | Name · How the machine is called in crsp. The default is the name of the computer. |
| Add runners | Add runners · Pick the machine, how many runners and what to call them. crsp makes them, signs them in and keeps them clean after each job. · Machine · Full: it has the most runners it can take. · room for {n} more · {n} slots · How many runners · Size · Type · Name of the runner · Name of the first runner · How the runner is called in crsp. · Open the machine · No runner yet. Add the first one so jobs can run. · Create {n} runner(s) |
| Repository page | Overview · runs-on · Rules · Runners · Advice {n} · All {n} checks pass · {n} of 6 checks need a look · Who runs its jobs · Limits and image · Cloud overflow for this repository · Save rules |

## Grouped lists words, LOOK220

Review prototype only (D328, D361). Source of truth: `apps/ci-run-prototype/src/words.ts` (`WORDS.runAndJob`, `WORDS.time`, `jobCount`) and `packages/ui/src/components/GroupedTable.tsx`.

| Where | Words |
|---|---|
| Column heads | Run and job · Time (a list of live and finished jobs; a live list says Running for, a finished one Took) |
| Count button of a run | 1 job · {n} jobs |
| Runner of a job that no runner took | Waiting for a runner (it waits) · no runner (it ended without one) |
| Row spoken name | {job}, {state}, {time}, on {machine} {runner} · {title} · {workflow} #{n} · {repository}, {state}, {time}, {how it started} |
## Page top words, LOOK222

Review prototype only (D328; owner decisions D363, D364, 07 Dec). Source of truth: `apps/ci-run-prototype/src/words.ts` (`TOP_WORDS`); the shared default of the live word is `LIVE_WORDS.live` (`packages/ui` Live.tsx). A count fact is the number, then the word; one form for one, the other for more (`fact` in `parts.tsx`). The long summary sentences that stood under the titles moved to the Help topic *Live and history* (section *The top of a page*).

| Where | Words |
|---|---|
| Title line facts, Pool | {n} going · {n} waiting · {n} failed (Runs) · {n} finished · {n} failed (Runs history) · {n} running · {n} waiting · {n} stuck (Jobs) · {n} run(s) going · {n} job(s) waiting (Repositories) · {n} repository / repositories (Repositories history) |
| Title line facts, Setup | {n} repository / repositories · {n} needs you / need you (Repositories) · {n} machine(s) · {n} needs a look / need a look (Machines) · {n} runner(s) · {n} busy · {n} idle · {n} not taking jobs (Runners) · {n} repository / repositories · {n} permission(s) missing (GitHub App) · {n} of {all} images up to date · {n} failed (Images) |
| Title line facts, other areas | {n} run(s) active · {n} job(s) active · {n} machine(s) online · {n} needs you / need you (CRSP) · {n} to fix · {n} pass (Doctor) · {n} change(s) to make · {n} job(s) waiting (Analytics) |
| Live dot | live {time} on a wide screen, the dot and {time} on a phone; its name, tooltip and the line a press shows are the page's live sentence (Live. Last change {time}, from the runner (GitHub confirms in a few seconds).) |
| Help, Live and history | The top of a page · Next to the title are the counts of the page: what runs, what waits and what failed. A count in colour is one that needs a look. · The dot after them is live, with the time of the last change. Point at it, or press it, to read where that change came from. · Under the title is one row: the Live and History switch, the view (List, Timeline or the picture), then the filters, and the number of rows they leave. |

## Sort words, LOOK223

Review prototype only (D328, D366). Source of truth: `packages/ui/src/components/TableSort.tsx` (`DEFAULT_TABLE_SORT_WORDS`), listed in `apps/ci-run-prototype/src/words.ts` (`SORT_WORDS`).

| Where | Words |
|---|---|
| Head button name (screen reader) | Sort by {column} · Sort by {column}, ascending · Sort by {column}, descending |
| Marks | ▲ ascending · ▼ descending · ↕ sortable, not sorted (faded) |
| Phone control | Sort: {column} ▲ / ▼ · Sort ↕ (no sort yet) |
| Phone sheet | Sort (title) · Sort by (the columns) · Direction: Ascending ▲ · Descending ▼ · Cancel · Done |

## Remove runner and Remove machine words, LOOK229

Review prototype only (D328; owner decision D379, 07 Dec: "Wizard for both"). Source of truth: `apps/ci-run-prototype/src/words.ts` (`REMOVE_WORDS`). Remove on the action bar of a runner or machine page opens the wizard at its own address; the bar no longer asks inline. The shared Wizard part draws the step names, Back, Stop, Try again, Start again and the busy primary.

| Where | Words |
|---|---|
| Steps | Choose · Review · Removing · Done |
| Titles and leads | Remove {runner} · The runner leaves the pool and GitHub. {machine} and its other runners stay. · Remove {machine} · Every runner of the machine leaves the pool and GitHub. Its job history stays. |
| Choose | Pick what happens. Nothing changes until you press Remove on Review. · {job} runs on {runner} now, for {time}. · {n} job(s) run(s) on {machine} now: · No job runs on {runner or machine} now. · Its running job(s): Wait for it / them to finish (Removing starts when the last one ends. New jobs go to other runners.) · Stop now (GitHub marks a stopped job cancelled. Run it again from GitHub.) |
| Choose, machine | crsp on {machine}: Uninstall crsp from the machine (Removes the crsp service, its folders and its settings.) · Only forget it (crsp stays installed and stopped. Add a machine brings it back.) · {machine} is offline: crsp can only forget it. · Images and caches: Keep them ({size} stays on the disk.) · Delete them, frees {size} (Runner images {size}, tool cache {size}, work folders {size}.) · Next · Cancel |
| Review, runner | This is what Remove does. · {job} finishes first. / {job} is stopped now. · {runner} is deregistered from GitHub. · Its job container is removed. / Its VM clone is removed. / Its runner service and work folder are removed. · Its slot on {machine} is free: {n} runner(s) take(s) jobs there after. · Add runners brings it back. · Remove {runner} |
| Review, machine | Running jobs finish first. / {n} running job(s) is / are stopped now. · {n} runner(s) is / are deregistered from GitHub: {names}. · {n} slots leave the pool; {n} stay on your other machines. · crsp is uninstalled from {machine}. / crsp stays installed on {machine}, stopped. Add a machine brings it back. · Images and caches stay ({size}). / Images and caches are deleted ({size}). · What stays: the job history, logs and analytics of the machine. · Remove {machine} |
| Removing | Removing (busy primary) · {step}: {n} of {all} · Let the running job(s) finish · Stop the running job(s) · Deregister {runner} · Remove the container / Remove the VM clone / Remove the runner service · Free the slot · Uninstall crsp · Stop crsp on the machine · Delete images and caches · Take it off the pool · This last step cannot stop. |
| Paused, stopped, failed | Waiting for the running job(s) to end. Removing goes on by itself when it does. · Stop the job now · Stopped. What finished stays; Continue picks up where it stopped. · Continue · GitHub did not answer (503). The runner is still registered; nothing else was changed. · {machine} stopped answering while crsp was uninstalled. Its runners are off GitHub; Retry finishes the rest. · Retry (failed primary) |
| Done | {runner} is removed: off GitHub, its slot on {machine} is free. · {machine} is removed: {n} runner(s) off GitHub, its slots are off the pool. · Finished earlier. This is what the log kept. · Back to runners · Back to machines |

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

## Turn on the pool, Review and Done words (LOOK370)

Prototype only. The words live in `screens/runnermodel/words.ts` (`MODEL_WORDS`) and `screens/crsp/setup/repositories/words.ts`.

| Where | Words |
|---|---|
| Repositories list, tick | Tick {repository} to turn it on (accessible name of the box; only a row that does not use the pool has one) |
| Repositories list, action bar | Nothing selected · {n} selected · Turn on · Turn on {n} · reason: Tick at least one repository under Not using the pool. |
| Repository page, header action | Turn on (opens Turn on the pool at Review, Done comes back to the page) · Turn off (Use pool and Stop using pool are retired everywhere, D655) |
| Review guide | Where each job will run, and the answers that need you. |
| Pane, table caption | Where the jobs run · lead: Each repository gets one setting for each system. Its code and workflows stay as they are. |
| Columns | System · Repository · Jobs · Runs on · State |
| Runs on | Ephemeral container per job on {machine} ({sizes}), up to {n} at once · No machine with Docker runs Linux jobs yet · New persistent runner on {machine}, size {size} · Persistent runner on {machine} · GitHub-hosted, as today · No machine runs {system} · A public repository never uses persistent runners · No persistent {system} runner |
| State | ready · adds a runner · not on the pool · waits · runs on the pool · waits for its runner · setting not saved |
| Pane | Your answers {n} |
| Answer | {system} jobs of {repository} ({n} jobs) · Add runner · GitHub-hosted · Wait |
| Answer help | No persistent {system} runner yet. Recommended: add one on {machine}. · No persistent {system} runner yet. Recommended: add one, on the machine you pick. · No machine runs {system}. Recommended: GitHub-hosted, as today. GitHub bills the minutes to the owner. · A public repository never uses persistent runners. Recommended: GitHub-hosted, as today. |
| Pane | Not moved to the pool {n} |
| Not moved lines | {repository}: {n} jobs name {label}, so they stay on GitHub-hosted until the switch pull request is merged. (Open switch pull request) · {repository}: crsp cannot tell where {n} jobs run ({what}). (Open Doctor) |
| Done sentence | The pool is on for {n} repositories. {n} jobs run on the pool now. · {n} jobs on {system} wait until the persistent runner on {machine} is online. (Open Runners) · {n} jobs wait: no machine can take them yet. · The setting of {repository} is not saved yet: its jobs still run on GitHub-hosted. Run Turn on again to save it. |
| Done, next | What now? · Push a commit or re-run a job: its jobs that use the pool show in Pool, Queue. · Open the pool queue |
| Removed (Turn on Review) | What the pool will do (pane, repository list, sentence, Show the details) · What {repository} needs (one pane per repository) · crsp read the workflow files. One Apply does all of this; nothing changes before. · the tick rows Add 1 persistent {system} runner on {machine}, size {size} and Run it on GitHub-hosted instead · crsp reads the workflow files of each repository and says what the pool will do. Nothing is written yet. (guide of Turn on) |
| Removed (Turn on Done) | the per-repository Result list and progress rows, and the Settings / Runner / Labels facts of What now? |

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

## Runner model words (LOOK368, LOOK372)

The words of the runner model (owner D87 to D100, D646 to D652): Linux jobs run in a fresh container each time; Windows and macOS jobs run on a kept runner, cleaned between jobs. There is no runner Type question anywhere. One source in the code (`screens/runnermodel/words.ts`).

| Where | Words |
|---|---|
| Sizes (D647) | Small (2 CPUs, 4 GB) · Medium (4 CPUs, 8 GB) · Large (8 CPUs, 16 GB) |
| Machines list, columns (D651) | Jobs it runs · CI budget |
| Machines list, one system | Linux: ephemeral containers · Windows: {n} persistent runners · macOS: no persistent runner yet |
| Runner kind (runner page "Runs as", job facts, Pool map) | Persistent runner · Ephemeral container; job facts: persistent runner, cleaned between jobs · ephemeral, a container for every job |
| Machine settings, where jobs may run | Docker: fresh containers for Linux jobs · The machine itself: persistent runners · Tart VMs: persistent macOS runners |
| Add runners count | Runners to add; help: Each persistent runner runs one job at a time. Room line: Room for {n} more {size} runners on {machine} ({g} GB and {c} CPUs each). |
| Add a machine, Windows with Docker in WSL2 (D650) | Question unchanged: Run Linux jobs in ephemeral containers on this machine? Help: Docker runs in WSL2 here. Linux jobs run in its containers; Windows jobs keep running on Windows itself. Choices: Yes, a fresh container for each job (recommended) · No, this machine runs only Windows jobs |
| Review, no machine of the system (D648) | No machine runs {system}. Recommended: GitHub-hosted, as today. GitHub bills the minutes to the owner. Or add a {system} machine; until then the jobs wait. Choices GitHub-hosted (preselected) · Wait; link Add a machine (opens Add a machine with that system picked) |
| Review, too large (D649) | Label: {system} jobs of {repo}, size {size} ({n} jobs). Help: Size {size} needs {c} CPUs and {g} GB, more than any machine's CI budget. Recommended: GitHub-hosted, as today. Or raise a budget, or add a bigger machine, in Machines. Choices GitHub-hosted (preselected) · Wait; link Open Machines. Table: GitHub-hosted, as today (size {size}) · Size {size} is larger than every CI budget (largest: {c} CPUs and {g} GB on {machine}) |
| Job waits, too large (D649) | Size {size} ({c} CPUs, {g} GB) does not fit any machine's CI budget: the largest takes {size}. Raise a machine's budget or add a bigger machine, or run it on GitHub-hosted. Buttons Open Machines · Run it on GitHub-hosted |
| Help, How jobs run, and sizes | Title "How jobs run, and sizes"; sections How jobs run · Sizes · Ephemeral containers and persistent runners. Term "How jobs run" replaces "Runner type". |
| Repositories list, Runs on (LOOK373, D651) | Ephemeral container (a public repository) · Persistent runner or ephemeral container (a private one) · GitHub-hosted (the pool is off). Retired: Any runner (default), Ephemeral only. |
| Machines list, Memory filter (LOOK373, D661) | Label Memory; Every memory; ranges Under 16 GB · 16 to 63 GB · 64 GB and more. It replaces the Size filter: it measures the machine's memory, not a job size. |
| Sizes (LOOK373, D660) | Only Small, Medium and Large. There is no xl size. |
| Machine budget (LOOK373, D658) | No pool-wide default budget: each new machine starts on its own measured recommendation (Jobs may use {c} of {C} CPUs and {g} of {G} GB). Help says the limit is set for each machine, never as a percent. |
| Too-large jobs (LOOK373, D659) | Routed by a per-size setting, for example CRSP_RUNS_ON_WINDOWS_LARGE; the Review writes the owner's choice into it. |
| Retired words (D651) | Runner type · Persistent · Ephemeral · Most at once · Most ephemeral runners at once · one-job · Runners live as · the Machines list Type filter (Docker containers, Tart VMs, Host runners, Other virtual machines) |

### Setup tabs (LOOK374)

| Where | Words |
|---|---|
| Setup tab row | Pool · Repositories · Machines · Runners (Pool configuration is retired as a name) |
| Pool page head | Pool · Where the jobs of your repositories run. · tab row label Pool sections |

### AWS machines words (LOOK380, D669)

Two ways to use AWS, drawn so the owner can pick one. Both run in the owner's own AWS account.

| Where | Words |
|---|---|
| Cloud connectors, section | AWS overflow |
| Cloud connectors, AWS overflow lead | When no crsp machine can take a job, crsp starts one AWS machine for that job. The machine takes the job, then it is ended: nothing is kept and nothing runs while there is no job. You pay AWS for the minutes it ran. |
| Connect steps (label How to connect AWS) | In AWS, open IAM and create a role that trusts crsp. Use the external ID below. · Give the role the permission to start and end EC2 instances that carry the tag crsp-controller. · Paste the role ARN below and press Connect AWS. |
| Connect fields | External ID (a copy block, built at run time) · Role ARN. Help: It looks like arn:aws:iam::123456789012:role/crsp-overflow, with your own 12 digit account number. |
| Connect buttons and states | Connect AWS · Connecting · Disconnect AWS · Status not connected, connected · Facts Status, Account, Role ARN, Spent this month |
| Wrong ARN | That is not a role ARN. It looks like arn:aws:iam::<12 digits>:role/<name>. |
| Disconnect question | Title Disconnect AWS? Lines: crsp ends every overflow machine it started and forgets the role. · Jobs then go to the next target. The role stays in your AWS account until you delete it there. Button Disconnect AWS, busy Disconnecting |
| Limits, pane | Limits |
| Limits, fields | Region (help: Where the machines start. Pick the region nearest to your repositories.) · Machine for small, medium and large jobs (help: The instance type that runs a job of this size.; choices read c7i.xlarge (4 CPUs, 8 GB, $0.18 an hour)) · Most machines at once (help: When this many are running, a job waits for the next target.) · Most money a month, USD (help: In dollars. crsp starts no new machine once the month has spent this much.) · Order against GitHub-hosted (help: Which target a waiting job tries first.) choices Try AWS first, then GitHub-hosted · Try GitHub-hosted first, then AWS |
| Limits, save | AWS overflow saved. · Unsaved change · Saving · Could not save. {reason} · Cancel · Save |
| Overflow machines now | Pane Overflow machines now. Columns Job · Size · Instance type · State (starting, running, ending) · Age · Cost so far. Under it: Each one is a virtual machine for one job. Nothing is kept between jobs. |
| Overflow machines, empty | No overflow machine is running. · A machine appears here when a job waits and no crsp machine can take it. |
| Add a machine, way | Cloud machine (AWS), beside Run a command, This PC, Over SSH, Installer file. Step 1 is the same for every way: How it joins and System. On AWS, macOS is disabled: macOS needs a dedicated Mac host in AWS, which crsp does not start. Step list: Machine, Config, Review, Joining, Done for Over SSH and Cloud machine; Machine, Review, Joining, Done for the others. Review adds the fact Image. |
| Cloud machine, Config (step 2) | Shown only for ways that need values (Cloud machine, Over SSH); other ways skip it. Lead on step 1: crsp starts an EC2 instance in your AWS account. It joins the pool like any machine and keeps its caches between jobs. It runs, and AWS bills it by the hour, until you stop it. Pane Cloud machine. Fields Region (Where the instance starts.) · Size (The instance type, with its CPUs, memory and price.) · How many (Each one is a machine of its own. From 1 to 10.) No image question: the image follows the System pick. |
| Cloud machine, not connected | AWS is not connected. Connect it once, then add cloud machines here. Link Open Cloud connectors. Next says: Connect AWS first, in Setup > Pool > Cloud connectors. · Enter a count from 1 to 10. |
| Cloud machine, Review | Guide: Check the instance and what it costs, then start it. Nothing is started yet. Facts Region · Image · Size ({n} x {type} ({c} CPUs, {g} GB each)) · Cost while it runs ({price} an hour) · How it joins (crsp starts it with the join command in its start-up data). Line: Next crsp starts the instance in AWS with the join command in its start-up data. Nothing runs in AWS before you press the button. Primary Start the instance, busy Starting in AWS |
| Cloud machine, Joining | Guide: crsp starts the instance in AWS and waits for its agent to join. Lines: Starting the instance in AWS. · The instance is starting. The agent on it joins the pool by itself. Steps: Starting the instance in AWS · Agent joining · Runners created · Machine ready |
| Cloud machine, Done | The machine joined the pool. Facts Name · System · CPU · Memory · Instance ({n} x {type} in {region}) · Cost ({price} an hour). Note: It keeps running and costs money until you end it. To stop it, terminate {ids} in the AWS console, or remove the machine in Machines. |
| Cloud machine, Stopped | Stopped. The instance is ended in AWS and no machine joined. Start again to try once more. |
| Add runners, step 1 | Fields in order: Machine (each machine in the pool with its systems, then AWS: Cloud machines in your AWS account; AWS disabled until connected: AWS is not connected. Connect it once, then add cloud machines here. Setup > Pool > Cloud connectors.) · System (only after a machine is picked, only the systems it runs; on AWS Linux and Windows, macOS disabled: macOS needs a dedicated Mac host in AWS, which crsp does not start.) · Size · count. Muted line on AWS: {Size} runs on {type}: {c} CPUs, {g} GB, {price} an hour each. |
| Add a machine, order (D673) | Steps in order: Where, System, How it joins, Config, Review, Joining, Done; only the steps that apply are listed. Where: Local machine (A computer you run: crsp joins it with a command, an installer file, SSH, or this PC.) or Cloud machine (AWS) (crsp starts it in your AWS account and joins it by itself.); nothing is preselected; Next disabled until a pick: Pick where the machine runs first. Cloud machine disabled until AWS is connected: AWS is not connected. Connect it once, then add cloud machines here. How it joins is only for Local machine and is left out for AWS. Guides: Choose where the machine runs. Nothing is installed yet. · Choose the system of the machine. Nothing is installed yet. · Choose how the machine joins the pool. Nothing is installed yet. |
| Add runners, order (D674) | Steps: Machine, System, Size and count, Review, Registering, Done. No machine is preselected; Next disabled until a pick: Pick a machine first. Guides: Choose the machine the runners go on. Nothing changes yet. · Choose the system of the runners. Only what this machine runs can be picked. Nothing changes yet. · Choose the size and how many persistent runners. Nothing changes yet. |
| Add runners, AWS | Review facts Machine · System · Size · Instance · Cost while it runs. Primary Start {n} cloud runner(s). Done: {n} cloud runner(s) starting in AWS. Facts Name · Instance · Cost. |
| Help topic | Title AWS machines: pay per job, or always on. Intro: Two ways to use AWS. Both run in your own AWS account. Headings AWS overflow: pay per job · Cloud machine: always on. Overflow: crsp starts one machine for one waiting job and ends it when the job ends. Cost: only the minutes a job ran. Nothing runs, and nothing is billed, while no job waits. Caches: none are kept. Every job starts on a clean machine. Best for: a few jobs now and then, when your own machines are full or off. Cloud machine: crsp starts an instance that joins the pool like any machine and stays until you stop it. Cost: by the hour, all the time it exists, with or without jobs. Caches: they stay warm between jobs, so builds start faster. Best for: steady work that needs a bigger or different machine than yours. Links Open Cloud connectors · Add a machine |

## Machine page tab words (LOOK385)

The tabs of one machine page in Setup (owner D680). One source in the code (`MACHINE_TAB_WORDS` in `screens/runnermodel/words.ts`).

| Where | Words |
|---|---|
| Tab row (label: Machine sections) | Overview · Runners · Events (LOOK413, owner D771; was Overview, Runners, Settings, Disks, Events, Actions) |
| Runners tab, a machine that keeps no runners | This machine keeps no runners. Linux jobs run here in a fresh container each, so they need no runners. Windows and macOS machines add: "Windows jobs run on persistent runners. Add them with Add runners." Button: Add runners |
| Overview, issues | "1 issue · Open in Doctor" (links to Doctor); "{n} issues · Open in Doctor" |
| Events tab | Events on this machine · When · What · "Nothing has been recorded for this machine yet." |

## WSL memory cap on the machine page (LOOK388)

Under the CI budget on the Settings tab of a Windows machine whose Linux containers run in WSL2 (owner D683). One source in the code (`MACHINE_TAB_WORDS.wslTitle` in `screens/runnermodel/words.ts`; the rest are the words of the pool size section in `screens/machines/PoolSize.tsx`).

| Where | Words |
|---|---|
| Heading | WSL memory cap |
| Facts | WSL memory cap now (a size, or "not set (WSL takes half of the PC)") · Recommended WSL memory cap |
| Needs you line | The WSL memory cap ({cap}) is more than the PC can spare after what it uses ({gb}). |
| Lines to copy (label: Recommended .wslconfig lines) | `[wsl2]` then `memory={n}GB`, with Copy |
| Note | Copy these lines into .wslconfig in your user folder. crsp does not change that file. WSL must restart for a change to apply: run wsl --shutdown, with no job running. |

| Machine Events tab, one timeline (LOOK388) | Columns When · What · Lasted · Why / Who. Lead line: "The newest 50 times of the last 30 days, and what was done on this machine:". Empty (a brand new machine): "Nothing has been recorded for this machine yet. It is new: its first events show here." Overview Uptime link: "See every time it took no jobs". |

## Where jobs run (LOOK388)

Settings tab of a machine page (owner D689). One source in the code (`BACKEND_WORDS` in `screens/runnermodel/words.ts`).

| Where | Words |
|---|---|
| Section | Where jobs run |
| Group titles | Linux jobs run in · Windows jobs run on · macOS jobs run on |
| Choices | Docker: a fresh container for each job · Podman: a fresh container for each job · nerdctl: a fresh container for each job · WSL 2: where Docker runs on this PC · Hyper-V: a Windows VM, one ready · Tart: a macOS VM, one ready · This machine itself: persistent Windows runners, cleaned between jobs · This machine itself: persistent macOS runners, cleaned between jobs · This machine itself: a persistent Linux runner (no container engine here) |
| Help under a choice | Version {n}; or the plain reason it cannot be used (for example "Docker is not installed.") |
| Needs you line | {names} is installed and works on this machine, but is not turned on. Tick it and press Save so this machine can run its jobs. Button: Tick {names} |
| Overview line, issues | 1 issue needs a look · {n} issues need a look (links to the Issues tab) |
| Issues tab, none | Nothing on {machine} needs a look. |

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
| Review, container question (D711) | Run Linux jobs in ephemeral containers on this machine? Yes, a fresh container for each job (recommended) · No, keep a Linux runner on the machine (Windows: No, this machine runs only Windows jobs). With No on Linux: Install Docker too, for jobs that use containers (on by default). The admin-rights list follows the answer: Install Docker Engine from download.docker.com, if it is not there. Get ready does this after the join. (Windows: Install WSL 2 and Docker Engine in it, if they are not there. Get ready does this after the join.) The Runner types row says A Linux runner on the machine with No. |
| Get ready, per item | Pane titled with the item (Docker engine, WSL 2, Docker in WSL 2, Linux runner). Line: {what and from where}. Version {version}. Steps with Done, {n} s · Running, {n} s ({done} of {total} MB) · Waiting · Failed after {n} s. Docker on Linux: Add Docker's package source · Download · Install the packages · Start the service · Let the runner user use Docker · Test: run a small container. WSL 2: Turn on WSL · Install the Linux kernel update. Docker in WSL 2: Install Docker Engine in WSL 2 · Test: run a small container. Linux runner: Register the Linux runner. |
| Get ready, progress | The bar is the steps done of all the steps, the download by its bytes, never full before the end. {n} s so far, about {m} min left. Fold Show the output (the last lines of the install output, monospace, scrolls inside its box). Primary Install for me (busy: Installing…). |
| Get ready, failure | Stopped at "{step}". {reason in plain words} Button Try again (also the primary). |
| Get ready, nothing to install | Nothing needs installing on {name}. Everything its jobs need is there. |
| Busy button | A busy button is locked and its glyph is ◐, not a play arrow. |
| Done, the machine | The facts are the machine just added: Name, System, CPU, Memory, Set up by crsp ({what}, installed by crsp), Backends found. Done never raises a software or job-system message. |
| Done, Linux | Containers: Linux jobs can run on {name} now: each starts in a fresh container. There is nothing else to set up. Persistent runner: 1 Linux runner is ready on {name}. Buttons: Open the machine (primary), Add another machine. |
| Done, Windows or macOS | Buttons: Set up runners (opens Add runners with this machine chosen), Open the machine. |
| Machine page, more than one job system | crsp uses {name} for these jobs. It is the one Get ready set up. |

## Runners from the machine words (LOOK393)

Owner D712 to D717 (15 Dec). Runners are made on the machine, not in a stand-alone wizard. One source in the code (`KEPT_WORDS` in `screens/runnermodel/words.ts`; the fleet list words are `RUNNER_WORDS` in `crsp/setup/runners/words.ts`). The Add runners wizard and every button that opened it are gone; its old address goes to the machine's Runners tab when it names a machine, else to Setup > Machines.

| Where | Words |
|---|---|
| Add a machine, Review (Windows or macOS, D712) | Field Persistent runners (about): the number, with the room line under it (Room for {n} more {size} runner on {name} ... Recommended: {n} ...) and the help "About means an estimate from what the scan found. Joining checks the real room on the machine." Field Size (Small, Medium, Large). Tick None for now (help: The machine joins with no persistent runner. Add them later on its Runners tab.). The part is the same one the Runners tab uses. |
| Add a machine, Done | Pane Persistent runners: "{n} persistent runners made on {name}." and the runners table. When fewer fit: "{asked} asked, {fits} fits: {name} has room for {fits} more {size} runners. Make room, then add the rest on its Runners tab." None made: "No persistent runner was made on {name}. Add them on its Runners tab." Buttons: Open the machine (primary), Add another machine. Set up runners is gone. |
| Machine Runners tab, Windows or macOS | Pane Runners with the table; each row has Change size and Remove. Pane Add runners: Runners to add (Each persistent runner runs one job at a time.), the room line, Size, button Add {n} persistent runner(s) (busy: Adding runner {i} of {n}). Done: "{n} persistent runner(s) added to {name}." A link that fills the form says: "The link filled in the number, the size and the labels. Change them if you like, then press Add." and Labels: {labels}. Disabled: No room for another {size} runner on {name}. Choose a smaller size, or make room on the machine. / Add at least 1 runner. No machine is picked: the page is the machine. |
| Machine Runners tab, Change size (D716) | Pane "Change the size of {runner}": Size, help "crsp drains the runner, then makes it again at the new size. A running job finishes first.", Save (busy: Saving), Cancel. Save disabled on the same size: It already has this size. The row says "Draining, then recycled at {Size}; a running job finishes first" until it is done; its Change size is disabled meanwhile: Its size is changing. A table whose rows are all persistent Linux runners crsp placed has the action column titled Action. |
| Machine Runners tab, Linux (D712, D717) | No Add form. One line: "Linux jobs run in a fresh container each time, up to {n} at once." Persistent Linux runners crsp placed for repositories that keep caches show as read-only rows tagged "For Keep caches" with the words "Placed by crsp" in place of the buttons, and the line "Linux jobs on this machine use the runner below, which crsp placed itself. It has no Add or Remove." |
| Setup > Runners, the fleet list (D713, D714) | Read only. Filters State (online, offline, paused), System, Machine, Size; search box "Search runners" (Name or label). The Machine cell opens that machine's Runners tab. Select all {n} and Clear. Bar: status "{n} selected" (else "Tick runners to pause or resume them."), Resume {n} runners, Pause {n} runners. Disabled: None of the ticked runners can be paused. / None of the ticked runners is paused. No Add and no Remove. Empty: "No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none." with Open Machines. |
| Links that opened Add runners (D715) | Repository needs and Doctor fixes open the Runners tab of the machine the controller picks, with the Add form open and filled from the link (number, size, labels). When no machine of that system exists: "No machine runs {system} jobs yet. Add one, and its runners come with it." with the button "Add a machine for {system} jobs". The Repositories no-capacity message has Open Machines. |

## Settings groups words (LOOK399, D727, D728)

Settings home has eight frames, in this order, each titled with its count: You (Look, Stay signed in) · People and access (Users, Sign-in address, CLI tokens, Tray links) · Updates (Update window, Agent installers) · Notices (Notices) · GitHub (GitHub App key, Webhooks) · Data and history (Keep job history, Log retention, Backups, Config export, Audit log) · Network (Network ports, Scan the local network, Metrics) · Jobs (Defaults for new machines, Cloud overflow). Two columns on a wide screen, one on a narrow one. There is no Advanced frame.

| Where | Words |
| --- | --- |
| Look row | "{Layout} · {Colour scheme} · {mode}", for example "Terminal · Tokyo Night · system" |
| Stay signed in row | "1 hour", "2 hours" (never "1 hours") |
| Defaults for new machines (was Budgets) | Row line: "Job slots 4, longest wait 10 min; each machine's Budget tab can change it". Page lead: "Used when a machine is added: how many jobs run at once and the longest a job waits for a slot. Each machine's Budget tab overrides it." Section: "Defaults for new machines". Text: "crsp uses these when a machine is added. Each machine's Budget tab overrides them for that machine. A machine that already joined keeps its own, so no runner restarts and no running job is waited for." |
| Cloud overflow row | End word "Open"; it opens Setup, Pool configuration, Cloud connectors. The setting lives only there; the old address /settings/cloud opens that tab. |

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

## Settings home tabs, LOOK400 (owner D729)

Settings home is five tabs, like the machine page, the repository page and Settings > Look. The tab is in the address (`?tab=`); You is the page without it, so every old link to /settings still works. Each tab shows its groups as frames stacked in one column, each titled with its row count, with no gaps. The "Last change ... Open the audit log" line stays under the frames on every tab. A setting's page has the frame's trail "Settings > {setting}"; Settings goes back to the tab that holds the setting.

| Tab (label shows its row count) | Frames |
| --- | --- |
| You | You (Look, Stay signed in) |
| Access | People and access (Users, Sign-in address, CLI tokens, Tray links); GitHub (GitHub App key, Webhooks) |
| Updates and notices | Updates (Update window, Agent installers); Notices (Notices) |
| Data | Data and history (Keep job history, Log retention, Backups, Config export, Audit log) |
| Network and jobs | Network (Network ports, Scan the local network, Metrics); Jobs (Defaults for new machines, Cloud overflow) |

| Where | Words |
| --- | --- |
| Tab row label | "Settings sections" |
| Tab labels | "You 2", "Access 6", "Updates and notices 3", "Data 5", "Network and jobs 5" |
| Help, Settings topic | Intro "Settings has five tabs. Each setting has its own page. Press its name to change it there." One heading per tab; under it each group's name in bold and its settings, one line each. |

## Setting defaults, LOOK402 (owner D730, D731, D732)

One rule for a setting row. A row shows "{Scope}: {value}" and "Use the default" only where something really follows a parent: a repository's settings follow the pool, a runner's "Keep downloaded dependencies" follows the pool, and a machine's Budget follows Settings > Defaults for new machines. Everywhere else (the pool page, Settings pages, Defaults for new machines itself, any other user of the row) the row is the plain field. When its value differs from crsp's own factory value, one quiet line sits under it with a small Reset; when it matches there is no line. A switch gets no line: the switch is the way back. Frames never fold: every field of a frame is open.

| Where | Words |
| --- | --- |
| Plain row, value differs from the factory value | "crsp's default is {value} ·" then the button "Reset" (accessible name "Reset {setting} to crsp's default"). Not shown when the value matches, nor for a switch. |
| Row that follows a parent | "{Pool default}: {value}" and "Use the default" (unchanged, LOOK211). |
| Pool > Configuration > Pool | Pool name, Public repositories (switch, no line), Job timeout ("crsp's default is 30 minutes"), Queue order ("crsp's default is Fair share"). |
| Pool > Configuration, Kept runners and warm pool | Frame open, no summary line: Start a kept runner clean after, Or after, Warm Windows runners, Warm macOS runners. |

## Job timeout and warm runners, LOOK403 (owner D733, D734)

The Pool page says what crsp does when a job passes its timeout, and carries the one switch that decides it. Warm runners are dropped: crsp keeps no pre-started runners to set.

| Where | Words |
| --- | --- |
| Job timeout, switch off (crsp's default) | Line "crsp reports a job that runs longer; it does not stop it." and the switch "Stop the job at this time". |
| Job timeout, switch on | Line "crsp stops a job that runs longer." The switch is the same value as the timers setting `enforce`. |
| Kept runners frame | Title "Kept runners" (was "Kept runners and warm pool"). Rows: Start a kept runner clean after, Or after. The Warm Windows runners and Warm macOS runners rows are gone, with their help text. |

## Doctor tabs, LOOK406 (owner 16 Dec)

The Doctor page has two tabs, like the machine and repository pages. The tab is in the address (`?tab=checks`; none is To fix) and Back returns to the tab before. The More section (last check, webhook facts) and the link to suggestions are removed.

| Where | Words |
| --- | --- |
| Tab 1 | "To fix N" (the issues; "To fix" with no count when there are none; problem mark when there are some). Empty: "Nothing to fix. Every check passes or only gives a note." |
| Tab 2 | "Checks N", N = every check that ran (pass, warning, failed). One table, no folds. Note: "Every check that ran, with its result. A failed check can feed one issue on the To fix tab." |
| Checks columns | Status (pass, warning, failed), Area, What it checks, Machine or item, Result, Issue ("See issue" on a failed or warning row; it opens To fix with that issue in view). Sorted failed, then warning, then pass; then by area. |
| Areas | Pool, GitHub and webhook, Repositories, Machines, Runners, Images and caches. A check never makes an area name of its own (no "Clock-gameroompc"); the machine or item goes in its column. |
| Title line | "N to fix · L warnings · M checks": issues, not checks (LOOK410, D752); warnings only when above 0. |
| Issue made of several checks | The issue row ends "(from N checks)" when N is more than 1. |
| Run checks again | Stays reachable on both tabs (page action beside the title, or the action bar). |

## Where jobs run, LOOK407

Owner D735 to D745 (16 Dec). Prototype only. Setup > Pool configuration tabs: Pool, GitHub App, Images, Job sizes (LOOK460), Where jobs run, GitHub-hosted runners, AWS. "Cloud connectors", "Cloud overflow", "Hosted fallback" and the Mode frame are gone; a repository has no setting for this (every repository follows the pool).

| Where | Words |
|---|---|
| Tab names | Where jobs run · GitHub-hosted runners · AWS. GitHub-hosted runners and AWS are normal tabs whatever the place's state (LOOK447, #415, #416): no tab is dimmed or struck through. A place that is off starts its page with a Note and the button "Open Where jobs run". |
| Rule (lead) | Your machines first, for $0. When they can't take a job, the next place in the list that is on and has money left. |
| Pane | When jobs leave your machines |
| Trigger 1 | Send jobs on when no machine for their system has been up; field "Minutes with no machine up"; default "On, after 3 minutes" |
| Trigger 2 | Send a job on when it has waited while machines are busy; field "Minutes waited"; help "It takes effect for the next jobs of the repository; a job already queued for your machines stays there."; default "On, after 10 minutes" |
| Missing system | A system no machine in the pool offers, for example macOS. Choices: "Don't run: those jobs fail" (default; "The job fails at once with a plain reason, and Doctor shows an issue that points here.") and "Send them to the places at once". |
| Places pane | Places, in order. Lead: "Your machines are always first. Move the others to change the order. crsp warns at 75 and 90 percent of a limit, and skips a place that has reached its limit." Columns: #, Place (On/Off switch and name), Runs, Money this month (bar: "$15.30 of $20.00 (77%)" or "$x, no limit"), Move (up, down), row action Change / Set up. Rows: Your machines (always first, "$0, always"), GitHub-hosted runners, AWS, Other runners by label. |
| Other runners by label | Frame shown while on: Label, Price per minute (USD), Most money a month, Runs Linux / Windows / macOS. |
| Money limit | Most money a month. In dollars. 0 means no limit. At the limit crsp skips this place and tries the next one, then waits. Set in each place's own tab (Other runners: its frame). |
| Where jobs go now | Table: Repository, Jobs go to, Why. Empty: Every job runs on your machines now. Failure row: "Not run, the jobs fail"; why "No machine offers macOS, and the pool is set to not send those jobs away. Change it above, or add a Mac machine." |
| Save | One bar "Where jobs run": Cancel, Save; "Where jobs run saved." |
| GitHub-hosted runners tab | Money this month, Most money a month (default $20.00), Systems it runs (default Linux, Windows), Runner labels (Label for Linux / Windows / macOS, empty = ubuntu-latest, windows-latest, macos-latest). Saved: "GitHub-hosted runners saved." Off: the page starts with the Note "GitHub-hosted runners are off in Where jobs run, so no job goes to them." + Open Where jobs run (LOOK447). |
| AWS tab | Connect, Limits (region, machine per size, most machines at once, Most money a month), AWS machines now. No order field. Off: the page starts with the Note "AWS is off in Where jobs run, so no job goes to it. The account stays connected." (no account: "AWS is off and no account is connected. ...") + Open Where jobs run. |
| Repository Policy | Frame "When no crsp machine can take these jobs": "Every repository follows the pool. Where jobs go, when, and how much money each place may spend is set once for all repositories." + link "Open Where jobs run". |
| Machine page | Section "How jobs run" (was "Where jobs run"); the repository Jobs tab frame too. |
| Settings home | Row "Where jobs run" (Network and jobs tab) opens the tab; value "Your machines, then GitHub-hosted runners". |
| Job wait note | No machine runs {system}: "No machine in the pool offers {system}, and the pool is set to not send those jobs to other places, so the job fails. Add a {system} machine, or change that in Where jobs run." Button: Open Where jobs run. |
| Doctor issue | "2 macOS jobs failed: no machine offers macOS"; fix link Open Where jobs run. |
| Tabs part | A tab may be disabled with a reason (title and hidden text, dimmed, cannot open). |


## Doctor: App permission fix, OPS124

Owner finding 16 Dec: the Fix of "The App needs the new Actions permission" opened the installation page, which has nothing to press. The fix is two places on GitHub. Prototype first; the real console draws the same dialog.

| Part | Text |
| --- | --- |
| Fix | The Fix button of the row (check `github.app.permissions`, title "The App needs the new Actions permission on OWNER") opens one dialog, "Give the App the Actions permission". Viewer: Fix is disabled with "Admins only." |
| Lead | "crsp needs the Actions permission, Read and write, on its GitHub App for OWNER, to cancel and re-run jobs. GitHub asks for it in two places. Do step 1, then step 2, then check again. Nothing is lost if you stop in between." |
| Step 1 | "1. Change the App's permission". "On the App page open Permissions & events. Under Repository permissions find Actions and choose Read and write. Press Save changes at the bottom." Button "Open the App's permissions" (new tab) to the App's permissions page: `/settings/apps/SLUG/permissions`, or `/organizations/ORG/settings/apps/SLUG/permissions` for an organization App. |
| Step 2 | "2. Accept it on the installation". "The installation page shows a banner from GitHub: "Review request" with the App's new permission. Press Review request, then Accept new permissions." Button "Open the installation" (new tab) to `/settings/installations/ID`, or `/organizations/ORG/settings/installations/ID`. |
| Step 3 | "3. Check again" and the dialog's one primary button "I did this, check again" (busy: "Checking"). It runs this one check, then reads the grant. After a check each step shows done or open. |
| Still open, step 1 | "GitHub still shows the App without Actions: Read and write. Step 1 is not done: on the App's permissions page choose Read and write for Actions and press Save changes." |
| Still open, step 2 | "The App now asks for Actions, but the installation has not accepted it. Step 2 is not done: on the installation page press Review request, then Accept new permissions." |
| Passed | "The App has the Actions permission. The issue is gone." The primary button goes; Close stays. |
| Check failed | "Could not check GitHub. REASON Try again." |
| Parts | The shared Dialog, Facts, Stack, Text, Message, Status and ExternalButton. The two page addresses come from the controller (`GET /github/grant`, steps `ask` and `accept`), never typed in the page. |
| Demo | The first check says step 1 is open, the second says step 2 is open, the third passes and the issue is gone. |

## Public repositories, persistent words, LOOK408

Owner decisions 16 Dec (D746 to D749). Prototype only.

| Word | Text |
| --- | --- |
| Repositories tabs | Setup > Repositories has three tabs: "Private N" (first, no ?tab), "Public N" (?tab=public), "Issues N" last. Each has its own list, State filter, search and selection; the action bar counts the visible tab only. Empty: "No public repository." / "No private repository." |
| Public tab, switch Off, line | One line above the list: "Public repositories are off." + link "Change in Pool configuration" (opens the Pool tab, where the switch is). Shown once, not on each row. |
| Public repository, switch Off, State | "Public, off" (shared Status part, quiet, not an error). The row counts under the State filter "Not using the pool", stays one line, and has no tick. |
| Public repository, switch Off, Action | Turn on, disabled by the shared disabled-with-reason Button; its reason "Public repositories are off." is read out and not drawn (title and hidden text). |
| Public repository, switch On | As any repository: "Not using the pool" with Turn on enabled. |
| Repository page, switch Off | Turn on is disabled with "Public repositories are off."; the note under the header: "Public repositories are off, so the pool does not serve this one." + link "Change in Pool configuration". |
| Add and Turn on wizards | "Public repositories are off." as the reason; "Change that in Pool configuration" replaces "Turn them on in Settings". |
| Persistent runners | The runner kind whose state stays between jobs (was "Kept runners"). Pool tab frame "Persistent runners"; every "kept runner(s)" in Help, machine pages, Review and Done reads "persistent runner(s)". The other kind keeps its name: fresh container. |
| Persistent AWS machine | The AWS machine that stays in the pool (was "Cloud machine"). Add a machine choice "Persistent AWS machine" ("crsp starts it in your AWS account, joins it by itself and keeps it in the pool until you stop it."); its pane title; Help heading "Persistent AWS machine: always on"; the AWS tab line "To keep a machine in the pool, add a Persistent AWS machine." + link "Add a Persistent AWS machine". |
| Connect from Add a machine | Persistent AWS machine, Config, no account yet: "No AWS account is connected yet. Connect one below: crsp starts the machine in it. The AWS tab of Pool configuration opens too." + the Connect AWS form. Without an answer from the controller: "This controller cannot start AWS machines." |
| AWS tab, open | Open while an account is connected, even with AWS off as a place; then a note: "AWS is off in Where jobs run, so no job goes to it. The account stays connected." + Open Where jobs run. |
| AWS tab, disabled | Only when no account is connected and AWS is off: "Connect an AWS account, or turn on AWS in Where jobs run, to set it up." By address it reads "AWS is off and no account is connected. Connect one from Add a machine > Persistent AWS machine, or turn AWS on in Where jobs run." |
| Config problem | "Connect an AWS account first." |

## One issue, a button on every row, Result column, Kind column, LOOK410 (owner 16 Dec, D750 to D754)

| Where | Words |
| --- | --- |
| One issue per cause | Every issues list (Doctor To fix, Setup > Repositories, Machines and Runners Issues, an element page) draws one row for the failed checks that share one cause, named by the cause: "moobable: setup is incomplete (CRSP_RUNS_ON_WINDOWS missing)". The row ends "(from 3 checks)" when it is more than one check. Its count is the count of issues. |
| Checks inside an issue | The row's Details lists the checks of the issue by name, each with its own result: "Repository variable CRSP_RUNS_ON_WINDOWS set: missing". The Why is said once. |
| Buttons | Setup incomplete: "Finish setup" (busy "Finishing setup"). No machine offers macOS: "Choose where macOS jobs run" (opens Pool configuration > Where jobs run). Agent two versions behind: "Update agent" (busy "Updating"). Jobs wait for a Mac: "Add a Mac machine" (opens Add a machine). |
| Doctor tab | "To fix 7": the red issues only, as in the title line (D756); the warnings stay listed below the red rows on the same tab. |
| Doctor title line | "7 to fix · 3 warnings · 77 checks". |
| Checks tab line | "9 failed · 3 warnings · 65 passed", over the table: the counts of checks. |
| Checks table | Column "What it checks" names the check ("macOS jobs have a machine", "Repository variable CRSP_RUNS_ON_WINDOWS set"). Column "Result" (was "Now") is that check's own short result ("2 jobs failed", "missing", "answers in 63 ms"). The cause and the advice are only on the issue. Note: "Every check that ran, with its own result. Several failed checks can be one issue on the To fix tab; See issue opens it." |
| See issue | Opens Doctor on To fix with that issue's row open and in view. |
| Runners list | A "Kind" column in place of the "For Keep caches" tag beside the name: "Fresh" (made new for each job), "Persistent" (a runner that keeps its state between jobs, such as a Windows host runner) and "Persistent (keeps caches)" (only the Linux runners crsp places for Keep caches, read only) (D757). |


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

## Motion setting (LOOK415, D793)

Settings > You > Look > Display has **Motion** with three choices: **On** (the default; motion plays whatever the system says), **Off** (no motion anywhere), **Follow system** (the browser's reduced-motion setting decides). The choice is kept in this browser. When the Radar is still because Motion is off (or Follow system and the system asks for less), its Trails, Progress rings, Sweep and Pulse switches show unticked and one line says: "Motion is off (Settings > You) · Turn on". Turn on sets Motion to On.

## Machine page, one share and no Save (LOOK413)

The Overview of one machine in Setup (owner D768 to D771; prototype). One source in the code (`MACHINE_ONE_WORDS` in `screens/runnermodel/words.ts`). The old Budget, Settings, Disks and Actions tabs, the Save bar, the keypad dialog and the `[wsl2]` snippet are gone.

| Where | Words |
|---|---|
| Title row menu | Actions · Restart the agent · Remove from pool (then "Remove {name}?") |
| Share, heading and slider | Share of this PC for CI · help: "crsp works out the CPUs, the memory and the jobs at once from this share and the sizes of your jobs." · value "{n}%" |
| Share, result line (read only) | "About {n} Linux and {n} Windows job at once · {n} of {n} CPUs · {n} of {n} GB" (job when 1, jobs otherwise) · "The CPUs or the memory were set by hand under Advanced." |
| WSL memory cap line | "WSL memory cap set to {n} GB; WSL restarts when the {n} running Linux job ends" · no Linux job running: "WSL memory cap set to {n} GB; WSL restarted, no Linux job was running" |
| Pause control (heading When it takes jobs, label This machine) | Take jobs: Takes jobs at any time, on battery too. · Pause until…: Takes no new job. The jobs that run finish. · Pause on battery: Takes jobs, and none while it runs on battery. · Pause until: In 1 hour / I resume it |
| Saved line (shared part Saved and Undo) | "Saved · {what}" with Undo, then "Undone · {what}": Share of this PC: {n}% · Take jobs · Pause on battery · Paused for 1 hour · Paused until you resume · {Setting}: {value} |
| Problem | Could not save. {error} Try again. |
| Disk | Disk · "{free} free of {total} ({pct})" · "crsp cleans old images and caches by itself when free space is low." · warning only when cleaning cannot help: "This disk is full in about {n} days and cleaning cannot free enough. Add disk space or remove files you no longer need." · Not reported yet |
| Found on this machine (read only) | WSL 2 · Docker · Podman · nerdctl · Tart · Windows jobs / macOS jobs / Linux jobs · "Version {v}" · Not installed · "{Version v, }installed, not used" · "Hyper-V off · crsp turns it on when Windows VM jobs start (one restart)" · "Run on persistent runners on this machine, cleaned between jobs" |
| Advanced (fold) | Advanced · "Override what crsp works out, and the few settings that rarely change" · "crsp works these out. Change one only when it is wrong for this machine." · columns Setting · Now · Change · rows CPUs for jobs, Memory for jobs, Time to finish running jobs, Wait for the job-started hook, CPU cap while someone uses the PC, Free disk to keep · row menu Change with "Follow the share" |
| Events lines | "crsp set the WSL memory cap on {machine} to {n} GB (.wslconfig saved with a backup). WSL restarts when no Linux job runs." · "Cleaned {n} GB of old images on {machine}, because free space was low." · "{who} set the share of {machine} for CI to {n}% ({n} of {n} CPUs, {n} of {n} GB)" |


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

## First run and Pool settings, LOOK416

| Where | Words |
|---|---|
| Moment | "First run" |
| Setup checklist (three lines, LOOK446) | "Connect GitHub" · "Add machines" · "Turn on a repository" (was four steps with "This PC") |
| First-run consents (one box, both on) | title "Before you connect" · "Use this PC for CI too" · "crsp uses part of this PC for CI. You can change the share on its page." · "Look for other computers on my network" · "crsp only looks. Nothing is installed on a computer until you pick it." |
| This PC | Not a step (LOOK446, D814): it is the Ready row of the machines list. |
| Connect GitHub, done | "GitHub is connected. Pick the repositories crsp may see on GitHub's page. All is fine; you turn each one on here." · button "Go on" when already signed in |
| Add machines | see "First run checklist and guide bar, LOOK446" |
| Pool tab | row "Pool name" (read-only) with the button "Rename" and its menu item "Rename the pool" · "crsp sets the timeout of each job, the order of the queue and the clean-up of each runner by itself, and shows its reason where it matters." |
| Where jobs run | lead "Your machines first, for $0. When they can't take a job, crsp sends it on by itself to the cheapest place that is on and has money left." · pane "A system no machine offers" · "Your machines are always first, then the cheapest place. crsp warns at 75 and 90 percent of a limit, and skips a place that has reached its limit." · "GitHub-hosted runners are off, and no money is spent there. Turn them on to let jobs that your machines cannot take run on GitHub; set the money limit on its tab." |
| GitHub-hosted runners | "None set" (default of the limit) · "No money limit is set. Set one, so GitHub-hosted minutes never cost more than you chose." · "Prices are GitHub's published prices for the system of the job, at the standard size." |
| Images | "{n} of {m} images up to date. crsp keeps images and caches in {size} of the controller's disk and removes the least used first." · column "More" with the items "Clean up unused images" and "Wipe this image" · "Cleaning up the images nobody uses." |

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

## Machine Runners tab, read only (LOOK419, D781)

The tab lists the runners of the machine and nothing else. Windows and macOS: "crsp placed these runners itself and sizes them from what the machine can do." No runner: "No runner yet. crsp places one itself when a repository needs it." Linux: "Linux jobs run in a fresh container each time, up to {n} at once." and, with a kept runner, "Repositories that keep caches use the runner below for their Linux jobs. crsp placed it itself." The Add runners form and Change largest job of LOOK393 are removed; the table above that lists them is replaced by this one.

## First run, its own world and its open steps (LOOK420, D804, D806)

- Add machines stays open after each machine. Its one closing button is "That is all my computers". Lead: "Pick the other computers you want in the pool, one after the other. You can add more any time in Setup > Machines."
- Done line of Add machines: "In the pool: This PC, {host}, and {other machines}." (only "This PC, {host}, is in the pool." when it is alone), then "You can add more machines later, in Setup > Machines."
- The journey line counts the steps that need the person (3: Connect GitHub, Add machines, Turn on repositories). This PC is a line, not a step. "Step 2 of 3: Add machines. It takes about 5 minutes. Next: Turn on repositories." At the end: "All 3 steps are done. Your pool is ready."
- The box "Before you connect" shows no count badge.
- Turn on's Done step (pull requests, "Run a test job now") stays on the first-run page inside the last step. Its one button is "Open the overview". After a reload of the page the step reads: "The pool is on for the repositories you picked."
- The First run moment has its own world (D806): This PC, the machines the person adds, and the five persona repositories. No run or job of the demo pool is in it. The other moments keep the full demo world.
- The virtual Windows machine's signed-in user in the demo is "Luis", not "Anna".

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

## First run and Add a machine in the background, LOOK423 words
- Add machines in first run: the lead reads "Pick the other computers you want in the pool. Each one goes on joining while you add the next. You can add more any time in Setup > Machines." Above the wizard a table "Machines in the pool" lists every machine of the pool with the columns Machine, State and What is happening, and the line "Machines go on joining while you add the next one. A machine that needs you has its button in its row."
- State words: "Joining", "Needs you", "Ready". What is happening: "{machine} is joining the pool.", "Open {link} on {machine}.", "Installing on {machine}", "Restarting {machine}. This page goes on by itself when it is back.", "Checking {machine}", "{machine} is in the pool and passed its check.", "The link ran out before {machine} joined. Add it again.", "The join code ran out before {machine} joined. Add it again."
- A row that needs the person has its own button, the same words as the wizard: "Check again" (a Proxmox setting or a check that did not pass), "Restart now" ("{machine} must restart to finish. crsp never restarts it by itself."), "Try again" (an install that stopped). "Add another machine" is always there from the Joining step on, not only on a Done.
- No estimate of the time left until it is measured: the Joining step shows "Join code: Works once, for 15 minutes" and the link step "Link works for: 15 minutes, once"; the wizard's progress line has no "about N min left"; the setup line reads "{n} s so far."
- Turn on repositories opens as soon as one machine is Ready (This PC counts from step 1, D807). "That is all my computers" stays and closes Add machines; it no longer gates Turn on. Once a repository is on, the machines still joining stay in the first-run step as the same table.
- Proxmox guests in the Find list name their setting before Pick: "Proxmox container. SSH is open. In Proxmox: Options > Features, Nesting and keyctl." and "Proxmox VM. No remote sign-in: open a link on that computer. In Proxmox: Hardware > Processors, type host, then restart the VM." With two or more guests found, one line above the table: "Set these in Proxmox first, in one visit. Each guest below says its setting."
- Done's "Share for CI" reads the same words and numbers as the CI budget column of Setup > Machines ("2 of 4 CPUs, 7 of 8 GB. An estimate until 24 hours of use"). A Mac runs 2 Tart VMs at a time, so its slots read 2. Two guests on one Proxmox host say so in their CPU fact: "Intel N100, 4 cores, shared with win-vm on pve".
- A Mac's sign-in line reads "Over SSH on 192.168.1.33" until the user is typed, then "Over SSH as admin on 192.168.1.33".

## LOOK426 (R4-2, R4-5; D808, D781)

- Turn on, a Linux row whose planned machine is still joining: "A fresh container for each job, on docker-lxc (on Mini-PC (this PC) until docker-lxc is ready)". Once the planned machine is Ready the row reads "A fresh container for each job, on docker-lxc".
- Done, one sentence for each machine that runs another's jobs meanwhile: "Mini-PC (this PC) runs 17 jobs until docker-lxc is ready, then they move there." (1 job: "runs 1 job ... then it moves there".) A machine that runs jobs meanwhile is not named as the spare.
- A KVM job is never placed on a machine without KVM: with no Ready KVM machine its row keeps "starts when <machine> is ready", or "Stays on GitHub (needs KVM ...)" when no machine has it.
- Machines list, "Jobs it runs": "macOS: 2 ephemeral Tart VMs" (a Mac), "Windows: spare, takes jobs when the others are busy" (a Windows machine with no runner yet).
- Machines list, "CI budget" of a guest on a shared host: "2 of 4 CPUs, 7 of 8 GB; shares pve's 4 cores with win-vm".


### LOOK425 words (first run and Add a machine, round 4 polish A)

- Add machines, a machine's row while its link waits: "Open <link> on <machine> now. Its setup takes about 5 minutes and goes on by itself. You can add the others and turn on repositories meanwhile." Its Next step button: "Copy link".
- First run, step 2 after Turn on while machines are not Ready: "2 machines need you." / "1 machine needs you." / "1 machine is still joining." (both parts together when both apply), then the line "In the pool: ..." naming only the Ready machines. When every machine is Ready the step reads the done line, "In the pool: ...".
- "That is all my computers" is gone: Turn on repositories opens from the first Ready machine and closes the step. Once a machine is handed to the table, Add a machine folds into the table: the step shows the table and "Add another machine".

## First run checklist and guide bar, LOOK446

Owner #414; D812 (checklist and guide bar), D813 (GitHub's way back lands on Pool > Machines with Add a machine open), D814 (This PC is not a step). Replaces the journey line, the embedded Add a machine and Turn on wizards, the "This PC" line and "That is all my computers" of LOOK416 to LOOK425.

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

## Job sizes tab, LOOK460

Owner D819 (17 Dec), study #431, #432. Prototype only. Setup > Pool gets one more tab, "Job sizes", at /pool/configuration/sizes (the old "Sizes and backends" address lands on it). It holds only Size classes and the Cost table, both open (D818: settings pages never fold). The Backends and Machines parts are gone: the Machines list and each machine's About tab say the same. The page title stays "Pool"; no word "Sizes and backends" remains.

| Where | Words |
|---|---|
| Tab names | Pool · GitHub App · Images · Job sizes · Where jobs run · GitHub-hosted runners · AWS |
| Tab | Job sizes |
| Size classes, section | Size classes (columns Class, CPU, Memory, Good for); line "Preset: {preset}. Add the label to runs-on, for example size-large." |
| Cost table, pane | Cost table, with the Note "Every row is an assumption until measured sizes replace it." Columns Kind, Name, Size, CPU units, Memory (GiB), Basis. |
| Link on a repository's Jobs tab | Open the cost table (opens the Job sizes tab) |
| Help link | Open Job sizes |
| Next step of a size suggestion | Open Setup > Pool > Job sizes. |

## Runner proposal words, LOOK461

Owner D821 and D822 (17 Dec). Prototype only. Replaces D781 ("crsp places and sizes the runners itself"): crsp SUGGESTS the runners, the person sees every line, changes it and approves; nothing is made before that. One source in the code: `PROPOSAL_WORDS` in `screens/runnermodel/words.ts`. Kind words stay Persistent and Ephemeral (D748, D757); never "kept" or "fresh". Sizes are Small, Medium, Large (the largest job one runner holds).

| Where | Words |
|---|---|
| Machine page, Runners tab | Pane "Runners crsp suggests" above the pane "Runners". Table columns System, How it runs, Kind, How many, Size per job, Why. A machine that has no runner yet reads (needs-you note): "crsp looked at {machine} and suggests these runners. Nothing is made until you press Make these runners." A machine with runners reads: "These are the runners made on this machine. Change a count or a size, then press Make these runners. Nothing changes before that." The pane "Runners" with none: "No runner is made on this machine yet." |
| How many | A drop-down: Off, then 1, 2, 3 (a runner on the machine) or "Up to 2 at once" (a container or a VM per job). Off switches that system off. |
| Size per job | "Small: 2 CPUs, 4 GB", "Medium: 4 CPUs, 8 GB", "Large: 8 CPUs, 16 GB". A size the share cannot hold is disabled: "The share holds {n} CPUs and {n} GB, fewer than this size needs." |
| How it runs | "On the machine" · "On the Mac" · "Container per job (WSL 2)" · "Container per job (Docker)" · "Container per job (Docker, colima)" · "Windows VM per job (KVM)" · "Tart VM per job" |
| Room line | "If every runner here ran a job at once, they would use {n} of the {n} CPUs and {n} of the {n} GB of your share." Over: "... would need {n} CPUs and {n} GB, more than your share holds ({n} CPUs, {n} GB). Jobs that do not fit wait for room." |
| Buttons | Make these runners (primary; busy "Making runner {i} of {n}", or "Making the changes" when only counts or sizes change) · Back to the suggestion (disabled, quiet: "The numbers are the suggestion already.") |
| Make disabled | "Choose at least one runner." (nothing made yet) · "Nothing has changed since the runners were made." · the admin reason |
| A line the machine cannot run | The row is grey, the count says "Not offered" and Why gives the reason: "macOS runs only on Apple computers." · "Linux needs WSL 2, and it is not installed on this PC." (link Install WSL 2) · "Linux needs WSL 2. WSL 2 is installed but not ready: {reason}" (link Turn on WSL) · "Docker is not installed." / "Docker is not installed on this Mac, so there are no Linux containers." (link Install Docker) · "Windows virtual machines need KVM, and this machine has none." · "crsp does not run Windows on ARM computers." · "Tart is not installed on this Mac." (link Install Tart) |
| Why, of a line that is offered | "About one runner for every 4 cores. {n} cores and {n} GB, share {n}% ({n} CPUs, {n} GB)." · "WSL 2 and Docker answer. Each Linux job gets its own container. {found}" · "Docker answers. Each Linux job gets its own container. {found}" · "Docker (colima) answers, so Linux jobs get their own container. {found}" · "KVM is on, so each Windows job gets its own virtual machine. {found}" · "KVM is there, but Windows virtual machines are not turned on for this machine. Turn it on here by choosing a count." · "Tart is installed. Each macOS job gets its own VM; an Apple limit allows 2 at a time." · "One persistent runner on the Mac itself, for jobs that need the real desktop or hardware." · "No container engine here, so Linux jobs run on persistent runners on the machine. {found}" · "A repository keeps its caches between jobs, so crsp suggests one persistent Linux runner beside the containers." · "Optional. A persistent Linux runner keeps caches between jobs; crsp suggests one only when a repository asks for it." |
| The share moved | A needs-you note under the lead: "crsp suggests {n} more {System} runner(s) because the share went from {a}% to {b}%." with Keep as is (busy "Keeping") and Make it (busy "Making it"). crsp never changes a runner by itself. |
| Add a machine | A step "Runners" between Check and Done. Guide: "Look at the runners crsp suggests for this machine, change what you want, then make them. Nothing is made before that." The step's own primary is Make these runners; Back to the suggestion sits in the body; no Stop while it makes. Reading: "Reading what crsp suggests". Joined list row: "{machine} waits for you to make its runners." Done fact "Runners made": "2 Windows persistent runners; Linux container per job (docker), up to 4 at once", or "No runner was made. Make them later on the machine's Runners tab." |

## Runner words, LOOK463

Owner D823, D824 and the GameRoomPC recordings (17 Dec). Prototype only. Per-job runners (Linux containers, Windows VMs, Tart VMs) have only On and Off; the size of each job is learned (Job sizes); persistent runners keep a count and a size. Supersedes the LOOK461 words "Up to {n} at once", "Not offered" rows, the room line and `sizeTooBig`. One source: `PROPOSAL_WORDS` and `MACHINE_ONE_WORDS` (`screens/runnermodel/words.ts`).

| Where | Words |
|---|---|
| Count choices | Off, 1..n (n = as many Small runners as the share holds; the same rule for every row). A per-job row: "Off" and "On". |
| Size choices | "Small 2 CPU · 4 GB", "Medium 4 CPU · 8 GB", "Large 8 CPU · 16 GB". A size the share cannot hold says why in the choice: "Large: needs 8 CPUs; your share is 5". |
| Per-job size | Column "Size per job" holds a choice "Never bigger than": "Automatic" (default, no limit), "At most Small 2 CPU", "At most Medium 4 CPU". Under the table: "Each job gets the size it needed before, as many at once as fit in your share ({n} CPUs, {g} GB)." with the link "Job sizes". |
| A system the machine cannot run | One muted line: "{System} is not offered: {why}" and its fix link. No row. |
| Verdict | OK: "Fits: at most {a} of {b} CPUs and {c} of {d} GB in use when every runner here has a job." Warning: "Over your share by {x} CPUs and {y} GB: some jobs will wait. Lower a count or a size, or raise the share in Settings." The link "raise the share in Settings" goes to the CPU and memory sliders. The peak is the fullest row of the table of combinations. |
| Size notes | "Your {System} jobs need {c} CPUs and {g} GB; a {Size} runner holds {c2} CPUs and {g2} GB, so they would not fit. Choose a bigger size." and "Your {System} jobs need {c} CPUs; your share holds {s}, so at most {n} runner(s) of that size." |
| Combinations | Table "Combinations that fit the share of {machine}", columns "Runners at once", "CPUs", "GB", cells "{used} of {share}". Rows are only mixes that say something, at most 6: "2 Windows (Small) + 2 Linux jobs of 2 CPUs", "1 Windows (Small) + 1 Linux job of 4 CPUs", "no Windows runners + 2 Linux jobs of 2 CPUs". Zero is written in words ("no Windows runners", "no Linux jobs"). With one system on there is no table: "At most {mix} at once, using {a} of {b} CPUs and {c} of {d} GB." |
| Where sizes come from | "From your jobs' sizes: a typical Linux job needs 2 CPUs and 4 GB; a Windows job needs 4 CPUs and 8 GB." A system with none: "No job sizes learned yet for {System}; crsp sizes after the first runs." Link "Job sizes". crsp never guesses. |
| Status line | One line under the buttons, always there: "Making runner {i} of {n}" (persistent runners only), "Making the changes", the reason Make waits, or "Ready to make." The buttons never move; the label of Make is the same while it works. |
| Machine Runners tab | Pane "Runners" counts real runners only. A table "Runners that start for each job" has the row "Linux containers · per job · as many as fit" (also "Windows virtual machines", "Tart macOS virtual machines"). After everything is turned off: "The runners on this machine were turned off." (not "No runner is made on this machine yet"). |
| Settings, share card | Two sliders: "CPUs for jobs" (value "{n} of {total} CPUs"), "Memory for jobs" (value "{n} of {total} GB"). Help: "The most CPUs all CI jobs on this PC may use together." / "The most memory all CI jobs on this PC may use together." Saved lines "CPUs for jobs: {n} of {total}. Undo" and "Memory for jobs: {n} of {total} GB. Undo". The WSL memory cap line follows the memory slider. One link: "See what runs at once" (to the Runners tab). The jobs-at-once line and the Advanced rows "CPUs for jobs" and "Memory for jobs" are gone. |
| Overview | "Runners: {n} persistent, {b} busy": {b} counts the runners that have a job, so it is never below the jobs that run now. |
| Why column | "{n} cores and {g} GB." and the reason; the share is not repeated here (the sliders are the one place). |
| Buttons of the Runners tab | Secondary: "Use crsp's suggestion" (puts every row back to crsp's values; changes nothing on the machine; disabled while the rows equal the suggestion). Primary says what it will do, from the difference: "Add 1 runner", "Remove 2 runners", "Add 1, remove 2", "Turn on Linux containers", "Turn off Linux containers", "Apply changes" (a size changed), "Make {n} changes" (when the label would be long), "No changes" (disabled, and it looks disabled). The status line names the same difference: "Will add 1 Windows runner and remove 2 Windows runners.", "Will turn on Linux containers."; while it works: "Adding runner 1 of 2", "Removing runner 1 of 2", "Making the changes". |
| Combinations, one system | "At most {mix} at once, using {a} of {b} CPUs and {c} of {d} GB." (no table when one system is on). |
| Machine tab Components | New tab after Runners. Pane "Components"; one line: "{machine} has everything it needs." or "{machine} is missing {n} component(s). crsp can set them up for you."; table "Components of {machine}", columns Component, State (Installed / Missing / Needs update), Version, Needed by. Rows: WSL 2, Docker engine, Hyper-V, Tart, KVM (by system), Git, GitHub runner app, crsp agent. Needed by: "Linux containers need WSL 2 + Docker engine.", "Windows virtual machines need it.", "macOS virtual machines need it.", "Every runner needs it." Primary "Set up what's missing" opens Get this machine ready and returns to the tab; disabled with "Everything this machine needs is installed." when nothing is missing. |
| Issues tab, missing component | A row "{Component} is missing" with the reason and the link "Open Components"; the tab count includes it. |
| Runners tab, a system the machine cannot run yet | One muted line "{System} is not offered: {why}" with the fix link and "See Components". |
| Get this machine ready | Steps: Choose, Review, Installing, Verify, Done (Look is crsp's own reading, no step). Line above the states: "Checked {machine} at {time}." with Check again (busy "Checking", stays on the step). Headline "This PC is missing Hyper-V". Choose has the primary "Install {names}" and the quiet "Do it myself" (shows the commands of exactly what is missing); "Use another machine" is gone. Review: one card per missing component with its own source (WSL 2: Microsoft (Windows Update); Docker: docker.com; Hyper-V: A Windows feature (nothing to download)), size and "To undo" ("Remove WSL 2 in Windows features.", "Remove Docker in Apps.", "Turn off in Windows features."). Not now and Back go to the address in `return=`. Done: "{machine} is ready. {names} is installed." and "Continue where you were". |

## Runner words, LOOK508

Owner decision 25 Dec (RES26: hybrid, plus the runner count in Add a machine Review) and the owner's words of 27 Dec: runners are created, changed and removed only on the machine page. Prototype only. Supersedes the LOOK463 rows "Count choices" for per-job lines (they are a count now), "Machine Runners tab" and "Buttons of the Runners tab". One source: `PROPOSAL_WORDS` (`screens/runnermodel/words.ts`).

| Where | Words |
|---|---|
| Heading of the machine's Runners tab | "Runners: {r} rule(s), {n} running now". A rule is a system that has runners set; "running now" counts the runners with a job. Both numbers are in the heading, so the heading never says 0 while the page lists something. |
| Linux row | How it runs: "Linux jobs run in a fresh container each time". Count choices: Off, 1..n, the most jobs that may run at once. Size per job: "Automatic" or "At most {Size} {n} CPU". Under the table: "Jobs start containers as needed, up to {n} at once." |
| Windows or macOS row | Count choices: Off, 1..n kept runners. Size per job: "Small 2 CPU", "Medium 4 CPU", "Large 8 CPU". |
| Primary button | Named by its result: "Create {n} {System} runner(s)" (first time), "Add {n} {System} runner(s)", "Remove {n} {System} runner(s)", "Create {n} runners" or "Remove {n} runners" (several systems), "Apply changes" (a size changed), "Make {n} changes", "No changes" (disabled). "Turn on Linux containers" is gone. |
| Use crsp's suggestion | Not drawn when the rows already are crsp's suggestion. The status line under the buttons begins "This is crsp's suggestion." |
| Made list | Pane "Made on this machine": a row "{System} containers (or VMs) · a fresh container or VM for each job · up to {n} at once", then one row per kept runner. |
| Add a machine, Review | Pane "Runners". Windows or macOS: field "Kept {System} runners" with help "About {n}, from the CPUs and memory crsp expects this machine to have. It is checked again when the machine has joined.", choices "None for now", 1..n; field "Size per job". Linux, and a Windows machine's Linux part: "Linux jobs run in a fresh container each time. crsp works out how many run at once." Muted: "Change this later on the machine's Runners tab." |
| Add a machine, after Check | crsp makes the runners from the Review answer; no step of its own. Step line: "Making the runners you chose for {machine}". |
| Add a machine, Done | Fact "Runners made": "{n} {System} kept runner(s); {m} Linux runner(s) (a fresh one for each job)". When fewer fit: "{asked} asked, {got} fit: this machine has room for {got} {System} runner(s)." |
| Setup > Runners | Read only: filters State, System, Machine, Largest job, search; tick rows; Pause and Resume only; the Machine cell links to that machine's Runners tab. No Add runners. Empty: "No runners yet. Windows and macOS machines get runners from their machine page. Linux jobs need none." with "Open Machines". |
| Old Add runners address | Opens the machine's Runners tab, or Machines filtered to the system when no machine is named. |

## Runner words, LOOK509

The Setup > Runners list shows every runner record in one table (Pool slot and GitHub registration).

- Columns: State, Name, Kind, Machine, Repo, System, Labels, Last job, Why. Filters: Kind, Machine, Repo, State (Online, Busy, Offline, Paused).
- Count line: "12 runners: 2 pool slots, 10 registrations" (counts the rows shown).
- Kinds: "Pool slot", "GitHub registration". Note above the list: "A pool slot is a runner crsp made and runs on a machine. A GitHub registration is the entry GitHub lists for a runner on a repository. One slot can have several registrations."
- Repo: the repository, or "Whole organisation".
- Under a registration's name: "Pool slot: <name>", "Its pool slot is gone", or "Not made by crsp" (Why: "Made by hand on GitHub. crsp cannot start or clean it.").
- A registration whose slot is gone: State offline, Why "Its pool slot on <machine> was removed, so nothing runs this registration.", one button "Remove registration" (question: "Remove the registration <name>?", "The registration <name> on GitHub for <repo>.", "Nothing runs it now. No job is lost.").
- Slot rows with no job: "No job running".

## Windows base words, CRSP938

Owner decisions 02 Jan 2027: the Windows ISOs belong on the Images page, and the evaluation and an own ISO coexist. Prototype only. One source: `WINDOWS_BASE_WORDS` (`screens/images/WindowsBasePane.tsx`).

| Where | Words |
|---|---|
| Pane | "Windows bases". "The ISOs that crsp builds Windows VM images from. Jobs use the default one." Empty: "No Windows base yet. Windows VM runners cannot start until there is one." |
| Columns | Base (edition, "Evaluation download" or "Own ISO", "Default"; "Edition read after the import"), ISO file (name, short hash), Evaluation ends ("{date}, {n} days left", "{date}, ended {n} days ago", "Set when built", "No end date (your licence)"), State, Action. |
| States | "Missing", "Downloading", "Importing", "Building", "Built", "Expires soon", "Expired", "Error". |
| State notes | "{done} of {total} downloaded", "{done} of {total} copied to the controller", "Takes 45 to 90 minutes. You can leave this page.", "Download a new one; jobs move to it after it passes a test.", "Jobs on this image may stop partway.", "Could not download. {why}" |
| Row buttons | "Make default" (the default row reads "Used by jobs"), "Download", "Download a new evaluation", "Rebuild with a new evaluation", "Try again", "Stop download", "Stop import", "Stop build" (busy "Stopping"). |
| Add | "Add a base", choice "Where the ISO comes from": "Download evaluation" ("crsp downloads the evaluation from Microsoft, about 5.6 GB. It works for 180 days and needs no key."; disabled "You already have the evaluation.") or "Use my ISO" (file field "Your ISO file", button "Choose ISO file", "Short hash"; "For a licensed copy. crsp imports the file: it copies it to the controller's disk, 5 to 9 GB."). Buttons "Download evaluation" (busy "Downloading"), "Use this ISO" (busy "Importing", disabled "Choose an .iso file first."), "Cancel". No licence key field. |

## Machine disk and WSL memory cap words, CRSP944

Owner yes 02 Jan 2027. Prototype only. One source: `words944.ts` beside the machine page.

| Where | Words |
|---|---|
| Disk pane | "Disk used by crsp". Columns Group, Used, Limit. Groups "Work areas", "Caches", "Images and build cache", "Docker jobs", "Containers", "All of crsp", "Not made by crsp", "Free". "no limit", "{size} kept free". |
| Docker split | "Docker split". Columns Part, crsp, Not crsp. Parts "Images", "Build cache", "Containers", "Volumes". |
| By repository | "By repository", "{n} repositories". Columns Repository, Work area, Cache. Button "Clear cache" (busy "Clearing"). |
| Under it | "Docker sizes read {time}. They are read when no job runs." |
| New jobs wait (needs you, Overview and pane) | "New jobs wait: the disk has {free} free; a job needs 10 GB." / "New jobs of {repo} wait: its work area holds {size}; the limit is 10 GB. It is emptied when its running jobs end." / "New jobs wait: crsp could not read the free disk three times in a row." Link "See the disk". |
| Facts | Virtual machine: "Yes, {host}", "No. Linux jobs run in WSL 2", "No". Last boot: {date and time}. |
| WSL memory cap, no proposal | "WSL may use {n} GB. No change is proposed." After Not now: "WSL may use {n} GB. The proposal is hidden until {time}." Button "Propose again". |
| Proposal waiting | "WSL may use {now} GB. In the last 7 days it needed {need} GB, and Windows needs {windows} GB. Change the limit to {next} GB?" "WSL and Docker restart once, when no job runs." "These containers are not crsp's and stop too: {names}." "The same approval sets autoMemoryReclaim to gradual." Buttons "Approve" (busy "Approving"), "Not now". |
| Approved, waiting | "Approved: {next} GB. Waiting until no job runs ({n} running now). The approval ends {time}." Button "Withdraw the approval". "Approved by {name} {time}." |
| Applying | "Restarting WSL to set the limit to {next} GB. This machine takes no new jobs until it is back." Steps "Back up .wslconfig", "Write the new limit", "Restart WSL and Docker", "Read the limit back". |
| Done | "WSL may now use {now} GB (was {before} GB), read back after the restart." "autoMemoryReclaim is gradual (was {before})." "Applied {time}." |
| Failed and restored | "The limit was not changed. {why} The old .wslconfig was put back. WSL keeps {now} GB; it reads the file at its next restart." |
| Job arrived | "Stopped: a job arrived before WSL restarted. Nothing was changed. crsp tries again when no job runs, until {time}." |
| Approval expired | "The approval ended {time} before the machine was idle. Nothing was changed." |
| Settings, under the memory slider | "A new memory share only proposes a WSL limit. You approve it under WSL memory cap." Link "See WSL memory cap". Replaces the "WSL memory cap set to {n} GB; WSL restarts…" line of LOOK413. |

## Database for jobs words, CRSP964

Prototype only. One source: `jobDatabaseWords.ts`.

| Where | Words |
|---|---|
| Pane | "Database for jobs" |
| Detected (pool off) and offered (pool on) | "needed", "These jobs need Postgres", "Seen in {file}, job {job}: {line}" (pool off adds "One press gives each job its own Postgres."). Buttons "Give jobs a database", "Not needed" (busy "Saving"). |
| On | "on", "Each job gets its own Postgres 16", "DATABASE_URL, PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE are in the job. No step is needed. The database goes when the job ends." (pool off: "From the first job, … are in the job. No step is needed.") Button "Turn off". |
| Detection wrong | "off", "You said these jobs need no database", "crsp had seen {where}". Button "Give jobs a database". |
| No database needed | "not needed", "No job asks for a database". Button "Give jobs a database". |
| Doctor | "{repo}: its tests need a database" (warning, button "Give jobs a database", "crsp will give each job of this repository its own Postgres"), "{repo}: database for its jobs" (pass: on or off). |
| Repository Settings, Policy fact | "A database for each job: crsp finds the need in the workflow. You turn it on once, on Overview." |
