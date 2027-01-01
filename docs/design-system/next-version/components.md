# Components

> **Starter.** Every item in this file is a starter item. Keep, change or delete each one before v1 is approved.

One numbered section per shared component. A part that nearly fits is extended with its section, never copied (UX-2). Each section has the same five lines. The Source paths are placeholders: replace them with the real export path or file.

## 1. Page header

- **Used for:** the headline that says where you are, with an optional line below it and the page's one primary action. (`Stack` of the layout part takes the gap `section`, 32 px, for the sections of a page such as a Settings tab; LOOK16.)
- **Looks:** a large title with a quiet line below it. `subtitle` (D755) is one muted short line under the title on every page and layout: the owner under a repository's name, in the loading and the loaded state alike; it is a name, never a description (the lead stays hidden except on a Help article). The primary action sits at the end of the title row, right-aligned. An optional hint is one muted line right-aligned under the action, inside the same slot; the slot is at most 22 rem wide, so a hint never widens it and never moves the action. A page that swaps one action for another (Pause and Resume) passes a hint in both states, so the header keeps its height and nothing below it moves. At phone width the slot is full width and the hint reads from the left. Under a tab row (component 3) the header sits one page gap (`--ds-space-5`) below the row's underline, on every screen with sub-tabs, whether the tab row and the header share one `Page` or the tab row is its own (a layout route's `Page` followed by the screen's `Page`; `.ds-page + .ds-page`). LOOK36.
- **Compact page top (LOOK222, owner decisions D363, D364):** a list page's top is one title line and one control row. `facts` puts the page's counts after the title on the title line (the summary line's items, component 78: number first, muted ` · ` between them, a tone only on a count that means a state, a zero dim), in place of a summary sentence. `live` (`PageLive`: `at`, `text`, optional `word`) ends the title line with the live dot and the time of the last change (*live 08:02*; a phone shows the dot and the time only); the dot is a button named by the full live sentence, its tooltip too, and a press (a tap on a phone) shows the sentence in a small box under the title line until a press outside or Escape. `controls` is the one control row under the title (`PageControls`): the page's segmented choices first (Live and History, the view), then its filter part, then `count` at the end when the filter part does not show the count. The row wraps on a phone and never scrolls sideways; a segmented choice in it is the compact size (component 12). A page with section tabs draws the title line in its header and `PageControls` under the tabs, for the open tab. A page that passes none of these keeps the header as before. The longer sentence a page had moves to its Help topic.
- **Source:** `packages/ui/src/components/layout.tsx` (`PageHeader`: `title`, `subtitle`, `lead`, `action`, `hint`, `facts`, `live`, `controls`, `count`; `PageControls`; `PageLive`)
- **Rules:** UX-3, UX-4, UX-17.
- **Guard:** `packages/ui/src/components/PageTop222.test.tsx` (title line, facts and tones, the live dot's name and press, the control row, the plain header).

## 2. Top menu and breadcrumbs

- **Used for:** moving between the main areas, and showing the path back up. The console has exactly seven areas: Overview, Shared Pool, Repositories, Jobs, Doctor, Settings, Help (LOOK44). An area with parts (Shared Pool, Jobs, Settings) shows them as one tab row (component 3) under the menu, never as more menu items.
- **Looks:** a row of the main areas, starting on the frame edge, with the current one marked as a tab is marked: bold primary text and a 3 px underline, never a box (UX-69). A quiet trail of links shows the path back up. The top bar above it holds the product name and status on the left and Commands and the login on the right inside the same frame; at phone width it is two lines, name and login, then status and Commands. On a phone the areas are one Menu button (`TopMenuButton`), its box on the same frame edge as the title and the tab row; it opens the list under it (UX-15, UX-69). LOOK36.
- **Rail menu (CRSP472, D161):** `TopMenu placement="rail"`. Wide (1024 px and up) it is a column at the left (`Frame menuPlacement="rail"`), each area a number, an optional glyph and its label, with the sub-pages (`NavItem.pages`) listed under the current area only. On a tablet (768 to 1023 px) it is one row of tabs and the sub-pages a second row. On a phone (under 768 px) it is one Menu button that opens the list; Esc closes it and the focus goes back to the button, and following a link closes it. The open area is marked by `aria-current` only. Keys: Up and Down (Left and Right on a row) move along it, Home and End jump, and the digits 1 to 9 open that area unless the user is typing; `numberKeys` turns the digits off, and they are off by default for `placement="top"`. `NavItem.glyph` and `numberKeys` also work in the top row. The top row without them is as before. A layout restyles the rail with its own CSS.
- **No breadcrumb (D493, LOOK310):** no page and no layout draws a breadcrumb or a trail of links. The lit menu area and its tab row say where the page is; a run or job page lights its Pool tab (Timeline), which is the way up. The shared `Breadcrumbs` and `FrameCrumb` parts are removed. The Radar frame draws its prompt line (`❯ crsp <Area > Page> <address>`) only when it has its command field (`commands`).
- **Place (CRSP511):** `Frame` takes an optional `place`: the trail of the page (area first, each step up a link, the page itself last) and its address. A layout that draws a place bar or a breadcrumb reads it (Bulletin: a blue bar under the menu and the shared `Breadcrumbs` over the page, left out when the page draws its own); a layout that does not leaves it unused. A layout entry may set `numberKeys`, and the shell then passes `TopMenu numberKeys` in the top row.
- **One breadcrumb (CRSP715, component 112, UX-112):** the frame draws the one trail of the screen from `place`, in every layout (`placeInBand` says the layout draws it in its own place band); a page draws no `Breadcrumbs` and no Back link.
- **Source:** `packages/ui/src/components/Shell.tsx` (`Header`, `TopMenu`, `TopMenuButton`, `Frame`)
- **Sub-pages (LOOK126, CRSP715):** a page below an area shows the frame's one trail (component 112, UX-112) and no Back link; the top row is unchanged.
- **Rules:** UX-1, UX-3, UX-16, UX-17, UX-69.
- **Guard:** `packages/ui/src/components/Shell.test.tsx` (the top row as before; the rail's keys, `aria-current`, phone menu); `packages/ui/src/components/link-frame.test.tsx` (link states).

## 3. Tabs

- **Used for:** switching between views of the same thing. A tab never starts work. Tabs keep their panels mounted, so a tab keeps its state when the user comes back.
- **Looks:** labels over one panel. When the labels do not fit the width the row wraps onto as many rows as it needs; it never scrolls sideways (UX-68, owner decision LOOK D6). The first label starts on the frame's left edge, where the page title and the top menu start (UX-69): a tab has no side padding, and the gap between labels is `--ds-space-5`. A short label keeps the touch target: a tab is at least `--ds-target-min` wide (UX-16). A label is never cut: one that does not fit goes to the next row whole (only a label wider than the whole row breaks, at its spaces), so at 360 and 393 px the row is two or three lines. The page header or the first pane under the row is one page gap (`--ds-space-5`) below it (LOOK36). The chosen tab is bold, in the primary colour, with a 3 px underline, so colour is not the only sign. The row is a tab list with arrow-key movement. The top menu wraps the same way.
- **Off state (LOOK447, owner 21 Dec):** a tab may carry `off`, the word of a place that is Off (`Off`, content.md, Pool configuration tab words). Its label is struck through (`.ds-tab[data-off] .ds-tab__label`), muted, and the word stands after it, not struck, so the state is a word and not a line alone (UX-58). The tab can still be opened, and its page says why it is off. One rule for every place tab; no tab draws its own strike.
- **Source:** `packages/ui/src/components/Controls.tsx` (`Tabs`)
- **Rules:** UX-1, UX-8, UX-17, UX-68.
- **Guard:** `packages/ui/src/components/Pane.test.tsx` (Tabs); `e2e/tests/web-console/ux-routes.spec.ts` (`tabEdges`, `tabGap`); `e2e/tests/design-layout.spec.ts` (tab row, title gap and left edges).

## 4. Wizard

- **Used for:** a guided flow with a step bar on top, only the current step, and Back and the primary action at the bottom. A wizard that changes something ends with three steps, in order: Review, then the work (its own verb in the "-ing" form), then Done (UX-30). Review shows what will happen in numbers and words, and the line "Nothing has changed yet." Earlier steps stay reachable, and Review counts again after a change. Its one primary is named by the work and its count. The work step shows live progress and has no Back. Done shows what really happened, never the plan, and its one primary is the next action. A job under about a second opens Done at once. A stopped or failed job still ends at Done and says what was done and what is left. A step that only reads before Review is named by what it reads ("Reading files"), never "Checking". Loading the data of the current step is a state of that step, never a numbered step of its own: the step row starts at 1 with the first step the user acts on and shows no check while loading, the step shows one wait line, its primary is locked with the reason, and Back is free.
- **Looks:** a step bar on top, one step in the middle, and Back and the primary action at the bottom. From 601 px up the step bar is one row with every step the same width (UX-15); on a phone the steps wrap. A wizard in the tray's small window (`Page frame="compact"`) keeps the wrapped bar at every width. The left button says Back, or the words the page gives it: `Not now` on a Review that only asks, `Close` after a failure, `Open Updates` on Done. A wizard whose work goes on without its window (an update the service runs) has `Hide` beside the busy primary while it works; Hide stops nothing, so it is not Stop.
- **Failed step:** with the phase `failed` a page may give `failedAt`, the index of the step that failed. That step is marked failed (✕), is the current one and is not ticked; later steps stay locked. Without it a failure shows as before.
- **Paused and stopped primary (CRSP248):** a page may give `endPrimary` ({label, onPress}) for the primary of the paused and stopped phases when it is not Start again ("Restart this PC now", "Continue"). Step, lock, Stop and busy stay in the part.
- **Steps variants (CRSP474, D148):** `stepsVariant: bar | list | rail`. `bar` is the row above; `list` puts one step on each line; `rail` puts the steps in a side column beside the work from 601 px up and as the list on a phone. The step, lock, Stop and busy state are the same in all three and stay in the part: a later step cannot be pressed, a finished step can only until the work runs, Stop shows while the job can stop, a button that started work is disabled and says so. A layout picks the variant; it never draws its own step row.
- **Progress list (CRSP474):** `progressList` is a list of rows `{name, status}` (`done`, `active`, `later`, `failed`, `skipped`) that the wizard draws under the live line: a glyph, the name and the state word (`✓ done`, `▍ working`, `○ waiting`, `✕ failed`, `– skipped`; a skipped row is muted like a waiting one). A state is never colour alone (UX-58). The existing `progress` prop stays the one live line.
- **Guide line and row detail (CRSP497):** `guide` is one plain sentence the wizard draws under its steps, in every phase but loading: what the current step does and what it does not touch (content.md, Setup guidance words). A progress-list row may carry `detail`, one more line under it: the reason of a failed row. The step, lock, Stop and busy state stay in the part.
- **Log closed (CRSP514):** `liveOpen` (default `true`) says whether the command log of the work starts open. A wizard whose step words already say what runs and how long it takes passes `false`: the log starts closed behind its own button and the person opens it when they want the commands. The step, lock, Stop and busy state stay in the part.
- **Danger primary (CRSP809, D626):** the primary of the step that starts the work may carry `kind: 'danger'` when the work deletes something (the Confirm of a removal). It is drawn as the danger button, ready and while it runs (busy word `Removing`); the step, lock, Stop and busy state stay in the part. A page that does not pass it keeps the primary.
- **One box under the step row (LOOK421, N14):** the step content and the action bar share one box (`.ds-wizard__main`) under the step row. The bar is sticky inside that box, so it never covers the step row and always follows the content: step row, content, bar, at every width, and the box never grows past the column (no sideways scroll at 393 px). On a phone the step row wraps and is never hidden. `noBack` draws no Back button on a step that cannot be gone back to (Joining and Done of Add a machine); `doneSecondary` ({label, onPress}) is a second action beside Back on Done when the primary goes on to another job; at the end the live log is drawn after the step content, so the result comes first. The step, lock, Stop and busy state stay in the part.
- **Picture slot (CRSP474):** `picture` is a decorative picture drawn after the step content once the wizard is done (`done`, `done-after-reload`). It is hidden from screen readers; the words of Done carry the result.
- **Source:** `src/ui/wizard`
- **Rules:** UX-5, UX-4, UX-24, UX-30, UX-35.
- **Guard:** none yet.

## 5. Sticky action bar

- **Used for:** keeping the primary action in reach on a long page or a small screen. Its reason line sits above the buttons.
- **Looks:** a bar fixed to the bottom edge with a quiet reason line above the buttons. It has a soft shadow.
- **Source:** `src/ui/action-bar`
- **Rules:** UX-4, UX-14, UX-16, UX-42.
- **Guard:** `e2e/tests/web-console/ux-routes.spec.ts` (`stickyWalk`: the bar stays in the window while the page scrolls, and the last text ends above it).

## 6. Action rows

- **Used for:** a list where each row has a name, a short line of facts and its own action.
- **Looks:** a plain row with a name, a quiet line of facts and one button at the end.
- **Source:** `src/ui/action-row`
- **Rules:** UX-8, UX-25, UX-16.
- **Guard:** none yet.

## 7. Buttons

- **Used for:** every action. Primary, secondary and quiet styles. A running button is not pressable and says it is running.
- **Looks:** a filled primary, an outlined secondary and a text-only quiet button, all with a clear focus ring. A button and a chip are as wide as their label (`white-space: nowrap`, `flex: none`, `inline-size: max-content`, `min-inline-size: var(--ds-target-min)`): a long label gets a short word (_Set up parity_), it never wraps or shrinks.
- **Source:** `src/ui/button`
- **Rules:** UX-4, UX-8, UX-13, UX-16.
- **Guard:** `e2e/tests/web-console/ux-routes.spec.ts` (`wrapped`, `wordBroken`: a button label is on one line and no word is broken inside).

- **Row menu (LOOK411, `RowMenu`):** one button at the end of a table row that opens a short list of choices for that row (Change size: Automatic, Light, Normal, Heavy). The page passes `label`, `name` (the row), `items` (`value`, `label`, `current`) and `onPick`. The choice in force reads "(now)" and pressing it changes nothing. A press outside or Escape closes it (the shared popover dismiss). Use it for a rare per-row choice; a common action is a row button.

## 8. Card, card grid and facts list

- **Used for:** a pane: a boxed section; the grid that lays panes out; and a short list of name and value pairs inside a pane. Every titled part of a page is a pane (`Pane`; `Section` and `Card` are panes). A pane may carry a count after its title and actions that belong to the pane as a whole (a Make or Add button); they sit in the pane's one action row at the bottom, never on the border (UX-69). A note stays a note (component 5) inside the pane.
- **Looks:** a box border (`--ds-color-border`, corners from `--ds-radius-2`) with the title cut into the top border: `┤ Machines 3 ├`. The title and count are drawn in `--ds-color-primary` over `--ds-color-page`; the `┤ ├` marks are the border colour. A pane has one inner edge (`--ds-pane-inner`: 16 px, 12 px at phone width) for its title, fields, help text, notes and table. The action row is at the pane bottom, right aligned, Cancel then the one primary; at phone width the buttons stack full width, primary first (UX-37). Help text is as wide as its field. When focus is inside a pane, its border takes the focus ring colour (`--ds-color-focus`), so the user sees which pane has focus (UX-17). Panes sit in an even grid. A pane that holds panes or a card grid leaves half a touch target plus a gap (`--ds-target-min` / 2 + `--ds-space-2`) above its first row, so the title of a card never covers the title of its section (OPS48). The facts list has the name above its value.
- **Source:** `packages/ui/src/components/Pane.tsx` (`Pane`), `Card.tsx`, `layout.tsx` (`Section`)
- **Rules:** UX-10, UX-1, UX-15, UX-37.
- **Guard:** none yet.
- **Extended (CRSP473, LOOK84 B3):** four optional props; a pane without them draws as before. `cli` puts a command in the head at the right of the top border as read-only text `❯ crsp job list` (the Command echo, component 102, replaces the plain text when it lands); `number` (1 to 9) draws a small raised digit before the title, hidden from assistive technology, and sets `data-pane` for a layout's number keys; `fold` (`{summary, open?}`) shows one summary line until the person opens the body, with the native disclosure (Enter and Space, the open state is announced); `tone` (`ok`, `note`, `needs`, `problem`, `accent`, `quiet`) colours the border and the title with the state token in every theme (`--ds-color-done`, `-note`, `-needs-you`, `-problem`, `-accent`, `-text-muted`), the focus ring still wins on the border, and the state is always also in words inside the pane (CORE-5). Contrast: the tone tokens are 4.5:1 as text and 3:1 as a border on the page and the surface in all 12 themes in both modes (`scripts/design/themes.test.ts`). Rules: UX-10, UX-51, UX-17, CORE-5. Guard: `packages/ui/src/components/extend473.test.tsx`.

## 9. Dialog and sheet

- **Used for:** one overlay component with three forms, chosen by screen width and by purpose (UX-43). On a small screen it is a bottom sheet. On a wider screen it is a centred dialog when it changes data, or an anchored popover when it only changes the view. The one question card that asks first (Cancel left, the action right) is the dialog form (UX-9).
- **Looks:** a panel over a dimmed page, with a title and close button on top, a body in the middle and the buttons at the bottom. On a small screen it rises from the bottom edge.
- **Source:** `src/ui/dialog`
- **Rules:** UX-9, UX-17, UX-16, UX-35, UX-43, UX-44, UX-45, UX-46, UX-47, UX-48.
- **Guard:** none yet.

### Forms

| Form         | When                                                                                          | Behaviour                                                              |
| ------------ | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Bottom sheet | Below `--ds-bp-sm` (600px), for both purposes                                                 | Slides up from the bottom edge. Full width. The page behind is dimmed. |
| Dialog       | At `--ds-bp-sm` and wider, when it changes data (a question, a form, a confirm)               | Centred. The page behind is dimmed. It is modal.                       |
| Popover      | At `--ds-bp-sm` and wider, when it only changes the view (a filter, a sort, a display choice) | Anchored to its opener. No dimming. It closes on a click outside.      |

A small-screen popover is a bottom sheet, so a thumb always reaches it. One component renders all three; a screen never builds its own overlay (UX-2).

### Anatomy

1. **Handle.** A short bar at the top edge of a bottom sheet that can be dragged down to close it. A dialog and a popover have none. A sheet without a drag has none either. The handle is decoration: the close button is the real control (UX-17).
2. **Header.** The title (a section title, one line) and a close button (at least `--ds-target-min` square, labelled "Close"). The title is what the overlay is named by.
3. **Body.** The content. It is the only part that scrolls. The header and footer stay in view.
4. **Footer.** The one primary action on the right, and Cancel on the left (UX-4, UX-24). A view-only popover has no footer: its choices apply at once, and the close button ends it.

### Sizes

| Size          | Width                                                   | Use                          |
| ------------- | ------------------------------------------------------- | ---------------------------- |
| Sheet         | the full screen width, at most 90% of the screen height | small screens                |
| Small dialog  | `28rem`                                                 | a question with a short line |
| Medium dialog | `40rem`                                                 | a form                       |
| Popover       | the width of its content, at most `20rem`               | a few view choices           |

The body scrolls when the content is taller than the space. The overlay never grows past the screen (UX-16).

### Tokens

- Surface: `--ds-color-surface`. Dimmed page: a `--ds-color-text` layer at a low opacity. Edge: `--ds-color-divider` and `--ds-hairline`.
- Corners: `--ds-radius-3`. Shadow: `--ds-shadow-3`.
- Gaps: `--ds-space-4` inside the header, body and footer; `--ds-space-3` between footer buttons.
- Z-order: `--ds-z-overlay` for the dimmed page, `--ds-z-dialog` for the overlay, `--ds-z-menu` for a popover.
- Motion: `--ds-duration-slow` for a sheet, `--ds-duration-base` for a dialog or popover, with `--ds-ease`.
- Focus ring: `--ds-focus-width`, `--ds-focus-offset`, `--ds-color-focus`.

### Behaviour

- **Focus trap.** While a modal form is open, Tab and Shift+Tab move only between controls inside it. The page behind is inert.
- **Escape closes.** Escape closes every form and counts as Cancel. A form with unsaved input asks first.
- **Focus in and out.** On open, focus goes to the safe choice: the first field of a form, or Cancel in a question. On close, focus returns to the opener (UX-35). If the opener is gone, focus goes to the page's heading.
- **Scroll lock.** While a modal form is open, the page behind does not scroll, and it does not jump when the lock starts or ends. A popover does not lock.
- **Outside click.** A click on the dimmed page closes a popover. It closes a sheet or dialog only when nothing is entered.
- **Motion.** A sheet slides up and a dialog fades in, both short (UX-36). Under `prefers-reduced-motion` the overlay appears and goes at once (UX-17).

### Accessibility

- The overlay has `role="dialog"`. A question that needs an answer before anything else uses `role="alertdialog"`.
- A modal form has `aria-modal="true"`. A popover is not modal and does not set it.
- It is labelled by its title (`aria-labelledby`). A line of explanation is its description (`aria-describedby`).
- The close button has a text name. The handle is hidden from assistive technology.
- Contrast and the focus ring follow UX-17 in every theme.

### When not to use it

- To tell the user something: use a message or the banner (component 18).
- For a guided flow of steps: use a wizard (component 4).
- For content the page needs to work: put it on the page (UX-14). An overlay is for a short, focused task.
- For a long form or a task of several steps: use a page.
- For a list of actions at the end of a card: use buttons in the card (UX-37).
- For one more overlay on top of an overlay: change the first one instead. Never stack them.

## 10. Pager

- **Used for:** moving through a long list. A preview ends with "See all N". The pager takes a noun ("Files 1-24 of 32").
- **Looks:** a small bar with Back and Next, and a line that names what is shown and how many there are.
- **Source:** `src/ui/pager`
- **Rules:** UX-11, UX-7.
- **Guard:** none yet.

## 11. List toolbar

- **Used for:** search, filters, the count, and the grid or list toggle above a list. The filter bar extends it: the search field, a Filter button that shows its active count, and a labelled Sort that is always visible. Active filters show as chips, with Clear all after them. The filters themselves open in a sheet (component 9) that ends with a primary "Show N items". The bar is not sticky.
- **Looks:** one row above a list with a search field, the filter button, the count and the view toggle. Every list screen (Repositories, Machines, Runners, Jobs, Images and caches, Users, Audit log) uses this one part and passes the parts in its slots: search, filters, selection (Select all N and Clear only; the count "N selected" and the buttons that act on the selection belong in the foot action bar, UX-71, CRSP426), count, and the list's own actions (Add). The row is one line on a wide screen and wraps only when it does not fit (360 and 393 px). A screen never lays the toolbar out itself.
- **Source:** `packages/ui` `ListToolbar` (`src/ui/list-toolbar`)
- **Rules:** UX-7, UX-11, UX-16.
- **Guard:** none yet.

## 12. Segmented choices and filter chips

- **Used for:** picking one of a few views (segmented), or turning filters on and off (chips).
- **Looks:** a row of joined buttons with one chosen (segmented), or small round-ended chips that show on or off. A filter with two states, such as Pool on and Pool off, is segmented with a first choice All, never two loose chips. Chips stay for filters with more than two answers. A view switch (Runs and Jobs, 7, 14 and 30 days) is segmented without the All choice (`allLabel={null}`): one view is always chosen.
- **Source:** `packages/ui` `Segmented` (`src/ui/segmented`), `Chips`
- **Rules:** UX-8, UX-17, UX-22.
- **Guard:** none yet.

## 13. One-choice list

- **Used for:** picking one answer from rows (up to 6) or a drop-down (7 or more). A multi-choice list starts with Select all N and Clear.
- **Looks:** rows with a round mark where one is chosen, or a drop-down when there are many.
- **Option with detail (LOOK14):** an option may carry a name, a value and a description. The radio sits on the first line. Line 1 is the name in bold. Line 2 is the value in the normal colour, when the option has one. Line 3 is the description in the muted colour. Options are one plain list set apart by a space token only: no border, no divider line, no bar and no tint on any option, with or without a description or a reason (LOOK378, D667). The whole option is the click target, with a hover; the filled radio and the bold name mark the chosen one. An option's own field (such as Another address) shows under its description only while the option is chosen. Every radio of the list, with or without a description, sits on the list's own left edge (LOOK144). A page passes the three parts as data (`Choice.label`, `Choice.detail`, `Choice.description`, `Choice.extra`) and never joins them into one label.
- **Short row (CRSP412, approved 29 Nov 2026, built in CRSP428, UX-100):** 2 to 4 answers of one or two words and no description sit side by side in one wrapping row (`data-short` on `.ds-choice`), the same round marks and the same click targets; at 360 px the row wraps between answers, never inside one. Picked from the data by `ChoiceField` (`isShortChoiceRow`), never by a page; a list whose answers show a reason why they are off keeps one answer to a row.
- **Source:** `src/ui/choice-list`, `packages/ui/src/components/Fields.tsx`
- **Rules:** UX-12, UX-22, UX-7, UX-100.
- **Guard:** DOM layout rule `choice-row` (`scripts/design/dom-layout.ts`) at 360, 393 and 1300 px; `packages/ui/src/components/ux100-short-row.test.tsx`.

## 14. Form field family

- **Used for:** a field (name, help, box, error), a toggle (saved at once) and a check box (waits for Save). Boxes come in three widths. A text area is the same field with several lines, for a list with one item per line; it keeps the same name, help and error places and takes the full width. The number field of the number keypad (37) takes `decimals` for a measure such as 16.5 GiB. A field for a secret (a password) hides what is typed; the screen never fills it in again and says beside it whether one is set. A file field lets the person choose one file in place of the browser's own file box: empty (a dashed drop zone with "Drop the file here, or" and a Choose a file button), chosen (file icon, name, size, Change and a remove button) and refused (a Problem border and the reason the caller's `validate` gave). It keeps a real hidden input for the picker, drag and drop, the `accept` filter, and the same name, help and error places; the screen reads the file and never shows what is in it, and it is locked with the rest of the form when the person may not use it. Fields that sit in a row (component 43) share one height, and a name that is too long wraps whole. Fields side by side in a row of any kind share one width class and one box width, and their boxes share one top line: the fields top-align and the row gives the name, the box, the help and the mistake one grid row each, so a name or help that wraps never pushes a box down or leaves a gap above it (CORE-7, UX-23, UX-78; LOOK49). A number field is the short width. A check box or radio is drawn on the left edge of the field column, not indented by its hit area (LOOK25). On an edit screen a field whose value differs from what is saved takes `changed` and is marked with the word "Changed" at the end of its name line, in the primary colour (the box border follows); the mark is drawn by the shared parts, never by a page, and does not change the field's name for a screen reader (LOOK21, UX-71).
- **Looks:** a name above a box, a help line below it and an error line in the Problem tone when needed. A switch is a button with On or Off and its name always beside it; pressing the name works the switch. A check box and a radio are drawn 16 px inside a 44 px hit area (UX-16).
- **Source:** `src/ui/field`; `packages/ui/src/components/FileField.tsx`, `packages/ui/src/components/Fields.tsx`
- **Rules:** UX-20, UX-21, UX-22, UX-23, UX-24, UX-10, UX-16.
- **Guard:** `packages/ui/src/components/look6-8.test.tsx` (file field states, drop and accept; file list field).
- **Select field `disabled` (CRSP920, LOOK510):** the drop-down (also its `compact` form) can be disabled while a change it belongs to cannot be edited, such as the rows of the Runners pane while a removal runs; the page says why where the action is (UX-38).
- **File list field (component 14c, CRSP347):** the file field for many files. One dashed drop zone takes several files at once (drop, or *Choose files*, then *Add more files*); each file is one row with its name, its size (`formatSize`) and *Remove {name}*; a file with the same name replaces the earlier one. It keeps the name, help and error places of the field family, never shows the content of a file, and takes `initial` for a wizard that comes back to its Files step. Source: `packages/ui/src/components/FileListField.tsx`, `packages/ui/src/components/Fields.tsx`, rows in `components.css` (`.ds-file__list`, `.ds-file__row`). Rules: UX-10, UX-20, UX-21, UX-23. Guard: `packages/ui/src/components/look6-8.test.tsx` (FileListField).

## 15. Tables and list rows

- **Used for:** a table to compare three or more facts; rows for everything else. Rows become a stack of name and value lines on a phone. Column heads sort.
- **Looks:** a plain grid with light lines and a bold head row. Heads stay on one line and are bottom-aligned; inside a pane the first column starts on the pane's inner edge, with no extra inset (UX-69). On a phone (under 600 px) each row is a stack of `name  value` lines, the first column as the bold title line; a column marked `secondary` is left out of the stack. Given a `title` the table is drawn inside a pane with the title and the row count. The head of a sortable column is a button at least 44 px wide and high (UX-16); the row under the cursor stays in reverse video (component 41). A row that cannot be used now is shown in grey (`inactive`, UX-70): its text and links use `--ds-color-text-inactive` and links stay underlined; the reason and the link that fixes it sit in the row itself, with a `Tag`, never only in the grey. **Long text in a cell (LOOK19):** a column's `long` text is one line with an ellipsis (`ds-table__clip`, at most 40 characters wide, the full cell width at phone width) plus a button (`expandLabel`: _Full error_ for a failed runner, _Details_ elsewhere) with `aria-expanded` and `aria-controls`. The button opens the full text in a full-width row under the row (`expandedRow`, `role="region"`, named by the button's word and the row), pressed again it closes; no dialog, focus stays on the button, the row is not a list row for `j` and `k`. The one line is the server's short reason when the record has one, else the part before the first " (" or ": ", cut at 60 characters (`summarize`); text of 40 characters or less shows whole, with no button. `CappedList` shows at most two items and a count (_self-hosted, windows +2_) with the full list in visually hidden text. A page passes the text as data, it never draws the clip, the button or the row (UX-49: nothing scrolls sideways). **A row that opens to more than text (RES16):** a table given `detail` (`label`, `render`) ends every row with a button (_Jobs_ for a run) with `aria-expanded` and `aria-controls`; it opens the page's own content, for example the waterfall of a run's jobs, in a full-width row under the row (`role="region"`, named by the button's word and the row) and closes again. A cell shows one number, not a range, and a long name is cut with component 56. **One line a row (RES17, UX-72):** a table given `oneLine` keeps every cell on one line, with a value made for one line (see column kinds below) and the full text as hover text (`title`, from the column's `title` or its text); the style never cuts a cell (CRSP210): a value that does not fit wraps at a word or anywhere, so the row grows, a row of one list has one height (a button's height plus the cell padding), the long-text button sits inline at the right of its cell, and the last column is the row action. **Fits its pane (CRSP495, UX-49):** a one-line table is never wider than its pane at 1300 px and wider, and no row button is cut by it; the reason of a long text keeps a line of at least 20 characters (`min-inline-size: 20ch`, it asks for 36 and takes what is left), the button of a cell's long text (_Full error_, _Details_) is a small text button (no border, no fill, underlined, still a 44 px target) so it does not read as a second row action, a name in a fit cell is as wide as the name up to 24 characters and never breaks at a hyphen, and the wide row-action column is `12rem` for every button. The check is `tableFit` in `e2e/tests/web-console/ux-guards.ts`, run for every route at 1300 and 1800 px. **Column kinds (RES18, UX-72):** each column of a one-line table is `fit` or `grow` (`kind`; without one, grow for a column with `long` text, else fit). A fit column is as wide as its widest value or head, on one line, never cut: dates, times, counts (_7 of 7_), the result, a short id, the row action. A grow column takes the width its values need from what is left, at least `--ds-cell-grow-min` times its weight, and wraps its text, the full text on hover (repository, workflow, job, reason). The weight sets the narrowest the column gets (CRSP210); it was the share (`grow`, a number, default 1, D102): a column with `grow: 2` takes twice the width of one with 1. Repository, Workflow and the group name have weight 2, Branch and the other grow columns 1, so a long repository name is not cut hard at 1220 to 1300 px. The weight changes only the split of the free width; a fit column is never cut. A branch is cut in the middle (`middle`: the start and the last six characters stay). `Cut` keeps a fixed end next to a cut name: the run number after a workflow (_Docs #8133_), the time after a job (_docs-check, 39 s_). The page declares the kind and passes data; at phone width the kinds do not apply. At 1300 px a table whose fit columns do not fit moves its least useful column into the detail. A table given `action` (`label`, `to`, `name`) ends every row with component 57 in a column of `--ds-row-action-width`; at phone width it is the last line of the card, full width, in the same place in every card. The page passes data only.
- **A dense list (CRSP391):** three opt-in `Table` props, none changes another table's default. `detail.rowOpen`: the row itself opens its details with a click or Enter (a link or button inside the row keeps its own action), the row has `aria-expanded` and `aria-controls`, and there is no button column; for a list of short rows. `compact` (with `oneLine`): a row is one line of text high, not a button high; a value that does not fit wraps and the row grows. `fold="lines"` with a column `line` of 1 or 2: at phone width a row is two lines, the line 1 cells side by side (the name, the status), the line 2 cells muted under them; each cell takes its own width and a line with more cells than fit wraps between cells, so no cell is squeezed below its words (CRSP738); a `secondary` column is still left out. Used by Pool > Queue Analysis. Guard: `packages/ui/src/components/TableRowOpen.test.tsx`. **Every table that is not one line a row (CRSP738, UX-49, UX-72):** from 600 px its cells stay on one line, except a `grow` column (a name that may be long), which wraps so the table stays inside its pane, and a cell with a status word, its reason and the _Full error_ or _Details_ button, which stacks the three in one column of the cell, as the one-line table does (CRSP710); such a row is taller by design.
- **A row that is the link (LOOK316, LOOK348):** `onPress`: a click anywhere on the row but a link, button or box in it, and Enter on the focused row, open it; `data-press` gives the pointer. The row does not expand. Used by Pool > Repositories, whose row opens Timeline with the Repository set (CORE-3, CORE-5, UX-17).
- **Row under the cursor (OPS87):** a focused or active row is reverse video. A `Status` in it, and the opened full text of its row (`expandLabel`), take a text colour that reads at WCAG AA on the fill: the status word keeps its meaning in its word and sign, never in a colour that fails on the fill.
- **Source:** `packages/ui/src/components/Table.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-25, UX-16, UX-17, UX-18, UX-39.
- **Guard:** none yet.

## 16. Progress bar

- **Used for:** a wait. Filled when the total is known, animated when it is not. It always names what is happening. With `phases` (weighted) it shows the real percent of the whole job; a phase with no percent shows an indeterminate bar, the reason and the time elapsed (UX-88).
- **Looks:** a thin bar that fills from the start, with a line of text that names the work. In the Terminal themes (Blocks and Dots alike) it is a row of 20 shared segments in the primary colour, filled in steps of 5 %; an unknown total is the same row with its segments pulsing (UX-91, CRSP369). A progress bar never sits inside a Note: where a Note would carry one, the Note is one short line and the bar is drawn by the pane that owns the work (CRSP364). The bar of a loading, empty or failed state spans the full width of the state box in every layout, so its 20 segments are always visible (CRSP788).
- **Source:** `src/ui/progress`
- **Rules:** UX-29, UX-88, UX-17, UX-19.
- **Guard:** `packages/ui/src/components/LiveProgress.test.tsx` (weighted phases, indeterminate with reason).

## 17. Badges and counts

- **Used for:** a short status word or number next to a name. A badge is information: it never looks like a button.
- **Looks:** a small flat label with no hover, set next to a name.
- **Source:** `src/ui/badge`
- **Rules:** UX-8, UX-26, UX-17.
- **Guard:** none yet.

A `Tag` is the small outlined label that names a kind next to a word, such as `inactive type` after Public on an inactive row (UX-70). It is flat, like a badge, and has the radius of an input. Source: `Tag` in the shared UI package. Guard: `packages/ui/src/components/look13.test.tsx`.

## 18. Messages and banner

- **Used for:** the four tones (Done, Note, Needs you, Problem); a button's one-line result; and the one app-wide banner slot.
- **Looks:** a box with a bar down its left side, an icon and a word for the tone, then one line of text.
- **Source:** `src/ui/message`
- **Hide a note:** a Note without an action has a small x button named `Hide` (v1 content: Dismiss is retired), reachable by keyboard. It is never on Done, Needs you or Problem. A dismissed note stays hidden in that browser (kept per note in local storage, safe when storage is blocked) and comes back when its text changes. A short state note (saving, looking for a release, stopped, live updates paused) passes `dismissible={false}`.
- **Rules:** UX-26, UX-27, UX-14, UX-17.
- **Guard:** none yet.

## 19. Empty, failed and error states

- **Used for:** a place with nothing to show, something that failed, or content that could not load. It says what, why and what next.
- **Looks:** a block with a short title, one line of why and one button for what next, shown once. A page passes its headline as `pageTitle` and its next action to the state only, so a failed or empty page keeps its h1 (UX-17) and the action is never also in the page header (UX-64).
- **Source:** `packages/ui/src/components/State.tsx`
- **Rules:** UX-6, UX-28, UX-3.
- **Guard:** none yet.

## 20. Selection bar

- **Used for:** acting on the items the user selected. It shows the count of what is selected and visible.
- **Looks:** a bar that appears when something is selected, with the count and the actions.
- **Source:** `src/ui/selection-bar`
- **Rules:** UX-7, UX-12, UX-13, UX-38.
- **Guard:** `e2e/tests/web-console/ux-routes.spec.ts` (`selectAll`: Select all N and Clear; `stickyWalk`: the bar stays in the window).

## 21. Search bar and find layout

- **Used for:** the search or filter bar, and the layout of a page that finds things: the bar, then the chips or toolbar rows, then the content, always in that order at the same distances. The bar has an icon, the field, and one small x inside the field that empties it and keeps focus.
- **Looks:** a field with a search icon on the left and a small x inside on the right, then the chips, then the content.
- **Caret:** every single-line text box (the search bar, the command palette box of component 38, the text field of component 14, the typed date of the date picker) shows the Phosphor block caret instead of the browser's thin line (look review option A, LOOK33). The block is `--ds-color-primary`, sits at the real insertion point, follows typing, the arrow keys, Home, End and clicks, and shows only while the box has focus. The character under it is drawn in `--ds-color-on-primary`, so it stays readable like on a terminal. It blinks with `--ds-cursor-blink` (1000 ms, steady under reduced motion). While text is selected the normal selection shows and the block does not. Right-to-left text, a password and an IME composition keep the browser's own caret, and so does a text area. The block is hidden from screen readers. It is drawn by the shared `CaretInput`; a page never draws a caret.
- **Source:** `src/ui/search-bar`, `packages/ui/src/components/CaretInput.tsx`
- **Rules:** UX-31, UX-7, UX-16, UX-17.
- **Guard:** none yet.

## 22. Check box row

- **Used for:** one check box beside its label, with the explanation on its own line below. A choice that waits for Save uses it. A row tick and a filter chip use the same part with a hidden or styled label. It has a partial state (announced as mixed), an invalid state and a disabled state.
- **Looks:** a square box beside its label, with a quiet explanation on the line below. A row may show its label in bold over the explanation and a quiet note at the end (amber when it needs the person's attention).
- **Source:** `src/ui/check-row`
- **Rules:** UX-22, UX-16, UX-17.
- **Guard:** none yet.

## 23. Slider

- **Used for:** choosing one value on a line by dragging or pressing. It has a visible name, a track and a handle, and the current value in words given by the caller. Arrow keys step by one, Page Up and Page Down by a tenth, Home and End go to the ends. On a phone the value sits above the track so a thumb never covers it.
- **Looks:** a labelled track with a round handle and the value in words.
- **Source:** `src/ui/slider`
- **Rules:** UX-40, UX-16, UX-17.
- **Guard:** none yet.

## 24. Time axis list

- **Used for:** things that happen over time, read as one axis. It has a range bar (the chosen range, Clear, zoom out and zoom in), a chart of the range with one bar per period, and the rows under a period header with its count. The range bar and the period header dock under the top bar while the rows scroll. An empty period says so and offers to widen the range. An error keeps the rows already drawn.
- **Looks:** a range bar on top, a bar chart under it, then rows grouped under period headers that show a count.
- **Source:** `src/ui/time-axis`
- **Rules:** UX-33, UX-6, UX-16, UX-18.
- **Guard:** none yet.

## 25. Page jump map

- **Used for:** jumping to any page of a long paged thing by seeing all of them. It is a grid of page tiles in reading order, each a small picture with its number. The current page is ringed and says "Now". A tile jumps there and closes the map. A page that cannot be drawn keeps its number and a quiet "No picture". It opens from one button as a sheet. On a phone there are four tiles across.
- **Looks:** a grid of small page pictures, each with its number. The current one has a ring and the word Now.
- **Source:** `src/ui/page-map`
- **Rules:** UX-32, UX-16, UX-17.
- **Guard:** none yet.

## 26. Live log

- **Used for:** a program's lines as they are written. It has a title, a Show choice (everything, warnings and errors, errors only), Follow new lines, a Full window button that grows the card over the page (Esc and "Back to normal size" shut it), and one quiet note on what is kept and that secrets are taken out. Each line has a time, the level written out, and the message. Lines come from one helper, so a job writes one started line, a progress line at most once a minute, and one finished line.
- **Looks:** a card with a title, a row of controls, and lines that each show a time, a level word and a message, in a monospace face.
- **Source:** `src/ui/live-log`
- **Rules:** UX-16, UX-17, UX-35.
- **Guard:** none yet.

## 27. Activity strip

- **Used for:** the one place that says what runs now. Closed, it is one line: the label, one running mark, the lead job's name, its bar, the count and time left, "+K more", and a button "Show all N jobs". Open, the lead shows in full and the others are aligned rows. One job shows no button. The choice is remembered per person, and a missing store never breaks it. A new or failed job opens it once. The lead is the job that ends last.
- **Looks:** a one-line strip with a running mark, the lead job's name and bar, and a button to open the rest. Open, it shows aligned rows.
- **Source:** `src/ui/activity-strip`
- **Rules:** UX-34, UX-19, UX-29, UX-17.
- **Guard:** none yet.

## 28. Dates, times and numbers

- **Used for:** the one formatter for every date, time, number, size, percent and time left. No screen builds its own string. The formats are in content.md.
- **Looks:** no look of its own. It gives every screen the same text for a date, a size and a count.
- **Source:** `src/lib/format`
- **Rules:** UX-18.
- **Guard:** none yet.

## 29. Table export

- **Used for:** the Export button of a table. It writes every row in the order shown, neutralises text that looks like a formula, and names the file for what it holds, then the date and time. A page that offers it does not name the file format in its lead.
- **Looks:** one quiet button at the end of a table's toolbar.
- **Source:** `src/ui/table-export`
- **Rules:** UX-39, UX-25, UX-18.
- **Guard:** none yet.

## 30. Picture card, grid and rail

- **Used for:** a thing that is a picture (a cover, a portrait, a photo) shown as a tile with its title and one quiet line. The whole tile is one link. A small badge may sit on the corner and a bar may show progress. Tiles sit in a grid that fills whole rows, or in one horizontal rail. A tile lifts a little on hover and focus, and never over the next tile. Placeholders keep the final size, so nothing moves while loading. Items that are not pictures are rows, not tiles.
- **Looks:** a picture tile with its title and one quiet line below. Tiles sit in an even grid or one sideways rail.
- **Source:** `src/ui/picture-card`
- **Rules:** UX-10, UX-11, UX-8, UX-16, UX-36.
- **Guard:** none yet.

## 31. Chart with a text alternative

- **Used for:** numbers over time or in shares, drawn as inline SVG to scale, labelled, in token colours. Each chart has a text or table alternative. A chart shows the top N and then "See all N". Key numbers are lettered figures, never tiles.
- **Looks:** a drawn chart with labelled axes and token colours, and a table or text under it. Key numbers are large lettered figures.
- **Source:** `packages/ui/src/components/Charts.tsx`
- **Rules:** UX-41, UX-17, UX-18, UX-11.
- **Guard:** none yet.

## 32. Shared component rules

- **Used for:** the rules every component above follows. A component that breaks one is extended, never copied (UX-2).
- **Looks:** no look of its own. It sets how the parts above treat each other.
- **Source:** `src/ui`
- **Rules:** UX-1, UX-2, UX-8, UX-13, UX-37.
- **Guard:** none yet.

| Component        | Rule                                                                                            |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Primary button   | One per region. It is named by what it does.                                                    |
| Secondary button | Grouped in one actions row next to the primary. In a card, one per line at the card width.      |
| Danger button    | Always followed by the in-page question card (UX-9), never a browser box.                       |
| Link             | Used for navigation, and inside running text. An action is never a plain link.                  |
| Metadata line    | Quiet text with a middle dot between facts. Equal years collapse ("2015", not "2015-2015").     |
| Status text      | Plain text, emphasis by weight. A warning is a quiet line with its action.                      |
| Tag              | A small flat label with no hover and no focus. It never looks like a button.                    |
| Section          | A heading with a hairline. No heavy boxes round ordinary content.                               |
| Panel            | Only for a self-contained unit that needs framing. It is the one shared card.                   |
| Progress         | A thin bar plus text ("page 12 of 24"), not a boxed chip.                                       |
| Bulk action      | Names its scope in the label ("Move all 12 files"), then a preview, then a question, then Undo. |

## 33. Other shared parts

- **Used for:** smaller parts that every screen shares. Reuse them, extend them, never copy them. The icon set: one set, and an icon beside a tone always has a word too (UX-26). The help line: one quiet line under a control, in a sentence that ends in a full stop. The compact row: one layout for an item and a group of items, with a 44 px tick target, a title on one line, one quiet second line, and at the end a size or a chevron that opens the group in place. The facts list: name and value pairs with a thin line between rows, each name above its value in a narrow card. The data hooks: the one way a screen loads and pages a list, so loading, empty and failed states are the same everywhere. Emoji are never functional icons: an icon that does a job is from the icon set. An emoji may mark a celebration.
- **Looks:** small shared parts: an icon, a quiet help line, a compact row and a facts list.
- **Source:** `src/ui`
- **Rules:** UX-2, UX-6, UX-8, UX-16, UX-17.
- **Guard:** none yet.

## 34. Change review

- **Used for:** reviewing a list of proposed changes before they are applied, such as the Review step of a wizard (component 4). A summary bar shows the counts. Each count filters the list when pressed. Change chips show the kinds of change, each with its count. A changed part is marked by more than colour: a word, an icon or a line style (UX-26). A conflict is never ticked by default, and a line says why it is a conflict. One sticky action at the bottom applies the ticked changes and shows their count.
- **Looks:** a bar of counts across the top, a row of chips under it, then the rows with a tick, a name and a mark for the kind of change. A bar fixed to the bottom holds the one action.
- **Source:** `src/ui/change-review`
- **Rules:** UX-4, UX-7, UX-12, UX-26, UX-17, UX-16.
- **Guard:** none yet.

<!-- luismc-docs component: date-picker -->

## 35. Date picker

- **Used for:** every date the user enters: a date of birth, a start date, moving something to another day. It replaces a native date input and a keypad for dates. Counts, measures and codes use the number keypad; times use the time picker.
- **Looks:** the field name and the chosen date in words over a rule; a row with previous and next month buttons around a month select and a year select; a month grid of day buttons with the weekday initials on top; and a typed entry under the grid. The chosen day is the primary fill. Today has a thicker edge. A day outside the range has a dashed edge.
- **Source:** `packages/ui/src/pickers/DatePicker.tsx` (logic in `date-picker-logic.ts`, styles in `date-picker.css` and `picker-base.css`)
- **Rules:** UX-56, UX-16, UX-17, UX-20, UX-22, UX-43.
- **Guard:** the template's unit tests (`DatePicker.test.tsx`): keyboard, value and limits. With the enforcement kit, `scripts/design/raw-inputs.test.ts` bans a native date input (UX-56).

### Behaviour

- **Value.** An ISO day (`YYYY-MM-DD`) or nothing. A day is picked by pressing it, or by typing it and pressing Enter or leaving the box.
- **Bounds.** `min` and `max`. Days outside are disabled, the month buttons stop at the range, and the year select offers only the years in it. A typed day outside the range is refused with a line that names the range.
- **Typed entry.** Three numbers in the locale's order (`DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`), separated by `/`, `.`, `-` or a space. A two-digit year and a day that does not exist are refused with a line that shows the pattern.
- **Shown value.** The header shows the chosen day through `formatValue`. Without it, the header shows the locale's long date ("14 March 2009"). This default is on purpose: a long date is easier to check, for example a date of birth. `formatValue` is the hook for the project's one date formatter; pass it when the header must match the content.md format (year-month-day).
- **Locale.** Month and weekday names, the order of the typed numbers and the week start (Monday by default) follow the locale.
- **Where it opens.** Inline, or inside the project's one overlay component (a sheet on a phone, a popover or dialog on a wider screen) with Cancel and Done. It builds no overlay of its own.

### Keyboard and assistive tech

- The picker is a group named by its field name. The day grid is an ARIA grid with one tab stop (WAI-ARIA APG, date picker).
- Arrow keys move a day or a week. Home and End go to the start or end of the week. Page Up and Page Down change the month; with Shift, the year. Keys never leave the range.
- Enter or Space picks the focused day. Escape cancels when the picker sits in an overlay.
- Each day is named in full ("Saturday 14 March 2009"). Today is `aria-current="date"`. The chosen day is `aria-selected`.
- Every button, select and box is at least `--ds-target-min` square and shows the focus ring (`--ds-focus-width`, `--ds-color-focus`) on keyboard focus.

### Words (content.md)

"Previous month", "Next month", "Month", "Year", "Or type the date", "Type the date as {pattern}.", "Pick a date from {min} to {max}." `design_system.py components` adds each word that is not there yet to the Component words table of content.md. A project changes them there and passes them through the `labels` prop.

<!-- luismc-docs component: time-picker -->

## 36. Time picker

- **Used for:** times of day and durations. `units` sets the columns: `h` for an hour setting, `hm` for a time of day such as a reminder, `hms` for a duration such as a rest or a timed hold. It replaces a native time input and a keypad for times.
- **Looks:** one line, the field name then one box (CRSP411). The box has the height and the border of a text field, holds the value as `HH:MM` in the mono font with one segment per unit, and ends with a `-` and a `+` key for touch that step the segment last used. The segment in focus is reverse video (the colours of a focused table row), the box border takes the focus colour, and no native time input chrome is drawn. The name has a minimum width so the boxes of rows one under the other share their left edge. With `unset` set (such as _Any time_) and no value, the box shows those words dimmed instead of the segments. The clock is 24-hour by default (UX-18); the locale never changes it. A caller may ask for 12-hour with `hourCycle`, which adds an AM/PM switch inside the box. An optional row of quick-pick chips sits below; the chip that matches the value is pressed.
- **Source:** `packages/ui/src/pickers/TimePicker.tsx` (logic in `time-picker-logic.ts`, styles in `time-picker.css` and `picker-base.css`)
- **Rules:** UX-56, UX-16, UX-17, UX-20, UX-22, UX-43.
- **Guard:** the template's unit tests (`TimePicker.test.tsx`): keyboard, value and limits for `h`, `hm` and `hms`. With the enforcement kit, `scripts/design/raw-inputs.test.ts` bans a native time input (UX-56).

### Behaviour

- **Value.** Always 24-hour text: `HH`, `HH:MM` or `HH:MM:SS` by `units`. The 12-hour clock is display only.
- **Clock.** 24-hour by default; 12-hour when the locale's clock is 12-hour, or when `hourCycle="h12"` is set.
- **Steps.** `step` sets the minute and second step (5 for a reminder). Hours step by 1. A value off the step snaps to the next step.
- **Limits.** Hours 0 to 23, minutes and seconds 0 to 59. Up and Down wrap (23 to 00).
- **Known limit.** There is no `maxHours` prop: a duration of 24 hours or more cannot be entered. Add it when a real need comes.
- **Where it opens.** Inline, or inside the project's one overlay component with Cancel and Done. On a dense settings screen the quick picks may also sit under the closed field.

### Keyboard and assistive tech

- The picker is a group named by its field name. Each number is a `spinbutton` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and `aria-valuetext` ("30 minutes") (WAI-ARIA APG, spinbutton).
- Up and Down change the value by the step. Page Up and Page Down by 3 hours, 15 minutes or 15 seconds. Home and End go to the lowest or highest value. Left and Right move between segments. Digits type the number: two digits fill a segment and move to the next, a first digit that cannot start a valid pair (3 to 9 for hours, 6 to 9 for minutes) is the whole number, and a pair above the limit starts over with the new digit, so a number out of bounds is never set. A colon, point or comma moves to the next segment; Backspace starts the segment over.
- Enter is Done and Escape cancels, when the caller passes `onDone` and `onCancel`.
- The - and + keys are for touch and pointer; they are out of the tab order because the keyboard already steps the number. Each is at least `--ds-target-min` square and named after the segment in use ("More minutes").

### Words (content.md)

"Hours", "Minutes", "Seconds", "More {unit}", "Fewer {unit}", "Morning or afternoon", "Quick picks", "{n} hours", "{n} minutes", "{n} seconds". The AM and PM words come from the locale. `design_system.py components` adds each word that is not there yet to the Component words table of content.md. A project changes the others there and passes them through the `labels` prop.

<!-- luismc-docs component: number-keypad -->

## 37. Number keypad

- **Used for:** counts, measures and codes only: a number of repetitions, a weight, a distance, a quantity, a one-time code. Many quick entries in a row. Never for a date, a time or a duration: those use the date picker and the time picker. It replaces a native number input.
- **Looks:** the field name; the value in a large tabular figure in a box, with its unit after it; a range line under the value ("From {min} to {max}."); a 3 by 4 grid of keys filling the width (1 to 9, then Clear in the bottom-left key, or "." when there are decimals, then 0 and Delete last digit in the bottom-right key); a quiet reason line. Inside the one overlay (`embedded`) the keypad shows no title and no buttons of its own: the overlay has the one title, and its footer has one Cancel on the left and Done as the primary on the right (UX-44). The overlay is about 420 px wide (`Dialog size="keypad"`) and a full-width sheet on a phone. Stand-alone, the keypad keeps its own title, Cancel and Done.
- **Source:** `packages/ui/src/pickers/NumberKeypad.tsx` (logic in `number-keypad-logic.ts`, styles in `number-keypad.css` and `picker-base.css`); the overlay use is `NumberField` in `packages/ui/src/components/Controls.tsx` (its optional `anchorId` is the id of the field's own box, for a deep link; the field stays a child of its grid; its optional `disabled` disables the box, so no keypad opens, when the value cannot change, and the page says why next to it, CRSP813)
- **Rules:** UX-56, UX-16, UX-17, UX-20, UX-22, UX-43, UX-44.
- **Guard:** the template's unit tests (`NumberKeypad.test.tsx`): keyboard, value and limits for a number and a code. With the enforcement kit, `scripts/design/raw-inputs.test.ts` bans a native number input (UX-56).

### Behaviour

- **Value.** Text, so a code keeps its leading zeros. `kind="number"` (default) or `kind="code"`.
- **First key.** It opens with the current value; the first key replaces it, as a native field does.
- **Limits.** `decimals` (0 has no "." key), `min`, `max` and `maxLength`. A key that would pass `max`, the decimals or `maxLength` is refused. Done is disabled below `min`, on an empty value, or on a code shorter than `maxLength`, and the reason line says why.
- **Known limit.** There is no minus key and no `allowNegative` prop: a negative number cannot be entered. Add it when a real need comes.
- **Where it opens.** Inline, or inside the project's one overlay component (a sheet on a phone). It builds no overlay of its own.

### Keyboard and assistive tech

- The keypad is a group named by its field name. The value is an `output` that is announced when it changes.
- Digits, "." and Backspace type from anywhere inside it. The keys are one tab stop; arrow keys move between them, Home and End go to the first and last key. Enter on a key presses it; Enter elsewhere is Done. Escape cancels.
- Every key and button is at least `--ds-target-min` high and shows the focus ring on keyboard focus.

### Words (content.md)

"Delete last digit", "Clear", "Cancel", "Done", "Type a number.", "The lowest is {min}.", "The highest is {max}.", "Type all {n} digits.", "From {min} to {max}." `design_system.py components` adds each word that is not there yet to the Component words table of content.md. A project changes them there and passes them through the `labels` prop.

## 38. Command palette and shortcut list

- **Used for:** the keyboard-first entry of UX-57. `Ctrl+K` (`Cmd+K` on macOS) opens a search over the areas, the items found by name and the commands the user's role allows. Focus starts in the search box. Typing filters; Down and Up (and `j` and `k` outside the box) move through the results, `Enter` opens one, `Escape` closes. `?` opens the list of every shortcut. Both sit in the one overlay of component 9 and use the search bar of component 21. A command opens the one place where it lives (UX-52).
- **Looks:** a dialog with a search bar over a list of results. A result names the thing and says its kind in a quiet word (area, machine, command). The chosen result has a weight and a tint, never colour alone. The shortcut list is a facts list of key and action.
- **Parts:** `SearchList` (`packages/ui/src/components/SearchList.tsx`) is the search box, the filtered list, the arrow movement and `Enter`; the palette uses it and a list page may too. `ArrowNavigation` (`packages/ui/src/components/Navigation.tsx`) is mounted once in the shell and gives every page Down, Up, `j` and `k` (UX-57; Down in a list's search box goes to the list's first row, D370), and with `handleRowKey` (`RowKeys.ts`) Left, Right, Home and End along every horizontal row. A page and the `Tabs` part never wire their own arrow keys.
- **Placement and nodes (CRSP474):** `CommandPalette` (`packages/ui/src/components/CommandPalette.tsx`) takes `commands` and `nodes`. `placement: dialog` (default) is the list inside the shell's overlay. `placement: inline` is a command line in the frame: a combobox with the results open under it. It opens on focus, filters as the user types, Down and Up move the chosen result (named by `aria-activedescendant`), `Enter` chooses it (the first one when none was moved to), `Escape` closes the list and keeps the text. A node is a thing of the pool (a machine, a runner, a slot, a job): it is found by its name and by its hint, and each result says its kind in a quiet word (command, node). The page gets `onPick(id, kind)`.
- **Source:** `packages/ui/src/components/Shell.tsx` (`ResultList`, `ShortcutTable`), `packages/ui/src/components/SearchList.tsx`, `packages/ui/src/components/CommandPalette.tsx`, `packages/ui/src/components/Navigation.tsx`, `apps/controller-console/src/shell/Shell.tsx`
- **Rules:** UX-17, UX-43, UX-44, UX-46, UX-47, UX-57.
- **Guard:** none yet.

## 39. Copyable command block

- **Used for:** a command the user copies and runs elsewhere, such as the install command of a machine. The Copy button copies the text and says "Copied". It changes nothing else.
- **Looks:** a monospace block with the Copy button under it. **A long line wraps** (default): the continuation lines are indented by two characters, so the eye sees where each line starts. Line numbers, where the part shows them (`lineNumbers`), stand in a column beside the first visual line of each line and never repeat on a continuation. Code that can wrap never scrolls sideways. **A block marked as not wrappable** (`wrap={false}`: a table drawn in text, a diagram, a log whose columns line up) keeps every line whole and scrolls sideways in an `HScroll` (component 93), so the text track stands under it, stretched to the full width of the block with an arrow at each end, and the line numbers stay pinned at the left edge while the code moves. The browser's own bar is never drawn (UX-97).
- **Source:** `packages/ui/src/components/Controls.tsx` (`CodeBlock`), `packages/ui/src/components/State.tsx` (the Details of a failed state wraps)
- **Rules:** UX-1, UX-17, UX-27, UX-49, UX-97.
- **Guard:** `packages/ui/src/components/Controls.test.tsx`, `packages/ui/src/components/HScroll.test.tsx`.

## 40. Level meter

- **Used for:** a level against a limit that is not a wait: memory, CPU and slots against a machine's budget (UX-41). The value is also said in words, so the bar never stands alone (UX-17).
- **Looks:** a name, a thin bar filled to the level, and the value in words ("40% of 80%"). Over the limit the fill changes tone and the words say so.
- **Source:** `packages/ui/src/components/Progress.tsx` (`LevelBar`)
- **Rules:** UX-17, UX-41, UX-58.
- **Guard:** none yet.

## 41. Selected row and key-hint bar

- **Used for:** showing which list row is selected, and which keys work (UX-57).
- **Looks:** the selected row of a table or a result list, the row under the cursor (`j` and `k`, or a click or Tab), is in reverse video: `--ds-color-primary` fill with `--ds-color-on-primary` text. A row the user has ticked (a choice list) takes the `--ds-color-selection` fill and keeps its text colour. The key-hint bar is fixed at the window foot, with a thin top border; its keys sit inside the page frame (UX-69). Each key is listed once, whatever the spelling (`j / k` and `j k` are one key). It lists only the keys that work on the page: a page registers its keys (`useKeyHints`) and a part that adds keys registers them too, so `j / k` and `Enter` show only where a list exists. Each key is in the key style of component 38. The hints are text, never buttons (UX-8). The bar is not drawn on a touch or coarse pointer, where there are no keys. The page reserves the bar's real height, which is read from the bar itself (it wraps onto two lines on a phone), not a fixed 44 px. `variant` (CRSP472): `bar` (the default, as above), `inline` (the same list inside the status line, component 101, with no bar and no fixed place) and `legend` (the list as a numbered or function-key legend, one key and its word each); both are text, never buttons, and are not drawn on a coarse pointer.
- **Console (CRSP772, owner decision D424):** the console frame has no footer: it passes no key-hint bar and no *Data as of* line to any layout. The keys still work; `?` lists them (UX-57).
- **Source:** `packages/ui/src/components/Table.tsx`, `packages/ui/src/components/KeyHints.tsx` (`KeyHints`, `useKeyHints`), the `hints` slot of `Frame`, `packages/ui/src/components.css`
- **Terminal theme:** the selected row is the `--ds-color-selection` tint with a 2 px `--ds-color-primary` inset on its left edge (CRSP300), and the key-hint bar shows each key in the main text colour over dim words.
- **Rules:** UX-8, UX-50, UX-57, UX-60.
- **Guard:** none yet.

## 42. Theme choice

- **Used for:** the Theme choice in Settings, Appearance (UX-60): a one-choice list (component 13) of the six themes.
- **Looks:** each row shows the theme name and, under it, a small row of that theme's colours (surface, primary, Done, Note, Needs you, Problem) in a box in the theme's page colour. The swatches are drawn from the theme's own tokens; the row is decoration and the name carries the meaning. The theme row may show a `ThemePreview` of that theme in dark and one in light (`Choice.preview`) instead of the swatch row; Settings, Appearance does. A choice with previews is drawn as cards at any count (never a drop-down, UX-22) in a grid, 3 per row on a desktop, 2 on a tablet and 1 on a phone; each card holds the radio, the theme name and the dark and light previews side by side (every card, a Terminal one too, holds both, CRSP371), the whole card is the choice, and the selected card has a 2 px primary border. The mode (system, dark, light) is a second one-choice list beside it. `ThemePreview` is a small live sample of a theme in dark or light: a pane with its title in the border, a selected row in reverse video and a primary button, all from that theme's tokens. It is a picture with one label, not a control.
- **Source:** `packages/ui/src/components/Fields.tsx` (`Choice.swatch`, `Choice.swatches`), `packages/ui/src/components/ThemeSwatch.tsx`, `packages/ui/src/components/ThemePreview.tsx`, `packages/ui/src/themes.ts`
- **Rules:** UX-22, UX-55, UX-60.
- **Look (CRSP470):** in Settings, Look the card shows `Choice.swatches`: a dark and a light Theme swatch (component 95) under the name, and the layout's own theme comes first as `{layout} (Default)` and is not listed twice.
- **Guard:** `scripts/design/themes.test.ts` (tokens and contrast); `apps/controller-console/src/screens/settings/Settings.test.tsx` (picking and keeping a theme).

## 43. Field grid

- **Used for:** a form's short fields (numbers, short text) that belong together, such as the budget and slots of a machine.
- **Looks:** the fields sit in equal-width columns (auto-fill, at least 200 px), as many as fit the width, and fold to one column on a phone. Each name sits on one line above its box (an ellipsis and a title when it is too long, UX-20), every box has the same height and the boxes sit on one baseline. Fields never touch (UX-10). Settings, Retention uses it.
- **Source:** `packages/ui/src/components/layout.tsx` (`FieldGrid`), `packages/ui/src/components.css`
- **Rules:** UX-10, UX-15, UX-16, UX-20.
- **Guard:** `e2e/tests/design-layout.spec.ts` (layout at 360, 393 and 1300 px).

A field's width caps its box, never its name and help: a lone field's name and help use the width of the section, one line each on a desktop, and the box keeps its own width below (component 14, LOOK10). Side by side in a row, a field is as wide as its box.

## 44. GitHub grant

- **Used for:** every place that needs an App permission or repository access it lacks (Turn on the pool, Repositories, the pool per organization).
- **Looks:** a needs-you message with one step list: each step has its label on the left and, next to it, its state word (done, missing) and its text (UX-15). One primary external button opens the page of the next missing step in a new tab; a later step is plain text. When everything is granted it is a done message that says Ready.
- **Behaviour:** it checks again when the tab regains focus and every 15 seconds while it waits, and calls the page once when everything is granted. Only addresses on `https://github.com/` are opened.
- **Source:** `packages/ui/src/components/Grant.tsx` (`GithubGrant`).
- **Rules:** UX-15, UX-26, UX-38, UX-58.
- **Guard:** `packages/ui/src/components/Grant.test.tsx`, `e2e/tests/web-console/a11y.spec.ts`.

## 45. Ordered list

- **Used for:** choosing the order of a fixed set of items, where each item is used once (the queue order in Budgets).
- **Looks:** one list of numbered rows, `1  Repository priority  [↑] [↓]`. The two icon buttons sit at the right of the row and stay there at phone width; each is 44 px (UX-16). Move up is disabled on the first row, Move down on the last. An item cannot be chosen twice, so a duplicate is impossible.
- **Behaviour:** Move up and Move down swap the row with its neighbour. With a row focused, Alt+ArrowUp and Alt+ArrowDown do the same and focus follows the row. A live line says the new place. A stored value with a repeated or missing item is normalised on load: the first of each is kept and the missing are appended in the default order.
- **Source:** `packages/ui/src/components/OrderList.tsx` (`OrderList`, `normaliseOrder`), `packages/ui/src/components.css`
- **Rules:** UX-16, UX-20.
- **Guard:** `packages/ui/src/components/OrderList.test.tsx`, `apps/controller-console/src/screens/settings/Budgets.test.tsx`.
- **Words:** see content.md, Ordered list words.

## 46. Open row

- **Used for:** a list where each row is one item that opens its own screen: a bold name, one status line (a Status or quiet text) and a quiet note at the end. The whole row is the button; Enter opens it. No table, no tool lists in the row.
- **Looks:** a plain row with a hairline below, the name above the status line, the note at the end followed by a chevron. On a phone the note drops under the line. The name and the line wrap at spaces only: a token with a hyphen (_self-hosted_, a host name) stays on one line, and one longer than 24 characters is cut in the middle (component 56) with the whole token as hover text and in the text a screen reader reads (CRSP738, UX-3, UX-72).
- **Source:** `packages/ui/src/components/Rows.tsx`
- **Rules:** UX-16, UX-25, UX-57, UX-58.
- **Guard:** `e2e/tests/web-console/ux-routes.spec.ts` (touch, layout).

## 47. Folded section

- **Used for:** detail a person rarely needs: one line that opens it in place.
- **Looks:** a triangle and one line; the opened part sits under it with the same spacing as a pane body.
- **Source:** `packages/ui/src/components/Rows.tsx`
- **Rules:** UX-16, UX-10.
- **Guard:** none yet.

## 48. Action bar

- **Used for:** the main action of a screen, always in the same place and the same order (UX-71, UX-4). Selection screens, edit screens, list screens with one main action, and every wizard.
- **Looks:** one bar, sticky at the foot of the main content, above the key-hint bar (component 41), with a thin top border and the page fill. It never scrolls away: `Frame` draws it right after the main column, as a child of the frame and at the edges of the main column's content, whatever wrapper the page puts it in, so it sticks to the window (a sticky box never leaves its parent, so a header, menu or banner above the main column can never hold it over the key-hint bar at the top of the page), the last row of the page ends above it, and it sits above the key-hint bar at its real height (no bar: no gap). Left to right: the status line in muted text ("2 selected", "Unsaved changes (3)"; none when there is nothing to say), the secondary actions (Cancel, Back, Stop), the one primary action. A disabled primary says why next to it (UX-38). From 600 px down the bar is full width and the buttons stack at equal width, the primary on top, the secondary actions under it. A wizard draws its Back, Stop and primary through this part; a wizard inside a screen that has its own bar sits in the flow (not sticky) and draws default buttons. An edit screen draws its bar through `EditBar`: the status "Unsaved changes (n)" from the number of changes, Cancel (puts every field back to what is saved) and Save, both disabled until something changed, and the leave guard: leaving by a link, a tab, browser Back or by closing the browser tab asks "Discard changes?" with Keep editing and Discard (the tab close shows the browser's own question). The page passes the number and what Save and Cancel do. When Save needs a tick first (lowering the pool size), the page passes it as `confirm`: the bar draws the tick beside the status and Save, never up the page, and the held Save says why (UX-38). The status slot is drawn in every state, so Cancel and Save never move when the words change; the bar keeps a safe-area gap under the buttons. `EditBar` says `Saved` (`role="status"`, about 4 s, then quiet) after a save that ran busy and left no changes, never after Cancel; the reason of the disabled Save while nothing changed (`Nothing has changed yet.`) is the button's `aria-describedby` text and is not drawn (`Button` `reasonQuiet`), while a reason that is a wait or a block stays drawn (UX-38). A tab of many sections (Settings) has one bar: each section registers what it changed with the tab, the status counts them all, and Save sends each changed section in turn.
- **Source:** `packages/ui/src/components/ActionBar.tsx` (`ActionBar`, `selectedStatus`, `unsavedStatus`), `packages/ui/src/components/EditBar.tsx` (`EditBar`, `LeaveGuard`), `packages/ui/src/components/Wizard.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-4, UX-13, UX-38, UX-71.
- **Guard:** `scripts/design/action-bar.test.ts` (a primary button outside the bar, or two in it, fails; `action-bar.known.json` only shrinks); `e2e/tests/web-console/ux-routes.spec.ts` (`stickyWalk`: the bar never scrolls away and never covers the last row or the key-hint bar).
- **Extended (CRSP473, LOOK84 B3):** `dock` is `page` (the default: the bar keeps the edges of the main column's content) or `foot` (the bar spans the whole window width, directly above the layout's status line; the layout sets `--ds-foot-height`, and with none the bar sits above the key-hint bar as before). The content, the order (status, secondary, the one primary) and the rules (UX-4, UX-71) are the same in both. `scripts/design/action-bar.test.ts` judges a primary in a `dock="foot"` bar like any other bar.

## 49. Native update window and installer art

- **Used for:** the update on Windows: one native window for the whole update (Review, Downloading, Waiting for jobs, Installing, Restarting, Done, Failed), and the banner and dialog bitmaps of the MSI. Outside the shared UI package because Windows draws it; it still wears the same tokens.
- **Looks:** the Phosphor dark theme: page fill, text and muted text, a progress bar with a border and a filled part, a divider line above one row of buttons on the right. At the top a band: the crsp icon and the product name in the primary colour on the page colour with faint scanlines. The heading is bold in the primary colour (done colour on Done, problem colour on a failure). The primary button is filled, the others outlined, with a focus ring just inside the button; a busy button is dim and says so. The window has a title, the crsp icon and a close button only, no minimise or maximise, is centred on the screen of the tray icon, comes to the front once and is never always on top. It is laid out in units of the font height, so no text is cut off at 100, 125, 150 or 200 %. The installer bitmaps keep their light side where the stock dialogs write text, and carry the same band art (icon, name, scanlines) on the other side.
- **Source:** `apps/controller/internal/updatewindow/` (`model.go` the states, `layout.go` the units, `art.go` the band and the installer bitmaps, `window_windows.go` the window), `apps/controller/internal/updatewindow/tokens_gen.go` (generated from `packages/ui/src/tokens.css` by `apps/controller/internal/updatewindow/genart`), `installer/build.ps1` and `installer/crsp.wxs` (`WixUIBannerBmp`, `WixUIDialogBmp`)
- **Rules:** CORE-1 to CORE-7, UX-30 (steps in order, later steps cannot be pressed), UX-71 (the buttons on one bar at the foot), UX-4.
- **Guard:** `apps/controller/internal/updatewindow/layout_test.go` and `art_test.go` (nothing clipped at every DPI, the palette equals the tokens), and `crsp update-window --layout-check` on the Windows runner (`.github/workflows/tray-smoke.yml`).
- **Web form (macOS and Linux, TRAY7):** the same window as a page that the `crsp update-window` process serves on `127.0.0.1` and opens as an app window of Edge, Chrome or Chromium in an own browser profile at 520 by 440. It paints the same model (`model.go`) with the same words and the same tokens (written into the page from `tokens_gen.go`) and the same band art; the first-start window (Welcome, Your choices, All set; 560 by 520) uses the same page. Source: `apps/controller/internal/updatewindow/web.go`, `webpage.go`, `webupdate.go`, `firststart.go`. Guard: `apps/controller/internal/updatewindow/web_test.go`, `firststart_test.go`.

## 50. Waterfall

- **Used for:** the steps of a job or the jobs of a run on one time axis: where each started, how long it ran, how long it waited, the forecast for its end and "now" on a live run.
- **Looks:** one row per step: a glyph, the name, a muted second line and the detail in words, and a bar on a shared axis. A wait is a lighter hatched segment before the bar. The forecast is a bracket with end caps after the bar. The critical path has a thicker outline and the words "critical path". "now" is a dashed line. A row that opens is a button. At phone width the label stacks above the bar. A table under "Show as table" says every row in words; a page that already has a table of the same jobs passes its id (`altTable`), and the waterfall then folds no table of its own and points to that one (aria-describedby).
- **Source:** `packages/ui/src/components/Waterfall.tsx` (`Waterfall`), `packages/ui/src/components/VizAlt.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-18, UX-11, UX-49, UX-57, UX-58.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 51. Job graph

- **Used for:** the jobs of a run and what each needs.
- **Looks:** the stages as columns, a job one stage after the last job it needs, with connectors between them; the critical path has thicker outlines. A loop in the needs never breaks it: the edge that closes it is dropped. At phone width the stages are a vertical list and each job says "after: a, b". A job that opens is a button. A table under "Show as table" lists stage and needs; a page that already has a table of the same jobs passes its id (`altTable`), and the graph then folds no table of its own and points to that one (aria-describedby).
- **Source:** `packages/ui/src/components/JobGraph.tsx` (`JobGraph`, `layoutGraph`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-18, UX-49, UX-57, UX-58.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 52. Trend chart

- **Used for:** one to four series over time or over categories, as lines or columns, with an optional range band.
- **Looks:** inline SVG to scale with the top and bottom value and the first and last time named; lines differ by dash as well as colour, and a legend names them. A table under "Show as table" lists every point. A `stacked` mode stacks the parts of one total (component 63).
- **Dotted form:** in every theme with Graphs set to Dots (each theme's own chart colours), a line is a line of solid round filled dots, evenly spaced (each series has its own colour; the legend swatch is a short line of dots), a band or an area is a grid of filled dots, a column covers the same box as the filled bar (same x, width and top) with a grid of filled dots of fixed size and gap (`--ds-dot-r`, `--ds-dot-gap`; a wide bar has several dots across, a narrow one at least one) whose top row is partly lit by the remainder, with no track and no empty dots. A line follows the path of the standard line and an area fills the standard area. The part draws the dots itself (`dots.tsx`; circles in a layer over the plot, so a stretched chart never squashes one), never an outline over a wash and never a page. The grid follows. The words, the legend and the table do not change.
- **Source:** `packages/ui/src/components/Charts.tsx` (`TrendChart`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-18, UX-11, UX-58.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 53. Sparkline

- **Used for:** a small trend in a table cell or a facts row.
- **Looks:** one line with no axes; the last value can be marked with a dot. It always has its label and the last, lowest and highest value as text. No values say "no data yet".
- **Dotted form:** in every theme with Graphs set to Dots (each theme's own chart colours), the line is a line of solid round filled dots; the last-value dot stays. The text alternative does not change.
- **Source:** `packages/ui/src/components/Charts.tsx` (`Sparkline`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-11.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 54. Heatmap

- **Used for:** a weekday by hour grid of counts or seconds ("busiest hours").
- **Looks:** seven rows of 24 cells in five steps of one colour; the highest step has an outline. It fits 360 px without scrolling. A table under "Show as table" gives each day's total and busiest hour.
- **Dotted form:** in every theme with Graphs set to Dots (each theme's own chart colours), each cell keeps its footprint and is filled with a grid of round dots (`--ds-dot-r`, `--ds-dot-gap`) tinted by the level, like the filled square it replaces. The table and the cell hover text do not change.
- **Source:** `packages/ui/src/components/Charts.tsx` (`Heatmap`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-18, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 55. Forecast chart

- **Used for:** how good a forecast was: one dot per finished job, forecast across and actual up.
- **Looks:** a dashed diagonal for "forecast = actual"; a bracket with end caps at the height of each dot for its range. A dot inside its range is round, one outside is a diamond. A table under "Show as table" says each job in words.
- **Dotted form:** in every theme with Graphs set to Dots (each theme's own chart colours), the diagonal is a line of solid round filled dots. The dots, brackets and diamonds keep their shapes, so inside and outside stay readable without colour.
- **Source:** `packages/ui/src/components/Charts.tsx` (`ForecastChart`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-18, UX-58.
- **Guard:** `packages/ui/src/components/Viz.test.tsx`.

## 56. Short text

- **Used for:** a long name in a table cell, such as a branch (`dependabot/npm_and_yarn/vite-8.3.8`), that would otherwise wrap over many lines.
- **Looks:** the name cut in the middle with an ellipsis, so its start and its end both stay readable (`RES15-jobs…ection`), with a dotted underline when it is cut. The full name is the hover text and the text a screen reader reads; the detail of the item always shows it whole. A cut name carries its full text the three ways of component 62 (tooltip on hover and focus, tap on touch, screen-reader text). A name that fits is shown as it is. **A name that may be long and has no middle to cut (LOOK38, `ClampText`):** a machine or runner name in a table cell or a card title breaks anywhere to fit its box (`overflow-wrap: anywhere`) and stops at two lines; the whole name is the hover text. A card title is clamped the same way, and the grid keeps a two-line title off the card above it.
- **Source:** `packages/ui/src/components/ShortText.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-49, UX-17, UX-72.
- **Guard:** `packages/ui/src/components/parts.test.tsx`.

## 57. Row action

- **Used for:** the one button at the end of a table row that opens the thing the row is: a run, a group (repository, machine, runner, runner type, job type) or a job.
- **Looks:** a normal button on one line, in a last column of fixed width (`--ds-row-action-width`), the same size in every row and every list. Its words come from the Row action words of content.md: _Open run_, _Open_, _Open job_; an action that acts on the row and opens no page (_Remove_, _Pause_, _Resume_, _Edit_, _Replace_, _Start_, _Register again_, _Clean up now_, _Delete registration_, _Revoke_) is a press in the same column, with the same one-line word. A table whose rows have different words, some long, asks for the wide column (`--ds-row-action-width-wide`, `action.wide`). A press may carry its own word per row, and a busy word (`Registering`), so a column such as Managed keeps a value and never a button (UX-72). A group's name is already in the row, so the button says only _Open_; a screen reader hears the word and the name (`Open: runner-1`). At phone width it fills the last line of the card.
- **Source:** `packages/ui/src/components/RowAction.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-72, UX-16, UX-8.
- **Guard:** `packages/ui/src/components/parts.test.tsx`.

## 58. Stat tile

- **Used for:** one key number of a page with its change and its trend: the four tiles of the Jobs Overview (UX-75). Owner decisions D9, D10 of feature ci-run-insights.
- **Anatomy:** a card (the shared card, CORE-7) with, top to bottom: the label (_Waiting now_), the value in the large type role with its unit, the change line (an arrow glyph, the amount and _vs the previous 7 days_), a sparkline (component 53) and, when the tile leads somewhere, the whole tile is one link whose name says the target (_Open the jobs that wait now_). Tiles of one row share one width and one height.
- **States:** _normal_; _better_ (`✓`, Done tone), _worse_ (`◷`, Needs you tone; never the Problem tone for a number that is only slower) and _same_ (no glyph tone), each a word, a glyph and a colour (UX-58); _no data yet_ (the value is a dash, the change and the sparkline say _no data yet_); _loading_ (the label stays, the value area says _Loading_); _failed_ (a quiet line with the reason and a retry link, UX-4).
- **Tokens:** `--ds-color-surface`, `--ds-color-divider`, `--ds-color-text`, `--ds-color-text-muted`, the tone tokens `--ds-color-done`, `--ds-color-needs-you` with their tints, `--ds-color-note` for the sparkline line, `--ds-space-3`, `--ds-space-4`, `--ds-space-5`, `--ds-radius-2`, the type roles for a large value and a quiet label. No new token.
- **Tone (CRSP397, UX-96):** the optional `tone` prop (`ok`, `info`, `warn`, `problem`, `money`, `time`) says what the number means; a screen sets it from what the tile says, never from its place in the row. The Terminal btop, Dracula and Mocha themes colour the value by it (ok Done, info Note, warn and time Needs you, problem Problem, money the money colour); every other theme ignores it, so the value stays plain text colour. A tile whose value is a bare zero carries `data-zero` and the three themes lowlit it. The tile never colours a number by its position.
- **Keyboard and screen reader:** the tile is one tab stop; Enter opens its link. The sparkline is hidden from assistive technology; the tile says the same in words: _Waiting now: 3 jobs, up 2 against the previous 7 days, worse. Oldest 4 min._ (UX-17). The focus ring is the shared one (UX-17).
- **Phone (360, 393 px):** two tiles per row, equal width, row gap `--ds-space-3`; the label and the change line wrap (UX-72), the value never wraps and the unit goes under it only when it does not fit; a tile never gets narrower than 160 px. Four tiles make two rows, never one long column.
- **Looks:** the tiles sit in the card grid (component 8) above every other card.
- **Source:** `packages/ui/src/components/StatTile.tsx` (`StatTile`, `StatGrid`), `packages/ui/src/components.css` (built in LOOK41; the Jobs Overview uses it).
- **Rules:** UX-75, UX-52, UX-58, UX-17, UX-41, UX-16, CORE-2, CORE-7.
- **Guard:** `packages/ui/src/components/overview-parts.test.tsx`.
- **Extended (CRSP473, LOOK84 B3):** `note` is one muted line in words under the value; `glyph` draws the shape of the tone before the label (`✓` ok, `▶` info, `◷` warn, `✕` problem, `◔` time, `$` money), hidden from assistive technology and drawn only with a `tone`; `big` sets the number at 1.5 times the value size (`--ds-size-6`, it follows the text-size setting). A tile without them draws as before. The numerals' face (7-segment, bitmap) is the layout's. Rules: UX-75, UX-96, UX-17, CORE-5. Guard: `packages/ui/src/components/extend473.test.tsx`.
- **Layout look (CRSP508 wave 4):** a layout may set `statTile` on its registry entry: `glyph` draws the tone glyph on every tile that has a tone, and `linkLine` shows the tile's link name as a visible line under the value, followed by `›` (hidden from assistive technology), instead of the visually hidden copy. The tile stays one link with the same name; the words do not change. A layout without `statTile` draws as before. Radar sets both, as the approved prototype draws its tiles. Rules: UX-17, UX-52, UX-58, CORE-5. Guard: `packages/ui/src/layouts/radar/RadarOverview.test.tsx`.

## 59. Ranked findings list

- **Used for:** the things crsp found that cost the pool time, best first: the _Needs you_ strip of the Overview (top 3) and the to-do list of Run insights (D8, D16 of feature ci-run-insights).
- **Anatomy:** an ordered list (component 45). Each item: the rank number; the title in plain words (_Add one runner of type docker on pc-1_); the minutes saved a week (_about 40 min a week_, a number with its unit); the confidence word _sure_, _likely_ or _a guess_ as a badge (component 17) with a glyph; one line of the fix; a fold _How we know_ (component 47) with the data behind it; the link _Show the jobs behind it_. In the full variant (Run insights only) the item also has the secondary button _Dismiss_ (UX-52 keeps every command off the Overview; in the strip variant a finding has the link only and its own page holds Dismiss and Mark done).
- **States:** _to do_ (default), _done_, _dismissed_ (the three lists of Run insights are a segmented choice, component 12; a dismissed item is grey and says why, UX-70, and _Restore_ brings it back); _empty_ (_Nothing needs you now._ in the strip, content.md); _loading_; _failed_.
- **Confidence words:** _sure_ (the data proves it: every case, no exception), _likely_ (the data points to it), _a guess_ (an estimate; it is said in the words and never drawn like a fact). Text first, colour second (UX-58, UX-76).
- **Tokens:** `--ds-color-divider`, `--ds-color-text`, `--ds-color-text-muted`, `--ds-color-note-tint` (likely), `--ds-color-needs-you-tint` (a guess), `--ds-color-done-tint` (sure), the matching `on-*-tint` tokens, `--ds-space-3`, `--ds-space-4`, `--ds-radius-1`. No new token.
- **Keyboard and screen reader:** Down and Up move through the items (UX-57); Tab reaches the fold, the link and _Dismiss_ of the item in that order. A screen reader reads the rank, the title, the minutes, the confidence word and the fix as the item's name, in that order (_1 of 3: …, about 40 minutes a week, likely_). _Dismiss_ names its finding (`Dismiss: Add one runner…`) and moves focus to the next item; the change is announced (_Dismissed. Restore_) in the polite live region.
- **Phone (360, 393 px):** each item is a card with the same lines in the same place (UX-72): rank and title, then minutes and confidence word on one line, then the fix, then the fold and the link, each a full-width 44 px target. The title wraps; it is never cut.
- **Looks:** no table: the item is a row of words, not columns (UX-25).
- **Source:** `packages/ui/src/components/FindingList.tsx` (`FindingList`, the `strip` variant, built in LOOK41; the `full` variant with Dismiss stays as the Run insights table), `packages/ui/src/components.css`.
- **Rules:** UX-76, UX-52, UX-58, UX-57, UX-70, UX-17, UX-72, CORE-3, CORE-4, CORE-5.
- **Guard:** `packages/ui/src/components/overview-parts.test.tsx`.

## 60. Bar list

- **Used for:** a ranking of named things by one or two values: the _Busiest repositories_ card (wait and run minutes, runs), where the time goes by part.
- **Anatomy:** one row per item: the label (a name, with the long-name rule of component 62), a horizontal bar on a shared scale, the value as text (_212 min_). **Every row links** to the filtered list behind it (UX-52); the row is one link and its name says the target (_Open the 124 jobs of repo-a_). A row of two values (wait and run) draws two segments in one bar, as in the stacked mode (component 63), with the values said in words. The scale starts at zero. A _Show as table_ fold (component 47) lists every row (UX-17).
- **States:** _normal_; _hover and focus_ (the shared hover and focus ring on the whole row); _empty_ (_Nothing to rank in this range._); _loading_; _no data yet_. The bar of a row never replaces its number.
- **Tokens:** `--ds-color-note` and `--ds-color-needs-you` for the two segments with a hatch on the second (a pattern as well as colour, UX-58), `--ds-color-divider` for the track, `--ds-color-text`, `--ds-color-text-muted`, `--ds-space-2`, `--ds-space-3`, `--ds-control-height` as the row's smallest height. No new token.
- **Keyboard and screen reader:** each row is one tab stop; Down and Up move through the rows (UX-57); Enter opens the list. A row reads _repo-a: 212 minutes, 124 jobs. Open the 124 jobs._ The bars are hidden from assistive technology; the table under _Show as table_ is the text equivalent.
- **Phone (360, 393 px):** the label sits above its bar (the bar fills the row width), the value to the right of the label; the label wraps and never cuts (UX-72); rows are at least `--ds-target-min` high.
- **Looks:** a card body, never a bordered box inside a box.
- **Terminal form (CRSP369, owner 27 Nov):** a bar list is a bar, not a chart: in the Terminal themes it is a row of 10 shared segments (`Segments`, steps of 5 %) in the note colour, in Blocks and in Dots alike. Graphs set to Dots never draws a dot here. The value as text does not change.
- **Source:** `packages/ui/src/components/BarList.tsx` (`BarList`), `packages/ui/src/components.css` (built in LOOK41; one value a row, the two-segment bar and _Show as table_ come with the stacked mode).
- **Rules:** UX-41, UX-17, UX-52, UX-57, UX-58, UX-72, UX-16, CORE-2, CORE-4.
- **Guard:** `packages/ui/src/components/overview-parts.test.tsx`.

## 61. Runner timeline

- **Used for:** what each runner did over time, so a wait can be seen next to a runner that stood idle. On Jobs it shows all machines; on each machine page it shows that machine only (D20 of feature ci-run-insights, UX-77).
- **Anatomy:** one lane per runner, a time axis shared by all lanes (the range is 24 hours or 7 days; the first and last time are named, UX-18). In a lane: a bar per job (a run is a solid bar; the wait before it is a lighter hatched segment, as in the Waterfall, component 50); a stretch where the runner was **idle while a job queued** is a dashed outline with the words _idle while queued_ in its legend and its text; "now" is the dashed line of the Waterfall. The lane label is the runner name (component 62 for a long name) with its machine as a muted second line (hidden on a machine page). A bar that opens a job is a button. The heat of a busy hour is read from the Heatmap (component 54): the part reuses its colour steps for a busy-percent strip under the lanes, not a new scale.
- **States:** _live_ (the right edge is now and moves); _a past range_; _a runner with no job in the range_ (the lane says _no jobs_); _empty_ (_No runner has worked in this range._); _loading_; _failed_; _filtered to one machine_.
- **Tokens:** `--ds-color-note` (run), `--ds-color-needs-you` (wait, hatched), `--ds-color-problem` is not used; `--ds-color-border` for the dashed idle box, `--ds-color-divider` for the axis and lane lines, `--ds-color-text`, `--ds-color-text-muted`, `--ds-space-1`, `--ds-space-2`, `--ds-space-3`, `--ds-control-height` as a lane's height. No new token.
- **Keyboard and screen reader:** the lanes are one list; Down and Up move between runners, Left and Right between the bars of a lane in time order, Enter opens the job (UX-57). Each bar names itself (_build, repo-a, waited 2 min, ran 5 min, on runner-1_). _Show as table_ lists every bar and every idle stretch in words (UX-17); _idle while queued_ is said in the table, not by the pattern alone.
- **Phone (360, 393 px):** the lane names do not fit beside the bars, so each lane is two rows: the name above, the bars below at the full width (never hidden: the study's lane names hidden at 393 px are not allowed, CORE-3). The range is 24 hours; a long range is reached by _Show as table_. A bar is at least `--ds-target-min` high.
- **Looks:** the card has the legend (run, wait, idle while queued, now) above the lanes.
- **Source:** `packages/ui/src/components/RunnerTimeline.tsx` (`RunnerTimeline`), `packages/ui/src/components.css` (to be built; the apps do not follow this yet; data from the slot log).
- **Rules:** UX-77, UX-41, UX-17, UX-18, UX-57, UX-58, UX-49, UX-72, CORE-1, CORE-2.
- **Guard:** `packages/ui/src/components/Viz.test.tsx` (to be written with the part).

## 62. Cell full-text

- **Used for:** a table cell, card title or list line whose text may be longer than its box. It is the way UX-72 (D14, D15) makes the full text reachable.
- **Anatomy:** by default the text is whole: it wraps and a long path, id or word with no space breaks anywhere to fit. Only where the box has a line limit (a name at two lines, `ClampText`, component 56) or a very narrow column does the text end in an ellipsis. A cell that ends in an ellipsis is a _cut cell_, and a cut cell always carries the full text three ways: **a tooltip** with the whole text on mouse hover and on keyboard focus (the cell is focusable with `tabindex="0"` only when it is cut); **a tap** on touch expands the row to show the cell whole, and a second tap folds it; and **the text itself** for a screen reader (the whole text is in the DOM, the cut is drawn by the style). A cell that is not cut has none of these. Rows may differ in height.
- **States:** _whole_ (not cut); _cut_ (ellipsis, a dotted underline, focusable); _tooltip shown_ (hover or focus; Escape closes it, UX-57); _expanded_ (touch; the row grows, the cell shows whole text, `aria-expanded` is true); _folded_. The middle cut of a branch (`ShortText`, component 56) is a cut cell too and follows the same three ways.
- **Tokens:** `--ds-color-surface` and `--ds-color-border` for the tooltip, `--ds-color-text`, `--ds-space-2`, `--ds-radius-2`, `--ds-z-menu` for the tooltip layer, `--ds-color-focus`. No new token.
- **Keyboard and screen reader:** Tab reaches only cut cells; the tooltip opens on focus and on hover and stays while the pointer is over it (it is readable and can be dismissed with Escape, WCAG 1.4.13); Enter or Space on a cut cell expands the row as a tap does. The full text is the cell's accessible text, so a screen reader reads it whole, never the ellipsis. A tooltip is not the only way: on touch the tap is, and the row's detail page always shows the text whole.
- **Phone (360, 393 px):** no hover exists, so the tap is the way; the expanded row pushes the rows below it down, never over them; the tap target is the whole cell, at least `--ds-target-min` high. A long path or id breaks anywhere and needs no tap while it fits in two lines.
- **Looks:** a cut cell is told from a whole one by the dotted underline and the ellipsis only; nothing else changes.
- **Source:** `packages/ui/src/components/CellText.tsx` (`CellText`), `packages/ui/src/components/ShortText.tsx`, `packages/ui/src/components.css` (to be built; the apps do not follow this yet).
- **Rules:** UX-72, UX-17, UX-49, UX-57, UX-16, CORE-3, CORE-4.
- **Guard:** `packages/ui/src/components/parts.test.tsx` and the `cutText` guard of `e2e/tests/web-console/ux-routes.spec.ts`, which asks that every cut cell has a tooltip and a tap (to be written with the part).

## 63. Stacked mode of the trend chart

- **Used for:** two or more parts of one total over time, such as wait and run time per day (_Where the time goes_) or the wait parts (GitHub, queue, slot hold and start, cleanup). It extends the Trend chart (component 52); it is not a new chart.
- **Anatomy:** the Trend chart with the mode `stacked`: columns, one per day or hour, stacked from zero in a fixed part order, the same on every column; a legend names the parts and the total. A column opens the filtered list of its day (_Open the 124 jobs of that day_, UX-52). The top and bottom values and the first and last time are named as in component 52. _Show as table_ lists every part of every column (UX-17).
- **States:** as component 52 (_no data yet_, _loading_, _failed_) plus _a column picked_ (the selected day and its list under the chart, as in the Charts tab).
- **Tokens:** the same as component 52: `--ds-color-needs-you` (wait, with a hatch) and `--ds-color-note` (run) for two parts; a third and fourth part use `--ds-color-done` and `--ds-color-text-muted`. Parts differ by pattern and by the stacking order as well as by colour (UX-58). The chart colours must pass the contrast check of the gallery in light and dark (see the open points of the LOOK40 report). No new token.
- **Keyboard and screen reader:** each column is a tab stop in time order; Left and Right move between columns; Enter opens the list. A column reads _Tue 18 Nov: waiting 46 min, running 62 min, 124 jobs_. The table is the text equivalent.
- **Phone (360, 393 px):** it fits 360 px without scrolling: at most 14 columns, labels on every other column; a column is at least 20 px wide and `--ds-target-min` high to press.
- **Source:** `packages/ui/src/components/Charts.tsx` (`TrendChart`, `mode="stacked"`), `packages/ui/src/components.css` (to be built; the apps do not follow this yet).
- **Rules:** UX-41, UX-17, UX-18, UX-52, UX-58, UX-16.
- **Guard:** `packages/ui/src/components/Viz.test.tsx` (to be written with the mode).

## 64. Job path

- **Used for:** the picture of how a job gets run, on the Help page and on the first-run Overview (LOOK44, owner pick I, D57). It shows the parts a job passes through, in order: Repository, Run, Job (_On GitHub_) and Queue, Slot, Runner, Machine (_In your pool_).
- **Anatomy:** a list of two framed groups with a label each (_On GitHub_, _In your pool_), each holding numbered boxes in order: the number, the part's name in bold and one short muted line: a live example from real data when the page has one (_octo/app_, _2 waiting_), otherwise the meaning (_one start of a workflow_). An example is a name that may be long: it breaks anywhere to fit its box, is never cut and never widens the frame, so the page does not scroll sideways at 1278 px; its full text is the hover text (LOOK48, LOOK63). An arrow sits between two boxes. The boxes are HTML, not a drawing, so the words wrap and a screen reader reads them (UX-17).
- **States:** _read only_ (the first-run Overview: the boxes are plain boxes); _with a choice_ (on Help each box is a button that scrolls to the question card of its part; nothing is locked); _lit_ (a part the page lights has the selection fill and the primary border; the rest stay plain), told by the fill and by `aria-pressed`, never by colour alone (UX-58).
- **Tokens:** `--ds-color-surface`, `--ds-color-border`, `--ds-color-divider`, `--ds-color-primary`, `--ds-color-selection`, `--ds-color-on-primary`, `--ds-color-text`, `--ds-color-text-muted`, `--ds-space-1` to `--ds-space-5`, `--ds-radius-2`, `--ds-radius-3`, `--ds-target-min`. No new token.
- **Keyboard and screen reader:** each box is one tab stop; Down, Up, `j` and `k` move through them in page order (UX-57); Enter or Space presses. A box is named by its visible words (_Slot room for one job_), so its name holds its visible text. The list is named _How a job gets run_.
- **Phone (360, 393 px):** the groups stack and the boxes run top to bottom with a down arrow between them; a box is at least `--ds-target-min` high and its words wrap, never cut (UX-72).
- **Source:** `packages/ui/src/components/Help.tsx` (`JobPath`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-17, UX-57, UX-58, UX-72, UX-16, CORE-2, CORE-5.
- **Guard:** `packages/ui/src/components/Help.test.tsx`, `e2e/tests/web-console/help.spec.ts` and the DOM layout checks of `ux-routes.spec.ts` at 360, 393 and 1300 px.

## 65. Stepper (removed)

Removed in LOOK47 (owner decision 21 Nov 2026, D58): Help is no wizard, so nothing uses a read-only step bar any more. The number stays free; the wizard's own step bar (component 4) is unchanged.

## 66. Term help

- **Used for:** a word the user may not know (_Slots_, _Load budget_, _Queue_, _Runner type_, _Run elsewhere_): a short answer where the word is, and a link to the same card on the Help page (LOOK44, D57). The term itself is the trigger; there is no separate ? box (UX-93, CRSP406, owner decision 28 Nov 2026).
- **Anatomy:** the word, drawn as running text with a dotted underline (`TermHelp`, a button with no box, no border and no icon). The page may say the term in its own words (_Slots in use_); the answer is still titled with the term. In a meter list (component 92) or a facts list (component 8) the term takes the place of the plain label, so the row keeps the one row height and its columns. It opens a popover (component 31) with the term in bold, one or two short sentences and the link _More about this in Help_. Hover shows the tip _What does {term} mean?_. It is not a command: the screen's primary-button check and the rule of no command buttons on the Overview (UX-52) leave it out (`data-term-help`).
- **States:** _closed_ (`aria-expanded="false"`), _open_ (`aria-expanded="true"`, solid underline, primary colour). Escape and a press outside close it; Escape puts focus back on the word (LOOK30).
- **Tokens:** `--ds-color-primary`, `--ds-color-surface`, `--ds-color-border`, `--ds-space-2`, `--ds-space-3`, `--ds-space-4`, `--ds-radius-3`, `--ds-target-min`, `--ds-z-menu`. No new token.
- **Keyboard and screen reader:** one tab stop; Enter or Space opens; the button is named by its visible words; the open answer is a group named by the term (UX-43, UX-44).
- **Phone (360, 393 px):** the answer is a sheet at the bottom of the screen, full width (UX-43); the touch target reaches `--ds-target-min` high around the word without making the row taller (UX-16).
- **Source:** `packages/ui/src/components/Help.tsx` (`TermHelp`), `packages/ui/src/components/Popover.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-93, UX-92, UX-43, UX-44, UX-46, UX-47, UX-16, UX-17, UX-57, CORE-3.
- **Guard:** `packages/ui/src/components/Help.test.tsx`, `apps/controller-console/src/screens/help/Help.test.tsx`, `e2e/tests/web-console/help.spec.ts`, `e2e/tests/web-console/ux-term-help.spec.ts`, and the `primary` guard of `e2e/tests/web-console/ux-guards.ts`.

## 67. Search table

- **Used for:** the one list of the Jobs section (Live, Done, Run elsewhere) and any later list that has a search, a state filter and a panel of details (owner decision of 20 Nov 2026, option 11 of CRSP211; feature ci-run-insights).
- **Anatomy:** one list toolbar (component 11) above one table (component 15). In the toolbar, in this order: the search box (component 21), the state filter as a segmented choice (component 12: _All_, _Queue_, _Running_, _Done_), the page's other choices, a short count, and at the end the **details button**: an icon button with the panel-right icon (a box with a bar at its right) named _Show details_ (_Hide details_ while the panel is open) by its `aria-label` and its tooltip. The button opens a **details panel** at the right of the table with the full information of the chosen row: a title, _Close details_, and the facts (component 8) the page passes. The chosen row is marked (`aria-current`); the first row is chosen until another is pressed or reached with the keyboard. The page gives the rows, the columns (component 15), what a row says in words for the search, and what its details show; it draws nothing itself. **The search** is the one of option 9: free words match any text of a row; `repo:`, `state:`, `runner:`, `branch:` and `job:` narrow one field; every word must match. One list shows waiting rows first, then running rows, then the latest finished rows.
- **Filter pane and inspector (LOOK62, owner decision 23 Nov 2026):** a list may pass `filterPane` (`summary` tags and the fields as children, drawn as drop-downs by `SelectField`, component 14): the search box, the state filter and the fields then sit in a pane titled _Filters_ beside the table, open at first, and the toolbar above the table is not drawn. From 1400 px (UX-84) the pane is the first column and always open; the panes are one section gap apart (UX-10); from 900 px it takes the top row; below it a closed pane shows the summary tags and _Open the filters_, and an open one _Close the filters_. A list may pass `inspect` (the word _Why_): every row and its _Why_ button (a press, row action words) open the details panel beside the table, with no details toggle; the panel is the second column (the third beside the filters) and a bottom sheet on a phone (UX-43).
- **States:** _panel closed_ (default); _panel open_; _no match_ (_Nothing matches. Clear the search or choose All._, or the page's own words when the filter holds nothing); _loading_; _failed_ (component 19).
- **Keyboard and screen reader:** focus starts in the search box when the page opens (the first act on a list is to search). Down, Up, `j` and `k` move through every control and every row in page order (UX-57; `j` and `k` type in the box), except that Down in the search box goes straight to the first row (D370); the target may be an SVG icon, so the movement reads the focus from the nearest control. Enter opens the row; Escape in the panel closes it and returns focus to the details button. The panel is a landmark named _Details: {row}_; the button is a toggle (`aria-pressed`).
- **Phone (360, 393 px):** the panel is a sheet fixed to the bottom of the screen, at most 72 per cent of its height, scrollable, with _Close details_ in its first line (UX-43); the table keeps its cards (UX-49).
- **Looks:** the toolbar is one row at 1300 px; the panel is one bordered box of the width of a form field and a half; the chosen row has a primary outline.
- **Source:** `packages/ui/src/components/SearchTable.tsx` (`SearchTable`, `parseSearch`, `matchesSearch`), `packages/ui/src/components/Table.tsx` (`current`, `onSelect`), `packages/ui/src/components.css`.
- **Rules:** UX-31, UX-57, UX-43, UX-72, UX-74, UX-49, CORE-1, CORE-2, CORE-4.
- **Guard:** `packages/ui/src/components/SearchTable.test.tsx`, `apps/controller-console/src/screens/jobs/inspector.test.tsx`, `e2e/tests/web-console/pool-jobs.spec.ts`, `e2e/tests/web-console/jobs-doctor.spec.ts`, `e2e/tests/web-console/ux-keyboard.spec.ts`.

## 68. Date and time

- **Used for:** one moment shown as text: the date, a space, the time (content.md, Dates, times and numbers), in a `time` element that carries the instant. It says Today 14:05 or Yesterday 09:10 for those two days (D202). It never breaks across lines, at any width, in a table, a card or a sentence. Shared part: `DateTime` of `@crsp/ui`. A page never writes a bare formatted string where a moment is shown as a cell or a line of its own.
- **Rules:** UX-78, UX-72.

## 69. Help question card

- **Used for:** a question card of the Help page and any later card that explains one box of the job path (LOOK48, owner decision 21 Nov 2026, D58 proposal G).
- **Anatomy:** a card (component 8) whose first line is a **box badge**: the numbered circle and _Box N: Name_ (_Box 5: Slot_), a link to that box in the job path. Then the answer and, last, one **small picture** drawn in the theme's own colours with the shared pictures `PictureShared`, `PictureRun`, `PictureLabels`, `PictureElsewhere`, `PictureQueue`, `PictureSlots` (_N of M slots busy_), `PictureBudget` (memory and CPU bars against the budget line), `PictureRunnerType`, `PictureTray` and `PictureDoctor`. The page passes the numbers and names it has from real data; a picture with no data draws a short example with no invented number. The card grid takes `columns={4}`: 4 columns on a wide screen, 2 on a tablet, 1 on a phone.
- **States:** _badge pressed_ (the page lights the box, as in component 64's _lit_); a picture with data, or an example when there is none.
- **Tokens:** `--ds-color-surface`, `--ds-color-border`, `--ds-color-primary`, `--ds-color-text`, `--ds-color-text-muted`, `--ds-color-needs-you`, `--ds-color-needs-you-tint`, `--ds-color-on-primary`, `--ds-space-2`, `--ds-space-5`, `--ds-target-min`. No new token.
- **Keyboard and screen reader:** the badge is one tab stop; Enter presses it. Each picture is an image named by words that hold its numbers (_build-1: 2 of 4 slots busy._) (UX-17, UX-41).
- **Phone (360, 393 px):** one column; a picture is at most 20 rem wide and scales to the card; the badge is `--ds-target-min` high.
- **Source:** `packages/ui/src/components/Help.tsx` (`HelpQuestionCard`), `packages/ui/src/components/HelpPictures.tsx`, `packages/ui/src/components/Card.tsx` (`CardGrid columns`), `packages/ui/src/components.css`
- **Rules:** UX-41, UX-10, UX-51, UX-17, UX-16, UX-72, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/Help.test.tsx`, `apps/controller-console/src/screens/help/Help.test.tsx`, `e2e/tests/web-console/help.spec.ts` and the DOM layout checks of `ux-routes.spec.ts` at 360, 393 and 1300 px.

## 70. Update window

- **Used for:** the whole update of the desktop app, in one window (UX-79, UX-80). Steps: Review, Downloading, Waiting for work to finish, Installing, Testing, Done. It shows progress and Cancel where the updater supports it. The result is on Done ("Updated to version 1.2.3."). On Windows it is a native window; the web console shows the same steps in its own page (component 73). An update nobody asked for ends with one tray notice that opens Done (component 74).
- **Looks:** the product band at the top with the product icon, the step line, one detail line, a progress bar and a button row at the right. It grows with its content; it has no scrollbar.
- **Source:** `apps/controller/internal/updatewindow` (native), `parts/rust/question_window.rs` of the starter
- **Rules:** UX-79, UX-80, UX-16, UX-17, CORE-1, CORE-3, CORE-5, CORE-6.
- **Guard:** the layout check of the window at 100%, 150% and 200% text scale; `scripts/design/guards/lifecycle/states-render.mjs` (LC-24, LC-30).

## 71. Page sections

- **Used for:** the top level of every page. It stacks the page's sections with one gap, the section token `--ds-space-6`. A page never sets its own gap.
- **Looks:** a column of sections. Each section is marked `data-ds-section`.
- **Source:** `packages/ui/src/components` (`PageSections`, `Section`)
- **Rules:** UX-81, UX-10, UX-16, CORE-2, CORE-7.
- **Guard:** `scripts/design/guards/design-guards/layout-roles.mjs` and `scripts/design/guards/design-guards/rendered-layout.mjs`.

## 72. Card grid

- **Used for:** cards side by side. It wraps from one column on a phone to as many as fit. The form role of a layout is the field grid (component 43), not a new part.
- **Looks:** equal columns with the card gap `--ds-space-5`. `columns={1}` is one card per row at the full width of the page, for a card whose title is a long name that must stay on one line (the work of the Turn on, Turn off and Repair wizard, CRSP405); the grid's row gap and the wizard's section gap keep a card title clear of the bar above it.
- **Pane columns (LOOK127, component 116):** panes side by side in columns of at least 26 rem (two) or 17 rem (three), one on a phone.
- **Source:** `packages/ui/src/components` (`CardGrid`)
- **Panes with their own lists (LOOK126):** panes that hold lists of different length use component 116 Pane columns, which does not stretch a pane to the height of its neighbour.
- **Rules:** UX-81, UX-16, CORE-2, CORE-7.
- **Guard:** `scripts/design/guards/design-guards/layout-roles.mjs`.

## 73. Lifecycle parts

- **Used for:** install, update and remove in the web console and on a phone: `UpdateBanner` (ready, running, done, failed), `UpdatesCard` (policy, the time window of From and Until as two time pickers (component 36, units `hm`, UX-56), each one line (the name, the box with `HH:MM` and the - and + keys, or Any time, then the Choose or Clear button on the same line where it fits) with a Clear button back to Any time and read-only text when locked; one end set says which one is missing, never a text field, wait for running work, last check, admin lock), `UpdateHistory` (audit events with actor and result), `RemoteUpdate` (phone, 360 to 393 px), `RemoveDialog` (Remove disabled until Keep my data or Delete my data too is chosen) and `FleetRows` (Up to date, Waiting, Needs you) and `ReleaseNotes` (the note of a release under *What is new in version X*, inside `UpdatesCard` while a version is on offer and once after an update; nothing is drawn for a release without a note, CRSP354). While an update runs, `UpdatesCard` takes `progress` and draws its true stage (Waiting for jobs to end, Downloading n%, Installing, Restarting), *Updating {from} → {to}*, what it waits on (the jobs, nothing, or the machine that has not answered since a time), a progress bar (component 16) only for a download percent or the install, and *Cancel the update* while it can stop (CRSP409). Words come from the lifecycle words table.
- **Looks:** cards on the shared part class `ds-part`. Tokens only. Every state is a word, never colour alone.
- **Source:** `packages/ui/src/components/lifecycle` (LOOK53 builds it from `parts/react-typescript/` of the starter)
- **Rules:** UX-82, UX-4, UX-26, UX-16, CORE-1, CORE-2, CORE-4, CORE-5.
- **Guard:** `scripts/design/guards/lifecycle/parts-tokens.mjs` (LC-23) and `scripts/design/guards/lifecycle/states-render.mjs` (LC-24).

## 74. Question window and tray menu

- **Used for:** the native side of the lifecycle. One question window shows update progress and the remove question. The tray menu only notifies.
- **Looks:** the window is sized from its content and the text scale, never a fixed size. The tray shows one notice per event per 24 hours.
- **Source:** `apps/controller/internal/updatewindow`, `apps/controller/internal/tray`, `apps/controller/internal/trayserver`
- **Rules:** UX-83, UX-79, UX-80, CORE-3, CORE-4.
- **Guard:** `scripts/design/guards/lifecycle/tray-modal.mjs` (LC-22, LC-30) and `scripts/design/guards/lifecycle/states-render.mjs` (LC-30).

## 75. Numbered steps

- **Used for:** the path forward of a suggestion: the steps the user takes, in order (LOOK56, owner change 2).
- **Anatomy:** a numbered list, one step to a row: the number in the primary colour, then one sentence. The first step of a suggestion about a project names the repository.
- **States:** none. It only shows.
- **Tokens:** `--ds-color-primary`, `--ds-color-text`, `--ds-space-3`, `--ds-weight-bold`. No new token.
- **Keyboard and screen reader:** a list named by its label; the number is drawn, not read twice.
- **Phone (360, 393 px):** one column; long words wrap.
- **Source:** `packages/ui/src/components/Steps.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-10, UX-72, CORE-1, CORE-5.
- **Guard:** `apps/controller-console/src/screens/insights/DoNext.test.tsx` and the DOM layout checks of `ux-routes.spec.ts` at 360, 393 and 1300 px.

## 76. Side menu

- **Used for:** a page with a few topics that read one after another, such as Help (LOOK56, options F and G).
- **Anatomy:** a numbered list of links at the side of the page on a wide screen, above the page on a phone; the open topic is bold with a bar in the primary colour. The page body sits beside it.
- **States:** normal, visited, hover, focus-visible, current. Every state takes its colour from a token (UX-85), so no item shows the browser's blue or purple.
- **Tokens:** `--ds-color-text`, `--ds-color-primary`, `--ds-color-text-muted`, `--ds-color-focus`, `--ds-space-1`, `--ds-space-2`, `--ds-space-5`, `--ds-target-min`. No new token.
- **Keyboard and screen reader:** a navigation landmark named by its label; each item is one link; the open item has `aria-current="page"`.
- **Phone (360, 393 px):** the list sits above the body; each item is at least `--ds-target-min` high.
- **Source:** `packages/ui/src/components/SideMenu.tsx`, `packages/ui/src/components.css`
- **Rules:** UX-85, UX-16, UX-69, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/link-frame.test.tsx`, `apps/controller-console/src/screens/help/Help.test.tsx` and the DOM layout checks of `ux-routes.spec.ts` at 360, 393 and 1300 px.

## 77. Slot timeline

- **Used for:** every "jobs over time" chart: Pool > Live, Queue Analysis, Pool Overview, the why-waiting inspector of a job and the machine page (LOOK58). A row is a runner slot, rows are grouped by machine; a bar is a job in its slot, placed by time. It takes the place of the lanes of component 61.
- **Anatomy:** a bar of notes above the chart (_Loading older jobs_ or _Showing the last 24 hours_), the chart in an HScroll (component 93) with the Auto button before its track and the shown time range after it, a line of key hints, the legend of the nine states and _Show as table_. In the chart: an axis of clock times (one label an hour, a date at midnight), the now line (dashed, with its time on the axis), the sticky row labels at the inline start with a group heading per machine, and the bars. The scale is fixed: 240 px an hour (`TIMELINE_PX_PER_MIN`), so history is scrolled, not squeezed; the content is as wide as the range from `fromMs` to `toMs`. A running bar ends at now; a bar may have a light hatched wait part before it (`waitFromMs`) and a forecast bracket after it (`endLoMs` to `endHiMs`).
- **States of a bar** (each has a glyph, words and its own fill or line; never colour alone, UX-58): _running_ ▶ solid primary; _waiting for a runner_ ◷ light fill, dashed line; _waiting for room_ ▤ dotted line, vertical stripes; _reserved_ ◆ light fill, solid note line; _forecast_ ≈ diagonal hatch, dashed grey line; _no runner fits_ ⊘ light fill, dashed problem line; _timer ran out_ ◔ cross stripes, problem line; _done_ ✓ solid done colour; _failed_ ✕ solid problem colour with a thick end. The legend lists all nine with the same swatch, glyph and words. **Compact** (`compact`): shorter rows, no legend.
- **Auto (UX-98):** the chart opens in Auto: now sits at 75 % of the box, and stays there as now advances and when the box is resized. Any scroll, drag, key, wheel or touch by the reader pauses it and the button says `○ Auto — paused at 17:40`; pressing the button (a toggle, `pressed`), or the Home key, follows now again (`● Auto`). The choice is kept per timeline in sessionStorage. The part reads only `nowMs`, never the clock. Rows say `slot 1` under the machine's group heading (UX-99).
- **Paging:** at the left edge, with `moreBefore`, the part calls `onLoadBefore` once per load (not while `loadingBefore`); when older time is added the view stays on what it showed. With nothing older the note says so.
- **Keyboard and screen reader:** the scroll box is a region named by the label, takes Tab (`tabindex="0"`), and says its keys: Left and Right scroll one hour, PageUp and PageDown a page, Home follows now (Auto), End goes to the end of the forecast. A bar with `onOpen` is a real button, a list row for `j` and `k` (UX-57). Every bar says its label, state words and `detail` as text. _Show as table_ lists every bar: slot, job, state, start, end or forecast (UX-17).
- **Phone (360, 393 px) and wide (1300, 1920 px):** only the chart box scrolls sideways, with no browser bar (UX-97); the page never does (UX-49). The row labels stay in view while the bars scroll under them; the legend wraps. The box fills the pane at every width.
- **Text form (CRSP474):** `form: text` draws one line of cells for each slot instead of the chart, for narrow and text layouts. The time from `fromMs` to `toMs` is cut into `cells` cells (4 to 96, default 48); a cell is lit when a job holds the slot then. Blocks `■ □` follow Graphs Blocks and dots `● ○` follow Graphs Dots (`data-graphs=dotted`, like Spark). The cell of now is bold and underlined. It has no scroll box. The slot names, the job and state words (read by a screen reader), the legend and _Show as table_ stay, so the words and the table carry what the cells show (UX-17, UX-58). The chart form is unchanged.
- **Lanes form (CRSP509):** `form: lanes`, or a layout's `TimelineFormContext` when the page passes no form (the page's own form wins), draws the whole loaded window across the width, so nothing scrolls and no HScroll, track or Auto button is drawn (UX-97: no scroller when the content fits; UX-98 has nothing to follow). One block per machine: its name and its own axis (one label an hour, hidden under 720 px, an hour label within 40 minutes of now gives way to `now 14:32`), then one thin line per slot and a `waiting` line, with a line an hour and the now line across them. A bar sits at its share of the window and is never shorter than six minutes; it keeps its glyph, its words as text and, with `onOpen`, is a real button (UX-57). The legend of the nine states stands above the blocks; _Show as table_ stays. Blocks stand in one column, two from 1100 px. The layout sizes and colours the lines (Mission Control: 0.8 rem lines, the prototype's state fills). Bars are thinner than the target size (UX-77); every bar is also a full-size row of _Show as table_ and of the Jobs list.
- **Tokens:** `--ds-color-primary`, `--ds-color-done`, `--ds-color-problem`, `--ds-color-problem-bg`, `--ds-color-needs-you`, `--ds-color-needs-you-bg`, `--ds-color-note`, `--ds-color-note-bg`, `--ds-color-text`, `--ds-color-text-muted`, `--ds-color-divider`, `--ds-color-surface`, the `--ds-color-on-*` pairs, `--ds-space-1` to `--ds-space-7`, `--ds-border-*`, `--ds-size-1`. No new token.
- **Source:** `packages/ui/src/components/Timeline.tsx` (`Timeline`), `packages/ui/src/components/TimelineLanes.tsx` (the lanes form), `packages/ui/src/layouts/timelineForm.ts` (`TimelineFormContext`), `packages/ui/src/components/Timeline.types.ts`, `packages/ui/src/components/VizAlt.tsx`, `packages/ui/src/components.css` (`ds-timeline`). A page passes data only.
- **Rules:** UX-41, UX-17, UX-18, UX-49, UX-57, UX-58, UX-16, UX-77, UX-97, UX-98, UX-99, CORE-1, CORE-2, CORE-3.
- **Guard:** `packages/ui/src/components/Timeline.test.tsx`, `packages/ui/src/components/TimelineLanes.test.tsx`; the DOM layout checks at 360, 393 and 1300 px (and no sideways scroll of the page at 1920 px) on the screens that use it.

## 78. Panel

- **Used for:** a titled box in the Terminal theme where the box itself carries a tone (CRSP300). The title is plain text set over the top border; no letter of it is coloured. The one exception is a machine name (`machine`), which is bold and in the tone colour. Optional dim text sits on the right of the border (`live ●`, `3/5`). In every other theme a panel looks like a pane (component 8).
- **Tone:** `ok`, `note`, `needs`, `problem`, `accent`, `quiet` colour the border in the Terminal theme only. The state is always also in words inside the panel (CORE-5, UX-58). `Pane` and `Card` take `machine` too, for a card whose title is a machine name.
- **Tokens:** `--ds-color-done`, `--ds-color-note`, `--ds-color-needs-you`, `--ds-color-problem`, `--ds-color-accent`, `--ds-color-text`, `--ds-color-text-muted`, `--ds-color-page`, `--ds-color-surface`.
- **Source:** `packages/ui/src/components/Panel.tsx` (`Panel`: `title`, `count`, `meta`, `tone`, `machine`, `level`, `footer`), `packages/ui/src/components/Pane.tsx` and `Card.tsx` (`machine`), `packages/ui/src/components.css` (`ds-panel`). A page passes data only.
- **Rules:** UX-2, UX-10, UX-51, UX-58, CORE-1, CORE-2, CORE-5.
- **Guard:** `packages/ui/src/components/terminal.test.tsx`.

## 79. Meter

- **Used for:** a level against 100 % (CPU, memory, disk, mirror use) drawn with the block character `■`, filled in the tone colour and empty in the divider colour, with the level in words beside it.
- **Looks:** `■■■■■■■■ 52%`, eight blocks by default (`cells`). Below `warnAt` (75 %) the filled blocks are the done colour, from there the needs-you colour, from `badAt` (90 %) the problem colour. The blocks are `aria-hidden`; the element is a `meter` with `aria-valuetext` of the words (CORE-5). A value is clamped between 0 and 100 %.
- **Source:** `packages/ui/src/components/Meter.tsx` (`Meter`: `label`, `value`, `max`, `cells`, `warnAt`, `badAt`, `text`), `packages/ui/src/components.css` (`ds-meter`). `LevelBar` (component 16) keeps its API and only restyles.
- **Rules:** UX-17, UX-41, UX-58, CORE-5.
- **Guard:** `packages/ui/src/components/terminal.test.tsx`.
- **Extended (CRSP473, LOOK84 B3):** `budget` (in the unit of `value` and `max`) draws a mark on the right edge of the cell where the budget ends; past it the words add _over budget_ and the meter's `aria-valuetext` says it too, so the mark and the colour never carry the meaning alone (CORE-5, UX-17). The cell count is the `cells` prop. `dots` adds the Dots form: braille dots (`⣿` full, `⣤` part, `⣀` empty) drawn beside the blocks and shown instead of them only when Graphs is set to Dots, as Spark does; without `dots` a bar stays blocks in every setting (the rule of 27 Nov for level bars, segment meters, progress bars and the bar list is unchanged). Guard: `packages/ui/src/components/extend473.test.tsx`.

## 80. Spark

- **Used for:** a trend of a few numbers in one row (runner minutes saved, pass rate, run history), drawn with the eight-level block characters `▁▂▃▄▅▆▇█`, scaled between the lowest and the highest value.
- **Looks:** one row of characters in a tone colour (`ok`, `note`, `needs`, `problem`, `quiet`). It is a picture with a text alternative: first, last, lowest and highest value with the unit. It never carries a meaning alone (CORE-5). `Sparkline` (component 53) keeps its SVG form; the Spark is the Terminal form for a table cell or a panel line.
- **Narrow boxes:** a Spark is as wide as its characters and never wider than its box: a long one (130 % text on a phone) goes on onto a second line, oldest first; nothing is cut and the page never scrolls sideways (UX-49; CRSP738).
- **Dotted graphs:** in *Cool Terminal (dotted graphs)* (`data-graphs=dotted`) the same eight levels are drawn with braille dots `⢀⣀⣄⣤⣦⣶⣷⣿` (`sparkDots`); the words and the text alternative do not change.
- **Source:** `packages/ui/src/components/Spark.tsx` (`Spark`: `label`, `values`, `tone`, `unit`; `sparkChars`, `sparkDots`), `packages/ui/src/components.css` (`ds-spark`).
- **Rules:** UX-17, UX-58, CORE-5.
- **Guard:** `packages/ui/src/components/terminal.test.tsx`.
- **Extended (CRSP473, LOOK84 B3):** `live` marks a spark whose values still arrive: the last block (or dot) pulses (opacity, 1.2 s, only when the person has not asked for reduced motion; under reduced motion it stays still) and the text alternative says _(live)_. With no `live` nothing changes. Guard: `packages/ui/src/components/extend473.test.tsx`.

## 81. Summary line

- **Used for:** a set of counts of one thing, said once: the pool on Setup > Runners, the Runners and Machines cards of Setup > Summary, the minutes saved by system on the Overview. It replaces a list of labels on the left and values on the right for counts (UX-86).
- **Looks:** one line of text, number first: `1 machine · 5 runners — 4 idle · 0 busy · 1 not ready`. Totals come first, a dash, then the states, joined by a middle dot. A zero is dim (muted text). A count above zero that needs a person is bold in the warning colour (not ready) or the danger colour (failed). Everything else keeps the text colour. It wraps on a phone and never scrolls sideways.
- **Anatomy:** `total` (what there is: items with a count, a word and a plural) and optional `states` (how it is: items with a count, a word and an optional tone `warning` or `danger`). The dots and the dash are hidden from a screen reader; the numbers and words read in order.
- **Tokens:** `--ds-color-text-muted`, `--ds-color-needs-you`, `--ds-color-problem`, `--ds-weight-bold`. No new token.
- **Source:** `packages/ui/src/components/SummaryLine.tsx` (`SummaryLine`), `packages/ui/src/components.css` (`ds-summary`). A page passes numbers only.
- **Rules:** UX-86, UX-17, UX-58, CORE-1, CORE-3, CORE-7.
- **Guard:** `packages/ui/src/components/SummaryLine.test.tsx`; `apps/controller-console/src/screens/runners/Runners.test.tsx`; the no-app-CSS scan and the DOM layout checks at 360, 393 and 1300 px.

## 82. Terminal

- **Used for:** the command lines a step runs, and the machine that runs them (UX-88).
- **Looks:** a dark, monospaced box in a pane frame with a fixed height and its own scroll, the newest line at the bottom (follow on; scrolling up stops it, _Jump to latest_ turns it on). A block starts with a header line: the machine name, a role tag (controller or agent), the system, and the time. Under it the command after a `$`, then its output lines; error lines carry the word _error_ and the problem colour, never colour alone (UX-58). Closed it is one line with the last command and _Show log_; open it shows the lines.
- **Source:** `packages/ui/src/components/Terminal.tsx` (`Terminal`), `packages/ui/src/components.css` (`ds-terminal`). A page passes `ProgressEvent` rows only (the type of `@crsp/contract`, read structurally by the part).
- **Rules:** UX-88, UX-17, UX-49, UX-58, UX-16, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/LiveProgress.test.tsx`; DOM layout at 360, 393 and 1300 px.

## 83. Download progress

- **Used for:** a download inside a step (UX-90).
- **Looks:** one line of words: bytes done of the total, the measured speed and the time left, above the progress bar. Without a total: bytes and speed only.
- **Source:** `packages/ui/src/components/DownloadProgress.tsx` (`DownloadProgress`). A page passes bytes, total, rate and etaSec.
- **Rules:** UX-90, UX-29, CORE-5.
- **Guard:** `packages/ui/src/components/LiveProgress.test.tsx`.

## 84. Live text

- **Used for:** the text equivalent of a number or bar that changes while a person watches, for a screen reader: the four counts of the Pool Overview and Live pages. The numbers on screen are not live regions; this part is.
- **Looks:** nothing. It is hidden from the eye. A screen reader is given one polite sentence (`2 running, 0 starting, 3 queued, 1 with no runner that fits`), read whole.
- **Anatomy:** `text` (the sentence the page builds from its numbers) and an optional `gap`. The first text is not announced. The first change after that goes out at once; a later change waits until 10 seconds have passed since the last announcement, and then only the newest text goes out, so a burst of changes is one announcement per region. `useThrottledText` is the same limit without the element.
- **Tokens:** none.
- **Source:** `packages/ui/src/components/LiveText.tsx` (`LiveText`, `useThrottledText`, `LIVE_TEXT_GAP_MS`). A page passes the sentence only.
- **Rules:** UX-17, CORE-5.
- **Guard:** `packages/ui/src/components/LiveText.test.tsx` (at most one announcement per 10 s); `apps/controller-console/src/screens/pool/poolWords.test.tsx`.

## How to add a component

- Give it the next number.
- Write the five lines: Used for, Looks, Source, Rules, Guard.
- Looks says in words what it looks like. It holds no values: a token name or a size belongs in tokens.md.
- Cite the UX rules it follows by ID.
- Add a `CHANGES.md` entry.

## 85. Segment meter

- **Used for:** a level against a limit (CPU, memory, disk, a pool's busy share) as a row of segments with the level in words beside it. `LevelBar` (component 16) draws the same segments in the Cool Terminal themes.
- **Looks:** 10 segments by default (`segments`, 3 to 20; a narrow place passes fewer, a wide one more). The level is rounded to a step of 5 %; each segment covers `100 / segments` per cent and is empty, partly filled or full, so at 10 segments a level of 55 % shows five full segments and one half-filled. Blocks in the Cool Terminal theme, whatever the Graphs setting: Dots changes charts only, never a meter. Filled segments are the done colour, from `warnAt` (75 %) the needs-you colour, from `badAt` (90 %) the problem colour. The segments are `aria-hidden`; the element is a `meter` with `aria-valuetext` of the words (CORE-5). A value is clamped between 0 and 100 %. The gap between segments is `--ds-seg-gap`.
- **States:** _ok_, _warn_, _bad_ (by level); _empty_ (0 %); _full_ (100 %).
- **Source:** `packages/ui/src/components/SegMeter.tsx` (`SegMeter`: `label`, `value`, `max`, `segments`, `warnAt`, `badAt`, `text`; `segmentFills`), `packages/ui/src/components.css` (`ds-segs`, `ds-segmeter`).
- **Rules:** UX-17, UX-58, UX-91, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/segmeter.test.tsx`.
- **Extended (CRSP473, LOOK84 B3):** `budget` and `dots` work as on the Meter (component 79): a mark at the budget, _over budget_ in the words when the level is past it, and the Dots form that follows Graphs. `segments` stays 3 to 20 (UX-91). Guard: `packages/ui/src/components/extend473.test.tsx`.

## 86. Site frame

- **Used for:** the frame of a public, signed-out page: a public website. A page of the console never uses it; the console has its own shell (UX-69).
- **Anatomy:** a skip link, the top menu, one `main`, a footer. All three sit in one column of `--ds-frame-marketing` with the page gutter at each side.
- **States:** normal. The skip link shows on focus.
- **Tokens:** `--ds-page-gutter`, `--ds-page-padding`, `--ds-frame-marketing`, `--ds-space-2`, `--ds-space-5`, `--ds-space-6`.
- **Keyboard and screen reader:** the skip link is the first stop and leads to `#main`; the menu is a navigation landmark named by the page.
- **Phone (360, 393 px):** one column; the gutter is `--ds-page-gutter` (16 px); nothing scrolls sideways.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`SiteFrame`: `menu`, `footer`), `packages/ui/src/components.css` (`ds-site`).
- **Rules:** UX-2, UX-69, CORE-1, CORE-5, CORE-7.
- **Guard:** `packages/ui/src/components/marketing.test.tsx` and the DOM layout checks of `apps/web/browser/layout.spec.ts` at 360, 393 and 1300 px.

## 87. Hero

- **Used for:** the top of a landing page: what the product is, in one headline and one line, with the page's one primary action and one picture.
- **Anatomy:** the page's only `h1`, a lead line, the primary action, and an optional picture (a `Shot`). The picture sits beside the text from `--ds-bp-md` and under it on a phone.
- **States:** with and without a picture.
- **Tokens:** `--ds-size-6`, `--ds-size-4`, `--ds-space-4`, `--ds-space-6`, `--ds-color-text-muted`.
- **Keyboard and screen reader:** a region named by its title; the action is the first stop after the menu.
- **Phone (360, 393 px):** text first, then the picture; the title wraps and never widens the page.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`Hero`: `title`, `lead`, `action`, `media`), `packages/ui/src/components.css` (`ds-hero`).
- **Rules:** UX-3 (one primary action), CORE-1, CORE-3, CORE-5.
- **Guard:** `packages/ui/src/components/marketing.test.tsx`.

## 88. Feature band

- **Used for:** one band of a landing page: a level-2 heading, a line, the content (cards, a list, steps) and, optionally, a picture.
- **Anatomy:** heading, lead line, body; a picture beside the text from `--ds-bp-md`, under it on a phone.
- **States:** with and without a picture.
- **Tokens:** `--ds-size-5`, `--ds-space-3`, `--ds-space-5`, `--ds-color-text-muted`.
- **Keyboard and screen reader:** a region named by its heading.
- **Phone (360, 393 px):** one column.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`FeatureBand`: `title`, `lead`, `media`), `packages/ui/src/components.css` (`ds-band-feature`).
- **Rules:** UX-10, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/marketing.test.tsx`.

## 89. Screenshot

- **Used for:** a real picture of the product on a public page. Never a mock-up (website R5.4).
- **Anatomy:** an image with a border, its width and height stated, alt text that says what the picture shows, and an optional caption.
- **States:** normal.
- **Tokens:** `--ds-border-thin`, `--ds-color-divider`, `--ds-radius-2`, `--ds-size-2`.
- **Keyboard and screen reader:** the alt text is required by the part's type (CORE-5).
- **Phone (360, 393 px):** the picture scales down to the column; the stated size keeps the page from jumping while it loads.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`Shot`: `src`, `alt`, `width`, `height`, `caption`, `priority`), `packages/ui/src/components.css` (`ds-shot`).
- **Rules:** CORE-5, UX-17.
- **Guard:** `packages/ui/src/components/marketing.test.tsx`.

## 90. Prose

- **Used for:** running text written in a document (a doc page): headings, paragraphs, lists, tables, code and links, drawn with the design system's type and colours.
- **Anatomy:** one column no wider than `--ds-measure-prose`. A table and a diagram scroll inside their own box (a diagram is drawn at build time with the theme's colours, as an image with a text name); a code block wraps its long lines like the command block (component 39) and does not scroll sideways; only a block marked `data-nowrap` keeps its lines whole and scrolls inside its own box with a tab stop.
- **States:** normal; a link is normal, visited, hover or focus-visible and takes its colour from a token (UX-85).
- **Tokens:** `--ds-measure-prose`, `--ds-color-primary`, `--ds-color-text`, `--ds-color-divider`, `--ds-color-focus`, `--ds-font-mono`, `--ds-size-2` to `--ds-size-5`, `--ds-space-1`, `--ds-space-3`.
- **Keyboard and screen reader:** headings keep the document's order; a code block marked `data-nowrap` is focusable so it can be scrolled by keyboard.
- **Phone (360, 393 px):** one column; code wraps, wide tables and diagrams (and code marked `data-nowrap`) scroll inside their box, never the page.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`Prose`: `html`), `packages/ui/src/components.css` (`ds-prose`).
- **Rules:** UX-85, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/marketing.test.tsx`.

## 91. Doc search

- **Used for:** finding a page in a static list of pages. The box and its status line are drawn by this part; the site's one script fills the status and hides what does not match. Without script the box is hidden and the full list stays.
- **Anatomy:** a search box, one status line announced politely ("3 pages match"), the list of pages in groups, each a link with its short line.
- **States:** hidden (no script), empty, filtered, no match.
- **Tokens:** `--ds-width-field-full`, `--ds-space-3`, `--ds-space-5`, `--ds-color-text-muted`.
- **Keyboard and screen reader:** a search landmark named by its label; the status line is a polite live region.
- **Phone (360, 393 px):** the box takes the full width.
- **Source:** `packages/ui/src/components/Marketing.tsx` (`DocSearch`: `label`, `hint`, `groups`), `packages/ui/src/components.css` (`ds-docsearch`).
- **Rules:** UX-31, UX-57, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/marketing.test.tsx` and `apps/web/browser/docs.spec.ts`.

## 92. Meter list

- **Used for:** a list of label, bar and value rows: a machine's CPU and memory, disks, a cache budget, outcomes of jobs, the busiest repositories (UX-92). `MeterList` holds the rows; each row is a `LevelBar` (component 16). `BarList` (component 60) is the same grid for a ranking whose rows are links.
- **Looks:** four columns shared by every row: the labels (as wide as the longest), the bars (one width, one segment count), and the value split into its number and the words after it ("of 31.7 GiB"), so the numbers and the "of" words line up. In a box narrower than 26 rem the label and value share the first line and each bar takes the full width under it. The help button of a label keeps its target but does not make its row taller. The bar draws the shared segments in the Cool Terminal themes and the plain bar elsewhere; `Meter` (component 79) draws the same segments.
- **States:** _ok_, _warn_, _bad_ and _over_ (by level, as `LevelBar`); a value without "of" fills the two value columns right-aligned.
- **Budget tick (CRSP509):** `LevelBar` takes an optional `budget` on the scale of its value and draws a thin line across the bar where the budget lies (Mission Control's Load: a machine's CPU against its CPU budget). Without `budget` nothing is drawn, so every other bar is as it was.
- **Machine unit (CRSP509):** a layout may ask for the `unit` form of the Overview machine card through `MachineCardFormContext` (`packages/ui/src/layouts/machineCard.ts`). The card then always says its state (busy, taking jobs, or the state word of R5.20) and _over its load budget_ when it is, and its list gains Load (with the budget tick) first and Slots last, one segment per slot. The cards stand in one pane, _Machines_ with the count. Mission Control draws each row on one line, the cells in the colour of the unit's state and the slots as bulbs.
- **Source:** `packages/ui/src/components/Progress.tsx` (`MeterList`, `LevelBar`, `splitLevelText`), `packages/ui/src/components/BarList.tsx`, `packages/ui/src/components.css` (`ds-meters`, `ds-level`).
- **Rules:** UX-17, UX-91, UX-92, CORE-1, CORE-3, CORE-7.
- **Guard:** `packages/ui/src/components/meterList.test.tsx`, `apps/controller-console/src/screens/overview/MachineUnit.test.tsx`, `e2e/tests/web-console/ux-meter-lists.spec.ts`.

## 93. Horizontal scroller

- **Used for:** every area that scrolls sideways and cannot fold: the slot Timeline (component 77), a code block that is marked as not wrappable (`CodeBlock` with `wrap={false}`), the tables and diagrams of Prose (component 90), the terminal body (component 18) and a wide table. A code block that can wrap does not use it: it wraps (component 39) and never scrolls sideways. No browser scroll bar is drawn anywhere (UX-97).
- **Looks:** the area, its native bar hidden (`scrollbar-width: none`, `::-webkit-scrollbar`, in `components.css` only), and under it one line in the mono font: optional controls (the timeline's Auto), `◂`, the track, `▸` and the range text. The track is stretched to the full width of the block, so the arrows stand at its two ends and the range text follows the right arrow (it wraps under the line at 360 px). The track has as many cells as fit between the arrows (at least 8): dots for the track and `[====]` for the visible part, so `◂ ······[========]·········· ▸   17:00–21:00 of 24 h`. The cell count follows the width when the block is resized. The thumb is as long as the share of the content that shows (at least 3 cells) and sits where `scrollLeft` is. The line wraps at 360 px. The text takes the theme's text and muted-text tokens; no colour is set.
- **Behaviour:** an arrow scrolls a quarter of the width (a part may set `step`), a press on the track moves the window there, the thumb drags, and the wheel, trackpad and touch scroll the area as usual. Keys on the area and on the track: Left, Right, Home, End, PageUp, PageDown. `onUserScroll` tells the part that a person moved it (a key, an arrow, a drag, a wheel or a touch; not code), which is how the timeline goes manual. Nothing is drawn when the content fits.
- **Pinned lines:** a part may put a column that stays at the left edge while the content moves (the line numbers of a code block that cannot wrap, `position: sticky` in `components.css`). The pinned column has the page background so the moving text slides under it.
- **Words:** `rangeText` says what shows: a time range and the length of the chart on a timeline, "columns 1–6 of 11" on a table, nothing elsewhere.
- **States:** at the start (the left arrow is off), in the middle, at the end (the right arrow is off), content fits (no line).
- **Screen reader:** the area is a region named by `label`, a tab stop. The track is `role="scrollbar"`, horizontal, with `aria-controls` (the area), `aria-valuenow`, `aria-valuemin` and `aria-valuemax`; the arrows are named _Scroll left_ and _Scroll right_.
- **Tokens:** `--ds-color-text`, `--ds-color-text-muted`, `--ds-font-mono`, `--ds-size-1`, `--ds-space-1`, `--ds-space-2`, `--ds-target-min`. No new token.
- **Source:** `packages/ui/src/components/HScroll.tsx` (`HScroll`, `hscrollText`, `hscrollThumb`, `hscrollCells`), `packages/ui/src/components.css` (`ds-hscroll`). A page passes data only.
- **Rules:** UX-97, UX-98, UX-49, UX-16, UX-58, CORE-1, CORE-3, CORE-6.
- **Guard:** `packages/ui/src/components/HScroll.test.tsx`, `e2e/tests/web-console/terminal-scroll.spec.ts`.

## Console layouts: part inventory (LOOK84, proposed)

> **Proposal (LOOK84), owner decisions D148 to D162 applied (LOOK86).** Not built. All 16 layouts ship in one release after the engine (D148, D149). Every row comes from code read in the review app `apps/console-concepts` on branch `LOOK76-console-concepts`, head `0b81634b` (paths below are relative to its `src/`; `L/` is `src/layouts/`) and in `packages/ui/src`. The model is in ux-rules.md "Layout, theme and mode"; the rules are UX-102 to UX-111.

**Marks.** **EXISTING**: the `@crsp/ui` component already does it; the layout restyles it under its root class. **EXTEND**: the `@crsp/ui` component needs the change named. **NEW**: a proposed shared component (sections 94 to 105 below); used by two or more layouts, or by every layout's shared screens. **LAYOUT-LOCAL**: one layout's decoration; it stays in that layout and is not a design-system component.

What the code shows, in short: only Terminal (`current`, `L/current/screens.tsx`) is built from `@crsp/ui`. The other 15 layouts import from `@crsp/ui` only `TEXT_SIZE_STEPS` and hand-roll about 20 parts each in their own CSS; they share only `parts/` (StepBoard, PoolTree, PartsLive). No layout has a colour literal outside `theme.ts`.

| Part | Mark | Component | Layouts and code (hand-rolled copies) | One component with variants |
|---|---|---|---|---|
| Layout picker card | NEW | 94 Layout picker | all 16: `baseline/Ux.tsx:92-113` (plain), `L/bulletin/index.tsx:1367-1435`, `L/mission/ux.tsx:43-110`, `L/phosphor/index.tsx:1697-1750`, `L/radar/Ux.tsx:44-111`, `L/poolmap/ux.tsx:39-98`, `L/pulse/index.tsx:1287-1315`, `L/classic/ux.tsx:15-33`, `L/neon/ux.tsx:32`, `L/gates/ux.tsx:26`, `L/pixel/ux.tsx:80-108`, `L/sheet/screensB.tsx:925-940`, `L/ledger/ux.tsx:17-73`, `L/greenhouse/ux.tsx:53-90`, `L/tree/Ux.tsx:41-60`, `L/prompt/index.tsx:1572-1618`; Terminal uses `Card` + `Button` (`L/current/screens.tsx:974-990`) | cards with a picture (most), rows (Gates, Sheet, Tree): one part, `variant: cards | rows`; the picture is the layout's own `LayoutPreview` |
| Theme swatch list | EXTEND + NEW | 42 Theme choice + 95 Theme swatch | 15 copies of the dark-and-light swatch pair: `baseline/Ux.tsx:25-40` (6 chips), `L/classic/ux.tsx:65-175` (`Aa` + 4 chips, two buttons that also set the mode), `L/pixel/ux.tsx:22-46`, `L/sheet/screensB.tsx:850-870`, `L/tree/Ux.tsx:24-39`, `L/poolmap/ux.tsx:22-37`, `L/radar/Ux.tsx:28-42`, `L/pulse/index.tsx:1244-1262`, `L/mission/ux.tsx:27-40`, `L/ledger/ux.tsx:12-20`, `L/greenhouse/ux.tsx:100-135`, `L/neon/ux.tsx:100-135`, `L/gates/ux.tsx:89-140` (a table), `L/bulletin/index.tsx:1350`, `L/phosphor/index.tsx:1669`, `L/prompt/index.tsx:1555`; Terminal uses `ChoiceField` with `preview` (`ThemePreview`) | Theme choice lists "{layout} (Default)" first; each row shows a `ThemeSwatch` for dark and light drawn from `ThemeSet` data; `ThemePreview` stays the large form |
| Mode and Graphs choices | EXISTING | 13 One-choice list (UX-100 short choices) | 16 copies: radios, segmented buttons (`L/tree/Ux.tsx:77-105`); Terminal uses `ChoiceField` in a `FieldGrid` (`L/current/screens.tsx:1001-1030`) | one `ChoiceField` each, in one row (UX-100) |
| Text size choice | NEW | 105 Text size choice (D159, D160) | 16 copies, each retired: the radio list (Terminal, `ChoiceField`, `L/current/screens.tsx:1001-1030`), minus and plus (Frames, `L/classic/ux.tsx:205-225`), steppers and sliders (Gate Board `L/gates/ux.tsx:143-200`, Neon `L/neon/ux.tsx:180-195`, Pixel `L/pixel/ux.tsx:178-195`), the plain row of the other 11 | one Segmented row of seven buttons, 70 % to 130 %, on one line (LOOK361); used in the Text size row of 96 Look settings by all 16 layouts |
| Settings, Look screen | NEW | 96 Look settings | every layout draws it itself (`ux` screen of all 16; plain reference `baseline/Ux.tsx`) | one shared section, layout frames it |
| StepBoard | NEW | 97 Step board | all 16 through `parts/StepBoard/StepBoard.tsx` (445 lines, CSS 675); frames: `L/bulletin/index.tsx:1293`, `L/mission/board.tsx:15-75`, `L/phosphor/index.tsx:1525`, `L/radar/Boards.tsx:20-95`, `L/pixel/boards.tsx:37`, `L/gates/trace.tsx:581` (BoardHost), `L/pulse/index.tsx:1402` (BoardStrip), `L/tree/screens.tsx:96-124` | move into `@crsp/ui` as is; variants board, tree, table already in the part |
| PoolTree | NEW | 98 Pool tree | all 16 through `parts/PoolTree/PoolTree.tsx` (642 lines + model, cells, tree, CSS 1097); folded big pool hand-rolled twice: `L/radar/Folded.tsx:85-292`, `L/tree/Fold.tsx:117-209` | move into `@crsp/ui`; add `fold` (group a big pool by system, size or repository) |
| Live clock, live mark and Pause | NEW | 99 Live mark | all 16 through `parts/live.tsx` (`PartsLive`, `useLive`); live dots in every header (e.g. `L/prompt/style.css:116`, `L/tree/style.css:480`, `L/pulse/index.tsx:1605`); pause in StepBoard, PoolTree, `L/radar/Workspace.tsx:30-74`, `L/ledger/Tape.tsx:50`, `L/pixel/index.tsx:90` | one live mark: `● live`, `‖ paused · N held`, as-of time |
| Needs-you list | NEW | 100 Needs-you list | 15 copies: `L/mission/index.tsx:259-295` (annunciator), `L/bulletin/index.tsx:444-475`, `L/phosphor/index.tsx:760-790`, `L/pixel/screensA.tsx:260-285`, `L/sheet/screensA.tsx:119-135`, `L/ledger/common.tsx:58-85` (stamp), `L/greenhouse/common.tsx:162`, `L/prompt/index.tsx:711`, `L/classic/overview.tsx:258-274`, `L/neon/screens.tsx:185-215`, `L/gates/screens.tsx:90-110`, `L/poolmap/map.tsx:20-46`, `L/pulse/index.tsx:459-480`, `L/tree/screens.tsx:17-48`; Terminal uses `Section` + `Message` (`L/current/screens.tsx:181-186`); Radar has a header chip only (`L/radar/index.tsx:208-212`) | `variant: list | strip | count` (the annunciator and the header chip are `strip` and `count`) |
| Status line (foot) | NEW | 101 Status line | 13 copies: `L/bulletin/index.tsx:1815-1866`, `L/mission/index.tsx:312-330`, `L/phosphor/index.tsx:611-630` (function-key legend), `L/pixel/index.tsx:405-425`, `L/sheet/frame.tsx:464-500`, `L/ledger/index.tsx:305-340`, `L/greenhouse/index.tsx:333-375`, `L/classic/index.tsx:346-375`, `L/neon/index.tsx:352-390`, `L/gates/index.tsx:238-262`, `L/radar/index.tsx:366-379`, `L/poolmap/index.tsx:161-171`, `L/tree/index.tsx:370-387`, `L/prompt/index.tsx:608` | slots: place, live mark, as-of, key hints, command echo |
| Key-hint bar | EXTEND | 41 Selected row and key-hint bar (`KeyHints`) | Terminal uses `KeyHints` (`L/current/index.tsx:131-135`); 14 hand-roll a kbd list (rows above); Pulse has none | add `inline` (inside the status line) and `legend` (numbered or function-key) forms; hidden on a coarse pointer as today |
| Command line (inline palette) | EXTEND | 38 Command palette | Terminal: `Dialog` + `SearchList` (`L/current/index.tsx:67-92`); inline combobox in `L/radar/index.tsx:296-352`, `L/tree/index.tsx:183-290`, `L/prompt/index.tsx:293`, `L/phosphor/index.tsx:508-527`, `L/greenhouse/index.tsx:243-320`, `L/ledger/index.tsx:305-340`, `L/sheet/frame.tsx:257-448` (formula bar); dialogs in `L/classic/index.tsx:33`, `L/neon/index.tsx:65`, `L/gates/index.tsx:46`, `L/bulletin/index.tsx:1597-1667`, `L/mission/index.tsx:222-250`, `L/pixel/index.tsx:330-410` | `placement: dialog | inline`; finds nodes (machine, repository, job) and commands; a `jump` call so the pool tree can select the node (Tree clicks the tree row today) |
| Command echo (`❯ crsp …` with Copy) | NEW | 102 Command echo | 12 copies: `L/pixel/kit.tsx:421`, `L/ledger/paper.tsx:244`, `L/mission/parts.tsx:79`, `L/radar/parts.tsx:35`, `L/bulletin/index.tsx:110`, `L/neon/parts.tsx:125`, `L/classic/kit.tsx:114`, `L/gates/ui.tsx:207`, `L/greenhouse/parts.tsx:338`, `L/poolmap/screens.tsx:49-52`, `L/tree/index.tsx:355-365`, `L/prompt/index.tsx:93` | one inline chip; the block form stays component 39 |
| Framed pane title | EXTEND | 8 Pane, 78 Panel | Terminal uses `Pane`; hand-rolled: `L/bulletin/index.tsx:120-148` (double line `╡ Title ╞`), `L/phosphor/index.tsx:132-178` (inverse title bar), `L/mission/parts.tsx:195-232`, `L/classic/kit.tsx:131` (numbered, fold, tone), `L/neon/parts.tsx:197` (card with edge), `L/gates/ui.tsx:192`, `L/pixel/kit.tsx:462-543`, `L/greenhouse/parts.tsx:302-345` (tray), `L/ledger/paper.tsx:262-312` (slip), `L/sheet/kit.tsx:184-225` (band row), `L/radar/parts.tsx:46-73`, `L/poolmap/screens.tsx:32-56`, `L/prompt/index.tsx:93` (command output), `L/tree/` (box-drawing prefix), `L/pulse/index.tsx:174-190` (no frame) | `Pane` gains `cli` (Command echo in the head), `number` (Frames' pane keys 1 to 9), `fold`, and `tone` in every theme; the frame look (border title, title bar, slip, band) is the layout's CSS |
| Count tiles | EXTEND | 58 Stat tile | Terminal uses `StatGrid`/`StatTile` (`L/current/screens.tsx:96-116`); hand-rolled: `L/bulletin/index.tsx:178-204`, `L/mission/screens.tsx:242-273` (7-segment), `L/phosphor/index.tsx:179-208`, `L/radar/parts.tsx:97-123`, `L/poolmap/screens.tsx:72-92`, `L/pulse/index.tsx:138-173` (value + spark + delta), `L/classic/kit.tsx:280`, `L/neon/parts.tsx:277`, `L/gates/ui.tsx:285`, `L/pixel/kit.tsx:609`, `L/sheet/kit.tsx:251-312`, `L/ledger/paper.tsx:113-140`, `L/greenhouse/screens.tsx:23-62`, `L/prompt/index.tsx:165`, Tree via `baseline/parts.tsx:75` | add `note` (one line under the value), the state glyph before the label, `size: big`; the numerals' face (7-segment, bitmap) is the layout's |
| Meter and bar | EXTEND | 79 Meter, 85 Segment meter | Terminal uses `SegMeter`/`Meter`; hand-rolled: `L/bulletin/index.tsx:150-176` (16 cells), `L/phosphor/index.tsx:106-130` (24 cells), `L/mission/parts.tsx:89-122` (budget tick), `L/poolmap/parts.tsx:88-103` (budget, over-budget tag), `L/pulse/index.tsx:191-222`, `L/radar/parts.tsx:177-188`, `L/classic/kit.tsx:232` (Blocks or Dots), `L/neon/parts.tsx:330` (Blocks or Dots), `L/gates/trace.tsx:417`, `L/pixel/kit.tsx:563`, `L/sheet/kit.tsx:314`, `L/ledger/paper.tsx:430-455`, `L/greenhouse/parts.tsx:275`, `L/prompt/index.tsx:141` | add `budget` (a mark at the budget and an over-budget word); cell count is a prop (3 to 20, UX-91); Dots form follows `data-graphs` as Spark does |
| Slot row (`■■□□ 2 of 4`) | NEW | 103 Slot row | `L/ledger/paper.tsx:456`, `L/mission/parts.tsx:125`, `L/poolmap/parts.tsx:105-116`, `L/sheet/screensA.tsx:71`, `L/greenhouse/common.tsx:75-158` (planter holes) | one part; the planter is Greenhouse's decoration of it |
| Sparkline | EXISTING | 80 Spark | `L/mission/parts.tsx:172-193`, `L/pulse/index.tsx:90-115` (last block pulses when live) | `Spark` already has blocks and dots; the live pulse is a small EXTEND (`live`) |
| Jobs over time | EXTEND | 77 Slot timeline | Terminal uses `Timeline` (`L/current/screens.tsx:127-175`); 11 hand-rolled charts: `L/bulletin/index.tsx:351-427`, `L/mission/screens.tsx:122-240`, `L/phosphor/index.tsx:656-750`, `L/radar/screens.tsx:80-152`, `L/classic/overview.tsx:79-160` (180-minute window, Show as table), `L/neon/screens.tsx:57-141`, `L/prompt/index.tsx:629-700`, `L/pixel/screensA.tsx:128-250`, `L/sheet/screensA.tsx:424-540`, `L/ledger/screens.tsx:84` (text lines), `L/greenhouse/screens.tsx:63-177` (60 block cells); Tree uses `baseline/Screens.tsx:20-99`; Gates a table only (`L/gates/screens.tsx:163-180`); Poolmap and Pulse none | add a `text` form (block or dot cells per slot, for the narrow and text layouts: Ledger, Greenhouse, Sheet) that follows Graphs; the chart form stays as is |
| Wizard step list, lock, Stop and busy | EXTEND | 4 Wizard | Terminal uses `Wizard` (`L/current/screens.tsx:830-915`); 14 hand-roll it: `L/bulletin/index.tsx:1143-1250`, `L/mission/screens.tsx:1091-1225`, `L/phosphor/index.tsx:1357-1520`, `L/radar/screens.tsx:760-915`, `L/poolmap/wizard.tsx`, `L/pulse/index.tsx:930-1090`, `L/classic/wizard.tsx`, `L/neon/wizard.tsx`, `L/gates/wizard.tsx`, `L/pixel/wizard.tsx:43-182`, `L/sheet/screensB.tsx:575-799`, `L/ledger/wizard.tsx`, `L/greenhouse/wizard.tsx`, `L/prompt/index.tsx:1351-1480`; Tree uses `baseline/Screens.tsx:632-705` | the shared part keeps the state, lock, Stop and busy; it gains `stepsVariant: bar | list | rail` and a `picture` slot for a result picture (Greenhouse's pot), so a layout restyles without re-implementing |
| Wizard progress list | EXTEND | 4 Wizard (with 82 Terminal) | `L/classic/wizard.tsx:11`, `L/phosphor/index.tsx:1502-1520`, `L/bulletin/index.tsx:1207-1222`, `L/prompt/index.tsx:1455`, `L/poolmap/wizard.tsx:152-166`, `L/neon/wizard.tsx:230`, `L/gates/wizard.tsx:139` | a `progress` prop of rows (glyph, name, state word) drawn by the wizard |
| Command block in the wizard | EXISTING | 39 Copyable command block | `L/classic/wizard.tsx:131`, `L/neon/wizard.tsx:86`, `L/gates/wizard.tsx:16`, `L/mission/screens.tsx:1197-1225`, `L/prompt/index.tsx:1441`, `L/phosphor/index.tsx:1483-1496`, `L/pulse/index.tsx:1030`; Terminal uses `CodeBlock` | none |
| Review or save bar | EXTEND | 48 Action bar, `EditBar` | Terminal uses `ActionBar`; hand-rolled: `L/classic/kit.tsx:80` (portal), `L/gates/ui.tsx:18-60` (portal to foot), `L/pixel/kit.tsx:717` (pinned), `L/sheet/kit.tsx:396` (dock), `L/prompt/index.tsx:1038`, `L/poolmap/screens.tsx:348-358` | `dock: page | foot` so a layout puts it above its status line; content and rules unchanged |
| Detail pane (side on wide, sheet on phone) | NEW | 104 Detail pane | inside StepBoard (`parts/StepBoard/StepBoard.tsx:91-137`) and PoolTree; `L/radar/views.tsx:364-579`, `L/greenhouse/detail.tsx:35-81`, `L/ledger/index.tsx:286-306` (pinned slip) | one part used by both shared parts and by layouts |
| Status glyph and word | EXISTING | 17 Badges (`Status`, `Tag`) | every layout's glyph map, e.g. `L/bulletin/index.tsx:38-80`, `L/pixel/kit.tsx:299`, `L/greenhouse/parts.tsx:57-80`, `L/ledger/paper.tsx:77-112`, `L/sheet/kit.tsx:17-31`, `L/pulse/index.tsx:40-45` | the glyph set may be a layout choice (a `glyphs` map in the layout), the word never changes |
| Area menu (top, numbered) | EXTEND | 2 Top menu | Terminal uses `TopMenu`; numbered menus in `L/bulletin/index.tsx:1781-1813`, `L/ledger/index.tsx:151-175`; others hand-roll a top row | optional number keys and area glyphs; phone toggle as today |
| Rail menu | EXTEND | 2 Top menu, `placement: rail` (D161) | rails in code at `0b81634b`: Mission Control (`L/mission/index.tsx:126`, `.c10-rail`, 14.5rem), Pulse (`L/pulse/index.tsx:1581`, `.c08-rail`), Gate Board (`L/gates/index.tsx:149`, `.gb-nav`, a 13rem rail; tabs from 768 to 1023 px, a sheet under 768). Sheet (owner's list) draws a numbered menu row today (`L/sheet/frame.tsx:228-240`, full-screen list on a phone `:174-220`) and moves onto the rail menu when it is ported | a rail at the left on wide views with number keys, the current area's sub-pages under it, area glyphs; tabs on a tablet; the phone menu toggle as today; one part in `@crsp/ui` (`TopMenu placement="rail"`), the layout restyles it |
| Top bar | EXTEND | `Header` (`Shell.tsx`) | Terminal uses `Header`; every other layout hand-rolls it | slots for the live mark (99) and the needs-you count (100) |
| Data table | EXISTING | 15 Tables | Terminal uses `Table`; 15 hand-rolled tables that stack on a phone by `data-label` (e.g. `L/pixel/kit.tsx:652`, `L/ledger/paper.tsx:381`, `L/prompt/index.tsx:224`, `L/radar/parts.tsx:125-175`) | `Table` already folds; Sheet's column planner (`L/sheet/grid.tsx:273-461`) is LAYOUT-LOCAL |
| Filter chips, segmented switch | EXISTING | 12 Segmented choices and filter chips | hand-rolled in every layout but Terminal (e.g. `L/mission/parts.tsx:284-319`, `L/neon/parts.tsx:374-413`, `L/gates/ui.tsx:317-344`, `L/classic/screens.tsx:129`) | none |
| Folded block | EXISTING | 47 Folded section | `L/neon/parts.tsx:249`, `L/gates/ui.tsx:245`, `L/classic/kit.tsx:131` (fold) | none |
| Empty line | EXISTING | 19 Empty states | every layout (`L/ledger/paper.tsx:233`, `L/greenhouse/parts.tsx:260`, `L/pulse/index.tsx:205`) | the picture beside it (an idle bot, an empty pot) is LAYOUT-LOCAL |
| Setting blocks (facts, field, switch, check, button) | EXISTING | 8 Facts, 14 Form fields, 7 Buttons | 13 copies of `BlockView` (`L/classic/screens.tsx:164`, `L/gates/setup.tsx:114`, `L/neon/screens.tsx:400`, `L/mission/screens.tsx:508`, `L/pixel/screensA.tsx:528`, ...) | prototype only: the real screens already use the shared fields |
| Wizard state picker (first run, running, done, failed) | LAYOUT-LOCAL | none | every hand-rolled wizard | review tool only; the real wizard takes its state from the job |
| Decoration | LAYOUT-LOCAL | none | Pixel sprites and Greenhouse plants stay as they are (D162); Pixel sprites and bitmap face (`L/pixel/kit.tsx:128-197`, `bitmaps.ts`); Greenhouse plants (`L/greenhouse/parts.tsx:81-258`); Phosphor CRT glass (`L/phosphor/style.css:90-110`); Bulletin banner font and shade strip (`L/bulletin/index.tsx:50-88`); Neon horizon line (in the new Neon code, `L/neon/`, D157); Mission 7-segment numerals and lamps (`L/mission/parts.tsx:22-44`); Ledger stamps, perforation and print tape (`L/ledger/paper.tsx`, `Tape.tsx`); Sheet cell grid, cursor and ruler (`L/sheet/grid.tsx`, `frame.tsx:449`); Radar orbit map and scope (`L/radar/OrbitMap.tsx`, `Scope.tsx`); Gates route strip, rack and elbow (`L/gates/trace.tsx`); Poolmap rail map (`L/poolmap/map.tsx:96-190`); Frames pane keys (`L/classic/kit.tsx:322`) | stays in the layout; built from tokens and glyphs; never carries meaning alone |

Where several layouts hand-roll the same part, the NEW or EXTEND row names the one component and its variants; the copies are deleted when the layout moves onto it (handover in `docs/work/LOOK84/`).

## 94. Layout picker

- **Status:** built (CRSP470).
- **Used for:** the Layout choice of Settings, Look (UX-109): one card per layout, the current one marked.
- **Looks:** a grid of small cards, as many as fit, each 14 rem wide (about 5 a row at 1300 px), 2 a row under 600 px and 1 under 375 px, the same card size in every layout (CRSP658), or one row per layout (`variant="rows"`). A card holds a small picture of the layout, its name, its one line, and the current mark (`✓ Current`). The picture is the layout's own `LayoutPreview` (boxes, glyphs or a pixel picture), drawn with the theme in force, `aria-hidden`, in a fixed 3:2 box.
- **Props:** `layouts` (`{slug, name, description, preview}`), `current`, `onPick(slug)`, `variant: cards | rows`.
- **States:** normal, hover, focus-visible, current (`aria-pressed`, marked in words), busy while the new layout loads (`Loading the layout`).
- **Layouts:** all 16 hand-roll it today (inventory row "Layout picker card"); Terminal uses `Card` and `Button`.
- **Terminal card (CRSP863):** its picture is a small drawing of the real default screen in the default theme (Terminal Dracula): black page, the block-pixel CRSP mark with its cursor (the header's own `--tc-logo-blocks` mask), a tab row with the first tab lit and three bordered panes with the title cut into the border. Always dark, shapes only, no words; tokens only.
- **Keyboard and screen reader:** a group named Layout; each card is one button and one stop of the page's arrow walk (UX-57): Down and Up move to the next and previous card in reading order and, from the last or first card, on to the control after or before the picker; Left and Right move between cards and stop at the ends; Home and End go to the first and last card.
- **Source:** `packages/ui/src/components/LayoutPicker.tsx`; the page passes each registered layout's own `Preview` (`packages/ui/src/layouts/registry.ts`). Only registered layouts are listed.
- **Rules:** UX-109, UX-22, UX-60, CORE-1, CORE-7.
- **Guard:** none yet; the DOM layout checks at 360, 393 and 1300 px on Settings, Look.

## 95. Theme swatch

- **Status:** built (CRSP470).
- **Used for:** a small sample of one theme's colours in one mode, beside its name in the Theme choice (component 42).
- **Looks:** a box in the theme's page colour holding six chips: surface, accent, done, needs you, problem and text (`Aa`), with the word Dark or Light under it. Drawn from `ThemeSet` data, so it never needs the theme to be applied to the page.
- **Props:** `set` (`ThemeVars`), `side: dark | light`, `label`.
- **States:** none; it is a picture with its words beside it (`role="img"`, named by the theme and side).
- **Layouts:** 15 copies today (inventory row "Theme swatch list").
- **Source:** `packages/ui/src/components/ThemeSwatch.tsx`. It takes a theme id and scopes the theme's tokens with `data-theme-id`, `data-theme-name`, `data-pal` and `data-theme` (as `ThemePreview` does), so the colours are the theme's own; component 42 lists the layout's "(Default)" theme first and shows a dark and a light swatch per row (`Choice.swatches`).
- **Rules:** UX-109, UX-104, UX-58, CORE-3.
- **Guard:** none yet.

## 96. Look settings

- **Status:** built (CRSP470).
- **Used for:** the whole of Settings, Look (the tab named Look, D152) in every layout: Layout picker (94), Theme choice (42 with 95), one Display section of Segmented rows (CRT, Graphs, Text size component 105 D159, Mode; LOOK361), in that order, each saved at once.
- **Tabs (compare 112, LOOK396):** the part is three tabs, *Layout*, *Colour scheme* and *Display* (shared Tabs, label *Look sections*), one frame on screen at a time; the page may keep the tab in the address (`?tab=scheme|display`, Layout without one). The one status line sits right under the tabs and is always drawn, so a screen reader hears each change.
- **Props:** none from a page; it reads and writes the one preference record per user on the server (`/api/v1/me/preferences`, D153, D154; tokens.md "Theme keys and layouts"); `layoutPreviews` comes from the layout registry.
- **States:** loading, saving (a passing message), save failed (the Failure words), offline (choices kept locally until saved), signed out or no record (the browser uses the defaults: Terminal, its default theme, System, 100 %, Blocks; D155).
- **Text size row:** component 105 replaces every form the layouts draw today: the radio list (Terminal), the stepper and slider forms (Gate Board, Neon, Pixel) and the plain row (D160).
- **Layouts:** every layout draws its own today (`baseline/Ux.tsx` is the plain one).
- **Source:** `packages/ui/src/components/LookSettings.tsx` (the part takes the look and one `onChange` patch; the console page `LookPageSettings` in `apps/controller-console/src/screens/settings/Settings.tsx` reads and saves the record through `lookPreferences`), replacing `AppearanceSettings`.
- **Rules:** UX-109, UX-102, UX-22, UX-100, CORE-4, CORE-5.
- **Guard:** none yet; `Settings.test.tsx` (pick and keep each choice) when built.

## 97. Step board

- **Status:** built (CRSP471), not on a screen yet: the layout tasks place it.
- **Used for:** where every job is in its six steps (queued, finding, room, starting, running, finished), for the overview, a machine, a runner or one run.
- **Looks:** six columns of job cards (board), or the same as a tree or a table; a card says the glyph, the job name, its run and one line of what it is doing; a selected card opens the detail pane (104). Columns fold on a phone; the table stacks.
- **Props:** `scope: overview | machine | runner | run`, `subject`, `headingLevel`, `bare` (no title or view switch), `view` (remembered per user).
- **States:** live, paused (`‖ paused · N held`), empty lane (a thin line), selected card (`aria-pressed`), reduced motion (cards do not slide).
- **Layouts:** all 10 (inventory row "StepBoard"); each frames it.
- **Change when it moves:** read `--ds-*` tokens and the type scale (UX-111: it fixes 13 px today, `parts/StepBoard/StepBoard.css:12`); words from content.md (`ui.steps`).
- **Source:** `packages/ui/src/components/StepBoard.tsx` and `StepBoard.model.ts` (the six steps, the step machine, lanes), from `apps/console-concepts/src/parts/StepBoard/` and `src/steps.ts`. The part takes its jobs and words as props; it holds no app copy.
- **Rules:** UX-110, UX-111, UX-58, UX-57, UX-17, CORE-1, CORE-3.
- **Guard:** none yet.

## 98. Pool tree

- **Status:** built (CRSP471), not on a screen yet: the layout tasks place it.
- **Used for:** the work that waits (repository, job) beside the pool that runs it (pool, system, machine, slot), with the route between them lit.
- **Looks:** two trees with wires in the gutter; a selected row lights its route and dims the rest; views map, tree and table; the route as chips on a phone; a side pane, a sheet under 1100 px. `fold` groups a big pool (120 machines) by system, size or repository with the worst state of each group (from Radar `L/radar/Folded.tsx` and Tree `L/tree/Fold.tsx`).
- **Props:** `scope` (all or one machine), `only: work | pool`, `compact`, `marks` (rank marks on rows), `wires: route | all` (a wire for every link, the picked route stays bold), `gates` (the gate chip of a waiting job, by node id), `view` and `onViewChange` (the Map / Tree / Table switch, a Segmented choice), `fold`, and a `select(nodeId)` call for the command line (38).
- **States:** live, paused, selected route, folded and open groups, reduced motion (no travelling token).
- **Layouts:** all 16.
- **Source:** `packages/ui/src/components/PoolTree/` (`PoolTree.tsx`, `model.ts`: rows, route, fold, `select`), from `apps/console-concepts/src/parts/PoolTree/`, `L/radar/Folded.tsx` and `L/tree/Fold.tsx`. `fold` and `machines` group the pool; the `handleRef.select(nodeId)` call and the `selected` prop pick a node.
- **Rules:** UX-110, UX-111, UX-57, UX-58, UX-17, CORE-1, CORE-3.
- **Guard:** none yet.

## 99. Live mark

- **Status:** built (CRSP471), not on a screen yet: the layout tasks place it.
- **Used for:** saying a view is live, paused or how old it is, and the one Pause control of live views.
- **Looks:** `● live` (the dot pulses at most once every 2 s; still under reduced motion), `‖ paused · 3 held` and the as-of time; Pause is a toggle (`aria-pressed`).
- **Props:** `clock` (from the live provider that StepBoard and PoolTree share), `asOf`.
- **Layouts:** all 16 use the live provider (`parts/live.tsx`); live dots are hand-rolled in every header.
- **Source:** `packages/ui/src/components/Live.tsx` (`LiveProvider`, `LiveMark`, `useLive`, `useReducedMotion`). The provider holds the pause and takes `held` and `asOf` from the page.
- **Rules:** UX-106, UX-58, UX-17, CORE-5.
- **Guard:** none yet.

## 100. Needs-you list

- **Status:** built as a shared part (CRSP472); no screen uses it yet.
- **Used for:** the things that need a person, first on the overview, and their count in the header.
- **Looks:** `list`: a titled list, worst first, each row a state glyph and word, one sentence and its one action; `strip`: one line with the worst item, the count and Open all (Mission's annunciator); `count`: `◷ Needs you 3` as a link in the header or status line. With nothing to do: `✓` and the empty words.
- **Props:** `items` (`{id, tone, text, action}`; `action` is `{label, to}` or `{label, onPress}`), `variant: list | strip | count`, `max` (rows before More), `to` (where Open all and the count go), `words`. The tones are Needs you, Problem and Note, worst first. The count form draws nothing when nothing waits; the other two say the empty words.
- **Layouts:** 15 hand-roll it (inventory row "Needs-you list"); Terminal uses `Section` and `Message`.
- **Source:** `packages/ui/src/components/NeedsYou.tsx` (`NeedsYou`; `sortNeedsYou`), built on the tones of `Message` (component 18). Not wired into a screen yet.
- **Rules:** UX-4, UX-58, CORE-3, CORE-5.
- **Guard:** `packages/ui/src/components/NeedsYou.test.tsx`.

## 101. Status line

- **Status:** built as a shared part (CRSP472); no screen uses it yet.
- **Used for:** the line at the foot of the frame: where you are in words, the live mark (99), the as-of time, the key hints (41, `inline`) and the command echo (102) of the place.
- **Looks:** one line in the mono font that wraps on a phone, each slot optional; the action bar (48, `dock="foot"`) sits above it.
- **Props:** `place`, `live`, `asOf`, `hints`, `cli`: each a node, each optional; an empty slot is not drawn and a line with no slot is not drawn. `Header` also takes a `needs` slot (the count form of 100) after the live mark.
- **Layouts:** 13 copies today (inventory row "Status line").
- **Source:** `packages/ui/src/components/Shell.tsx` (`StatusLine`, and the `status` slot of `Frame`). The keys come from `KeyHints variant="inline"` (41), the command from `CommandEcho` (102). Not wired into a screen yet.
- **Rules:** UX-57, UX-107, CORE-3.
- **Guard:** `packages/ui/src/components/Shell.test.tsx`.

## 102. Command echo

- **Status:** built as a shared part (CRSP472); no screen uses it yet.
- **Used for:** the command line that does what a pane shows (`❯ crsp pool status`), so a user can copy it.
- **Looks:** one muted mono line or chip with `❯`, the command and Copy; a press copies and says `Copied`. Long commands wrap.
- **Props:** `cli`, `label` (what it does, for the screen reader), `words`. The press copies the command and the button says `Copied` until the command changes.
- **Layouts:** 12 copies (inventory row "Command echo").
- **Source:** `packages/ui/src/components/CommandEcho.tsx` (`CommandEcho`). `Pane` taking it as `cli` is task B3.
- **Rules:** UX-108, UX-72, CORE-3.
- **Guard:** `packages/ui/src/components/CommandEcho.test.tsx`.

## 103. Slot row

- **Status:** built as a shared part (CRSP472); no screen uses it yet.
- **Used for:** the slots of one machine: busy and free, with the words.
- **Looks:** `■■□□ 2 of 4 busy`: one glyph per slot (busy, free, not ready), `aria-hidden`, then the words; a layout may draw the glyphs as bulbs, holes or cells.
- **Props:** `used`, `total`, `notReady`, `words`. Busy slots come first, then free, then not ready; a count is held between 0 and the total. Each glyph carries `data-slot` (`busy`, `free`, `not-ready`) for a layout to draw.
- **Layouts:** Mission, Sheet (inventory row "Slot row").
- **Source:** `packages/ui/src/components/SlotRow.tsx` (`SlotRow`, `slotStates`). Not wired into a screen yet.
- **Rules:** UX-58, UX-86, CORE-3.
- **Guard:** `packages/ui/src/components/SlotRow.test.tsx`.

## 104. Detail pane

- **Status:** built (CRSP471), not on a screen yet: the layout tasks place it.
- **Used for:** the facts and the one action of a selected job, machine or node, beside the view that selected it.
- **Looks:** a pane at the side from 1100 px, a sheet from the bottom below, full screen on a phone; Close and Escape close it; the view keeps its scroll.
- **Props:** `title`, `facts`, `action`, `onClose`, `always` (open beside at 1600 px and up).
- **Layouts:** inside StepBoard and PoolTree; Radar draws its own.
- **Source:** `packages/ui/src/components/DetailPane.tsx` (title, facts, action, content slot, Close and Escape), shared by 97 and 98.
- **Rules:** UX-49, UX-57, UX-107, CORE-4.
- **Guard:** none yet.

## 105. Text size choice

- **Status:** built (CRSP470).
- **Used for:** the Text size row of 96 Look settings (Settings, Look) in all 10 layouts. It replaces every text-size form the layouts draw today: the radio list (Terminal), the stepper and slider forms (Gate Board, Neon, Pixel) and the plain row of the others (D160).
- **Looks:** a row of seven buttons of equal size, 70 %, 80 %, 90 %, 100 %, 110 %, 120 % and 130 %. Each label is drawn at the size the text will become: the label's font size is the base size times 0.7 to 1.3, so the row reads as a ramp from small to large. 100 % is always the middle button, and the row is balanced around it. The chosen button is filled (the primary fill with its on-colour) and marked by `aria-checked`, not by colour alone. Under the row a sample line, `Sample: <machine> is running 8 jobs, 3 waiting.`, takes the chosen size at once.
- **Layout by width:** one centred row on wide views. On a phone (360 and 393 px) it wraps symmetric 3 + 1 + 3: three centred lines, `70 80 90`, then `100` alone in the middle, then `110 120 130`. The buttons keep their size on every width; the page never scrolls sideways (UX-107).
- **Reference markup and CSS** (the owner-approved prototype `textsize-d2.html`; the shared part uses tokens, not these pixel values, and the layout restyles it under its root class):

```html
<div class="row" role="radiogroup" aria-label="Text size">
  <button role="radio" aria-checked="false" style="--b:.7">70%</button>
  <button role="radio" aria-checked="false" style="--b:.8">80%</button>
  <button role="radio" aria-checked="false" style="--b:.9">90%</button>
  <button role="radio" aria-checked="true"  style="--b:1">100%</button>
  <button role="radio" aria-checked="false" style="--b:1.1">110%</button>
  <button role="radio" aria-checked="false" style="--b:1.2">120%</button>
  <button role="radio" aria-checked="false" style="--b:1.3">130%</button>
</div>
<p class="sample">Sample: <machine> is running 8 jobs, 3 waiting.</p>
```

```css
.row { display: flex; gap: 8px; justify-content: center; }
button {
  width: 78px; height: 52px;
  display: flex; align-items: center; justify-content: center;
  font-size: calc(14px * var(--b));
}
button[aria-checked="true"] { /* pressed = filled */ }
/* phone (360 and 393 px): three stacked .line rows, each centred like .row:
   .line [70, 80, 90]   .line [100]   .line [110, 120, 130] */
```

- **Props:** `value` (one of 70, 80, 90, 100, 110, 120, 130), `onChange(value)`, `label` (content words), `sample` (the sample line, with the machine name filled in). The steps come from `TEXT_SIZE_STEPS` in `@crsp/ui`, which grows from six steps (80 to 130) to seven (70 to 130).
- **States:** normal, hover, focus-visible (the focus ring, UX-17), chosen (filled, `aria-checked="true"`), saving (the choice applies at once and is saved at once; a failed save shows the Failure words and keeps the choice in the browser until it can be saved).
- **Keyboard and screen reader:** a radio group named Text size (`role="radiogroup"`, each button `role="radio"`); one tab stop on the chosen button (roving tabindex); Left and Up move to the smaller size, Right and Down to the larger, Home and End to 70 % and 130 %; Enter or Space chooses. Arrow keys move focus only; the size changes on Enter, Space or a click. Each button's name is its percent. The sample line is `aria-live="polite"` only when the choice changes.
- **Saved:** at once, in the per-user preference record on the server (`textSize`, D153, D154); applied before the first paint on the next load (`data-text-size`, `--ds-type-scale`). Signed out or with no record, the browser uses 100 % (D155).
- **Layouts:** all 16, inside 96 Look settings. A layout may restyle the buttons (border, fill shape, font) under its root class; it never changes the seven steps, the order, the 3 + 1 + 3 wrap or the keys (UX-105).
- **Source:** `packages/ui/src/components/TextSizeChoice.tsx`; `LookSettings.tsx` places it. The labels are drawn at the size of the current type scale times 0.7 to 1.3 (`calc(var(--ds-size-2) * n)`, UX-111).
- **Rules:** UX-109, UX-111, UX-107, UX-17, UX-57, UX-58, CORE-3, CORE-4, CORE-5.
- **Guard:** none yet; when built, a unit test (seven steps, 100 % in the middle, arrows and Enter, `aria-checked`), and the DOM layout checks at 360, 393 and 1300 px on Settings, Look (one row at 1300 px; three lines, 3 + 1 + 3, centred, at 360 and 393 px; equal button sizes).

## 106. Choice chips

- **Status:** proposed (CRSP518, owner request 02 Dec 2026 from the Mission Control add-machine pair), built in `packages/ui`; the owner approves this entry.
- **Used for:** one answer from a few short answers that sit side by side: the options of a wizard step (Which machine; Operating system of the machine: Linux, Windows, macOS; How the machine joins), and any one-choice list of 2 to 5 answers of one to four words with nothing else on the row. Every layout and screen can use it; it is not layout-local.
- **When not:** an answer that carries a detail, a description, a preview or its own field (component 13, Option with detail); 6 answers or more (component 13 rows or drop-down, UX-22); a setting saved at once (a switch, UX-22); several answers at once (check boxes, UX-12); a filter of a list (component 11).
- **Anatomy:** a small-caps label above the row (the field's name, `legend`), an optional help line under the label, the row of chips, an optional mistake line. Each chip is a bordered box holding a radio dot and the answer's words on one line.
- **Looks:** chips sit in one row with a gap (`--ds-space-2`) and wrap between chips, never inside one. A chip has a thin border (`--ds-border-thin`, `--ds-color-border`) and the shared control height (`--ds-control-height`, never under `--ds-target-min`). The label is small caps in the muted colour (`font-variant-caps: small-caps`, `--ds-color-text-muted`, `--ds-size-2`). No new colour token.
- **States:** default; hover (the border takes `--ds-color-text-muted`); focus (the focus ring of the radio inside the chip is drawn round the chip, `--ds-color-focus`, `--ds-focus-width`, `--ds-focus-offset`, UX-17); selected (the border is `--ds-border-medium` in the accent colour `--ds-color-primary`, the radio dot is filled and the answer is bold: three marks, never colour alone, UX-17); disabled (muted text, a dashed border, not pressable; the reason why is said in a help line under the row, named by the answer, UX-38); error (the mistake line in the Problem tone under the row and the chips' border in `--ds-color-problem`; `aria-invalid` on the group).
- **Keyboard and screen reader:** a real radio group: a `fieldset` named by its `legend`, one native `input type=radio` per chip, all with one `name`. Tab reaches the group once (the chosen chip, or the first one); Left/Up and Right/Down move to the previous or next chip and choose it, as native radios do; Space chooses the focused chip. The whole chip is the radio's `label`, so a click or tap anywhere on it chooses it. The help line is the group's `aria-describedby`.
- **Narrow screens:** at 360 and 393 px the chips wrap to as many rows as they need, each chip whole (UX-16, UX-107); the page never scrolls sideways.
- **Props:** `label`, `help`, `error`, `value`, `choices` (`{ value, label, disabledReason? }[]`), `onChange(value)`, `optional`, `changed`. Props only: a page passes data, never classes or `style=`.
- **Layouts:** a layout may restyle the chip under its root class (corners, font); it never changes the radio group, the keys or the three selected marks (UX-105).
- **Source:** `packages/ui/src/components/ChoiceChips.tsx` (`ChoiceChips`), `packages/ui/src/components.css` (`.ds-chips`, `.ds-chip`).
- **Rules:** CORE-1, CORE-2, CORE-3, CORE-4, CORE-6, UX-16, UX-17, UX-22, UX-38, UX-57, UX-100, UX-107.
- **Guard:** `packages/ui/src/components/ChoiceChips.test.tsx` (radio group, arrow keys, Space, selected marks, disabled, the wrap rule for narrow screens); the DOM layout checks at 360, 393 and 1300 px on the routes that use it.

## 107. Fact grid

- **Status:** proposed (CRSP518, owner request 02 Dec 2026 from the Mission Control Machine pair), built in `packages/ui`; the owner approves this entry.
- **Used for:** the key-value pane of a thing's own page: Facts, Service, Backends and Pool size on a Machine page, and the same panes on a Runner page and a Repository page. Every layout and screen can use it; it is not layout-local.
- **When not:** a list of many alike rows (a table, component 15); the summary of a wizard's Review or Done step (the facts list of component 8 keeps one fact to a line, so the person reads the review top to bottom); a single fact (a line of text).
- **Anatomy:** a description list (`dl`). Each fact is one box holding a small-caps label (`dt`) above its value (`dd`), with a thin accent bar at its left edge.
- **Looks:** two facts to a row on a wide pane, in two equal columns with a gap (`--ds-space-4` across, `--ds-space-3` down); the label is small caps in the muted colour (`font-variant-caps: small-caps`, `--ds-size-2`, `--ds-color-text-muted`) and the value is in the text colour at the body size; the bar is `--ds-border-medium` wide in the accent colour `--ds-color-primary`, with `--ds-space-3` between the bar and the words. A long value wraps inside its own box (UX-49). No new colour token.
- **States:** default; a value that is a link keeps the link look and focus ring of component 7 (UX-17); a value with a status word uses the shared Status part, so its tone and word are the status's own. The grid has no selected, hover or disabled state of its own: it is read, not used.
- **Keyboard and screen reader:** a `dl` with one `dt` and one `dd` per fact (each pair wrapped in a `div`, as HTML allows); the bar is drawn by CSS and is not read. A term help (component 66) takes the place of the plain label, as in component 8.
- **Narrow screens:** one fact to a row when the pane is narrow (container width under 30rem, which covers 360 and 393 px); the page never scrolls sideways (UX-16, UX-107).
- **Props:** `items` (`{ name, value, help? }[]`), the same shape as component 8 `Facts`, so a screen moves from one to the other without changing a word, a link or a value.
- **Layouts:** a layout may restyle the bar and the label under its root class; it keeps the `dl`, the order and the words (UX-105).
- **Source:** `packages/ui/src/components/FactGrid.tsx` (`FactGrid`), `packages/ui/src/components.css` (`.ds-fact-grid`).
- **Rules:** CORE-1, CORE-2, CORE-3, CORE-7, UX-10, UX-15, UX-16, UX-17, UX-49, UX-107.
- **Guard:** `packages/ui/src/components/FactGrid.test.tsx` (the list, the order, two columns and one column by container width); the DOM layout checks at 360, 393 and 1300 px on the Machine, Runner and Repository pages.

## 108. State strip

- **Status:** built (CRSP509).
- **Used for:** how a list splits by state, above the list, in a layout that asks for it (`StateStripContext`, `packages/ui/src/layouts/stateStrip.ts`). Mission Control asks for it, and Pool > Jobs passes the strip of its job rows to its list (`SearchTable` `summary`), as the approved prototype shows. Without the ask nothing is drawn.
- **Looks:** one row of blocks, each as wide as its share of the list and in the colour of its state, a thin gap between them; under it the legend: each state with its glyph, its word (the words of the list's own status, UX-58) and its count in bold, in the order each state first appears. Colour never stands alone: the legend says every block.
- **Screen reader:** the row of blocks is a picture (`role="img"`) named by the whole count ("48 jobs"); the legend is a list.
- **Tokens:** `--ds-color-done`, `--ds-color-needs-you`, `--ds-color-problem`, `--ds-color-note`, `--ds-color-text-muted`, `--ds-space-1`, `--ds-space-2`. No new token.
- **Source:** `packages/ui/src/components/StateStrip.tsx` (`StateStrip`, `stateTally`), `packages/ui/src/components.css` (`ds-state-strip`). A page passes data only.
- **Rules:** UX-58, CORE-1, CORE-3.
- **Guard:** `packages/ui/src/components/StateStrip.test.tsx`.

## 109. Row list

- **Status:** proposed (LOOK126, Part 4 port, prototype `ui6.tsx` `RowList`, pinned `d39fc0e8`); built in `packages/ui` by LOOK127; the owner approves this entry.
- **Used for:** the one list of rows that each open a page of their own: the groups of Settings (Pool, You, System, Advanced), More analytics, More setup and Advanced. Every layout and screen can use it.
- **When not:** rows that compare three or more facts (a table, component 15, UX-25); rows with a command of their own (component 114 Problem row); a row that only shows a fact (Fact grid, component 107).
- **Anatomy:** a stack of open rows with a tight gap. Each row has the name as its title, the value or one-line summary on its own line under it, and an end word (`Change` for a setting, `Open` for a page). The whole row is one press target; the end word is not a second button.
- **Looks:** the shared Open row look (component 7 link frame, UX-8 only buttons look like buttons: the row looks like a row, the end word like a link word). Title above, value under it, the end word at the right edge. A long value wraps inside the row (UX-49); no row is clipped.
- **States:** default, hover, focus (the focus ring of the row, UX-17), pressed. A row has no disabled state: a setting that cannot change is not listed.
- **Keyboard and screen reader:** the row is one link named by its title and value, Enter opens it, `j` and `k` move between rows (UX-57). The list is a list.
- **Narrow screens:** at 360 and 393 px the end word sits on the title line and the value wraps under it; touch target 44 px (UX-16).
- **Props:** `items` (`{ key, title, line, aside?, to }[]`), `openWord?` (the end word, `Open` at first; a setting passes `Change`). Props only. Words for each row are in content.md (Settings rows words, Analytics More rows words).
- **Source:** `packages/ui/src/components/RowList.tsx` (`RowList`), `components.css` (`.ds-row-list`), built on the open row (UX-72).
- **Rules:** CORE-1, CORE-2, CORE-4, UX-8, UX-16, UX-17, UX-49, UX-57, UX-114.
- **Guard:** `packages/ui/src/components/RowList.test.tsx` (title, value, end word, one target per row); the parity pairs of LOOK128.

## 110. Trend bars

- **Status:** proposed (LOOK126, prototype `ui6.tsx` `TrendBars`, `BAR_COUNT` 32); built in `packages/ui` by LOOK127; the owner approves this entry.
- **Used for:** a small trend of one number over the range in a row of a list: the run time of a repository on Analytics and Compare. It replaces a spark that grew or shrank with the range. Every layout can use it.
- **When not:** a chart with axes and values to read (Trend chart, component 52); a series of a few points (Sparkline, component 53).
- **Anatomy:** exactly 32 bars. A series with more values is averaged into 32 bars; a series with fewer repeats the nearest value, so the bar count never changes with the range (UX-113).
- **Looks:** the bars fill the full width of their row and have one fixed height (`--ds-space-5`); a gap of 2 px between them (`--ds-border-medium`); each bar's height is 20 to 100 percent of the row height by its value between the lowest and the highest bar (flat series: 60 percent). Tone `ok` draws `--ds-color-done`, tone `needs` draws `--ds-color-needs-you`. The tone never stands alone: the row next to the bars says the change in words (UX-58). No new token.
- **States:** a picture; no hover, focus or press state.
- **Keyboard and screen reader:** `role="img"` with a text equivalent that names the series and its first and last value (UX-17, UX-41): `{label}: from {first} to {last} seconds`.
- **Narrow screens:** the bars take the row width at 360, 393 and 1300 px; the height does not change (UX-16).
- **Props:** `label`, `values`, `tone?` (`ok` or `needs`), `unit?` (the word after the numbers in the text equivalent). A page passes data only; no `style=` (CORE-2). The shared part computes bar heights.
- **Source:** `packages/ui/src/components/TrendBars.tsx` (`TrendBars`, `resample`, `BAR_COUNT`), `components.css` (`.ds-trend-bars`).
- **Rules:** CORE-1, CORE-2, UX-17, UX-41, UX-58, UX-113.
- **Guard:** `packages/ui/src/components/TrendBars.test.tsx` (32 bars at 0, 1, 5, 14, 32, 90 and 500 values; full width and fixed height; text equivalent); the DOM layout checks at 360, 393 and 1300 px.

## 111. Range control

- **Status:** proposed (LOOK126, prototype `analytics6.tsx` `RangeBar`); built in `packages/ui` by LOOK127; the owner approves this entry.
- **Used for:** the one range of an area that shows numbers over time (UX-113): Analytics and its sub-pages.
- **When not:** a filter of a list (component 12 Segmented choices); a date range picked by the user (the date picker, UX-56).
- **Anatomy:** one row: a set of five segmented choices (`24 h`, `7 days`, `14 days`, `30 days`, `90 days`) and one line of help beside it that says what the range changes.
- **Looks:** the Segmented choices of component 12 without an All choice; the help line is muted text (`--ds-color-text-muted`) and wraps under the choices on a narrow screen. The chosen range is marked by weight, an underline and the pressed state, never colour alone (UX-17).
- **States:** default (14 days chosen at first); one is always chosen and pressing the chosen one keeps it; focus (UX-17). Pressing a choice changes the one shared range value at once; every number, sentence and chart of the area follows it in the same frame, and each says the range in words (`the last 14 days`).
- **Keyboard and screen reader:** a radio group named `Range for all of {area}`; arrows move and choose (as component 12).
- **Narrow screens:** the choices wrap whole (UX-16); the help line sits under them.
- **Props:** `label`, `note` (the help line), `value`, `onChange`, `options?` (`{ id, label, words }[]`; the five ranges at first). `RANGE_OPTIONS`, `DEFAULT_RANGE` and `rangeDays` are exported. The range value lives in one shared store of the area; a page never keeps its own.
- **Source:** `packages/ui/src/components/RangeControl.tsx` (`RangeControl`), `components.css` (`.ds-range`), built on Segmented choices.
- **Rules:** CORE-1, CORE-2, CORE-4, UX-13, UX-16, UX-17, UX-113.
- **Guard:** `packages/ui/src/components/RangeControl.test.tsx` (five choices, 14 days first, one shared value); the parity pairs of LOOK128 (every Analytics page follows the range).

## 112. Breadcrumbs (the frame's one trail)

- **Status:** proposed (LOOK126, prototype `ui6.tsx` `Crumbs`); built in `packages/ui` by LOOK127; amends component 2 (Top menu and breadcrumbs); the owner approves this entry.
- **Used for:** the one trail of every screen, drawn by the frame from `place` (UX-112, CRSP715): a setting, the audit log, a repository's page, a machine's page, an Analytics sub-page, Add a repository, Add a machine. A page never uses it itself.
- **When not:** the main areas (component 2 Top menu); the steps of a wizard (component 4).
- **Anatomy:** one line in a `nav` named `Where you are`: each parent as a link followed by `›`, then the page itself (current page, plain text). There is no Back link: the last parent of the trail is the way up (CRSP715).
- **Looks:** muted text at `--ds-size-1`, links in the link look of component 7; the line wraps at any point (`overflow-wrap: anywhere`) and never scrolls sideways (UX-16, UX-49). The screen has one trail and no Back link.
- **States:** default; link hover and focus (component 7); the current page carries `aria-current="page"`.
- **Keyboard and screen reader:** Tab reaches each link in order; the arrow and the dot are `aria-hidden`.
- **Narrow screens:** the Back link wraps under the trail; a touch target of 44 px for each link (UX-16).
- **Props:** `trail` (`{ to?, label }[]`). The frame passes it (`PlaceTrail`, `FrameCrumb` in `packages/ui/src/components/FrameCrumb.tsx`); a layout restyles the trail under its root class (UX-105). `back?` stays for old callers and is not used by the console.
- **Source:** `packages/ui/src/components/Shell.tsx` (`Breadcrumbs`), `components.css` (`.ds-breadcrumbs__back`).
- **Rules:** CORE-3, CORE-4, UX-3, UX-16, UX-17, UX-112.
- **Guard:** `packages/ui/src/components/Breadcrumbs.test.tsx` (trail links, current page); `packages/ui/src/layouts/oneBreadcrumb.test.tsx` (every layout draws one trail); `apps/controller-console/src/shell/oneBreadcrumb.test.tsx` (no page draws a trail or a Back to parent link); the parity pairs of LOOK128.

## 113. In-page confirmation

- **Status:** proposed (LOOK126, prototype `doctor6.tsx` `LeftoverPane`); built in `packages/ui` by LOOK127; amends the question card of component 9 for a bulk removal; the owner approves this entry.
- **Used for:** asking before a removal of many items, and showing the removal as it runs (UX-115): the leftover runner services and folders of an older install.
- **When not:** one item (component 9 question card); a destructive step that stops running jobs (UX-62, with the drain).
- **Anatomy:** a pane in the `needs` tone with the count in its title; one line that says what the items are and what removing them frees; the items grouped by machine, each with its state word and its name in code; a progress bar; a status line (`role="status"`); and Cancel and the danger button.
- **Looks:** the shared Pane with its Needs you edge, the lists in columns by machine (component 116, three columns on a wide screen), the Bar of component 16. The danger button is the one primary of the area and says the count (`Remove 22 items`, UX-4).
- **States:** `confirm` (items marked by their kind; Cancel and Remove pressable); `running` (each item queued, removing, removed; the bar shows `n of N removed`; Remove busy with `Removing n of N`; Cancel disabled). When the last item is removed the page closes the pane and a Done message says how many went. The state comes from one source (UX-19).
- **Keyboard and screen reader:** focus moves to Cancel when the pane opens (UX-35); the status line is read out as it changes; the bar has a text equivalent (UX-17).
- **Narrow screens:** the machine lists stack into one column at 360 and 393 px (UX-16).
- **Props:** `groups` (`{ name, items }[]`), `phase` (`confirm` or `running`), `done`, `words` (title, intro, buttons, progress and note; every word comes from content.md), `onConfirm`, `onCancel`.
- **Source:** `packages/ui/src/components/InlineConfirm.tsx` (`InlineConfirm`), `components.css`.
- **Rules:** CORE-4, CORE-5, UX-4, UX-7, UX-13, UX-19, UX-29, UX-35, UX-62, UX-115.
- **Guard:** `packages/ui/src/components/InlineConfirm.test.tsx` (the two phases, per-item words, busy and disabled while it runs).

## 114. Problem row

- **Status:** proposed (LOOK126, prototype `doctor6.tsx` `ProblemRow`); built in `packages/ui` by LOOK127; the owner approves this entry.
- **Used for:** one problem in Doctor and the problem lists that share its shape (Suggestions, Run elsewhere): a status word and title, one line of detail, what crsp will do, the button that does it and, folded, the way to do it by hand (UX-116).
- **When not:** a plain fact row (Fact grid, component 107); a row that only opens a page (component 109).
- **Anatomy:** the status word and the bold title; the detail line (muted); a line `Fix it: crsp will {action}.`; at the right the primary button `Fix it` (or the row's own verb) and an optional link; under them a folded `I'll do it myself` that holds the steps by operating system and the code to copy; for a problem crsp cannot fix, the same fold opens first and holds `I did this, check again`.
- **Looks:** rows separated by a thin divider (`--ds-color-divider`); the buttons sit at the end of the row and wrap under the text on a narrow screen; the fold is the shared Details part (UX-49).
- **States:** default; busy (the button says its busy word, for example `Starting Docker`, and cannot be pressed again, UX-13); done (the row leaves the list and its check turns green); blocked (the button disabled with its reason, UX-38).
- **Keyboard and screen reader:** the status word is read with the title (UX-58); the fold is a native `details`; the busy state is read out.
- **Narrow screens:** text first, buttons under it at full width, the primary on top (UX-71).
- **Props:** `kind`, `word`, `title`, `detail`, `extra?`, `fix?` (`{ label, busyLabel, onPress, busy }`), `action?` (a one-press opener such as the leftovers, `{ label, disabled?, onPress }`, shown instead of Fix it; it can be disabled while another confirmation is open), `link?`, `manual?` (the fold, or the open steps with `done` for `I did this, check again` when crsp cannot fix).
- **Source:** `packages/ui/src/components/ProblemRow.tsx` (`ProblemRow`), `components.css` (`.ds-problem`, `.ds-row`).
- **Rules:** CORE-4, CORE-5, CORE-6, UX-13, UX-38, UX-58, UX-116.
- **Guard:** `packages/ui/src/components/ProblemRow.test.tsx` (Fix it first, manual folded, manual first when crsp cannot fix, busy state).

## 115. Folded checks

- **Status:** proposed (LOOK126, prototype `doctor6.tsx`); built in `packages/ui` by LOOK127 as the fold of the manual steps; the owner approves this entry.
- **Used for:** the fold that holds what a person does by hand, per operating system (`FoldedChecksOs`: the system's name, then the steps in order): `I'll do it myself` under a problem (UX-116). Closed when crsp can fix the problem; open and first only when it cannot. The failing and passing checks list of Doctor's Checks pane (failing shown, passing folded under `{n} checks pass`) is drawn with the native Details part (UX-49) and the status words of UX-58; it has no part of its own.
- **When not:** a list where every row matters (a table or rows).
- **Anatomy:** one summary line that opens the fold; inside, one block per operating system: its name in bold, then an ordered list of steps with the exact values to copy.
- **Looks:** the shared Details look (`ds-details`); the fold is closed at first, except when crsp cannot fix the problem.
- **States:** closed, open.
- **Keyboard and screen reader:** native `details`.
- **Narrow screens:** steps wrap; no sideways scroll (UX-49).
- **Props:** `FoldedChecks`: `summary`, `open?`, children. `FoldedChecksOs`: `os`, `steps`. The part never invents a word: the steps come from content.md.
- **Source:** `packages/ui/src/components/FoldedChecks.tsx`, `components.css` (`.ds-folded-checks`).
- **Rules:** CORE-3, CORE-5, CORE-6, UX-13, UX-49, UX-58, UX-116.
- **Guard:** `packages/ui/src/components/FoldedChecks.test.tsx` (closed and open, one block per system).

## 116. Pane columns

- **Status:** proposed (LOOK126, prototype `p-two` and `p-three`); built in `packages/ui` by LOOK127; amends component 72 (Card grid); the owner approves this entry.
- **Used for:** two or three panes side by side that each hold their own list: the Settings groups, the three Analytics questions, Repositories and Machines on Setup, Doctor's leftover lists.
- **When not:** equal cards of one kind (component 72 Card grid); a form (component 43).
- **Anatomy:** a grid of panes; side by side they are the card gap apart, one above the other (a phone, or a wrapped row) they are a section gap apart (`--ds-space-6`, UX-10); `columns` 2 or 3 says how many fit at most.
- **Looks:** columns as wide as 420 px (two) or 280 px (three) at least, otherwise they stack; panes at the top of the row (`align-items: start`, not stretched), so a short pane does not grow to the height of a long one (this is the difference from component 72); a pane never makes its column wider than its share, and its body does not scroll sideways (UX-49).
- **States:** a layout only; no state of its own.
- **Narrow screens:** one column at 360 and 393 px; the order of the panes is the reading order (UX-14).
- **Props:** `columns` (2 or 3), children (panes).
- **Source:** `packages/ui/src/components/PaneColumns.tsx` (`PaneColumns`), `components.css` (`.ds-pane-columns`).
- **Rules:** CORE-2, CORE-7, UX-10, UX-14, UX-15, UX-16, UX-49, UX-81.
- **Guard:** `packages/ui/src/components/PaneColumns.test.tsx`; the DOM layout check of the parts at 360, 393 and 1300 px under all 16 layout root classes (run once in LOOK127: no sideways scroll, no part outside the page, 32 bars of full row width at 0 to 500 values) and on the routes that use it.

## 117. Help flow, answer and list

- **Status:** proposed (LOOK132, prototype `help6.tsx`: `Flow`, the `details` of How do I… and the `p-plain` lists); built in `packages/ui` by LOOK132; the owner approves this entry.
- **Used for:** the four tabs of Help: `HelpFlow` is a short flow of boxes with an arrow between them (a title and one line in each; the box where a job runs is `end`, a box where it may wait is `stop`); `HelpAnswer` is one answer as a fold (the question, then steps, a copyable value and a line); `HelpList` is a plain list of short lines, each with its word in bold, in one column or in columns (the glossary).
- **When not:** a flow with more than about six boxes, or a flow that is a task to do (a wizard, component 4); a list where every row matters (component 109).
- **Anatomy:** boxes in a row that wraps, each at least 9 em wide, an arrow before the title of every box but the first; a fold with its summary; list lines with a small gap.
- **Looks:** the box edge is the border colour; `end` has the done colour and `stop` the needs-you colour, never by colour alone: the box text says the same (UX-58). The fold is the shared Details look (`ds-details`, UX-49).
- **States:** the fold is closed or open; nothing else.
- **Keyboard and screen reader:** the flow is a list with one item for each box (the arrows are hidden); the fold is a native `details`.
- **Narrow screens:** boxes wrap, the arrow stays with the box it leads to; long words break; no sideways scroll (UX-49).
- **Props:** `HelpFlow`: `label`, `boxes` (`title`, `text`, `end?`, `stop?`). `HelpAnswer`: `question`, `open?`, children. `HelpList`: `items` (`lead?`, `text`), `label?`, `columns?`. The parts never invent a word: the words come from content.md, Help words, Part 4.
- **Source:** `packages/ui/src/components/Help.tsx`, `components.css` (`.ds-helpflow`, `.ds-helpanswer`, `.ds-helplist`).
- **Rules:** CORE-3, CORE-5, CORE-6, UX-10, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/Help.test.tsx`; the DOM layout check of Help at 360, 393 and 1300 px (`e2e/tests/web-console/help.spec.ts`).

## 118. Freshness line

- **Status:** proposed (LOOK149, prototype `parts.tsx` `Freshness`); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the one line that says how fresh a live screen is and who told crsp: the time of the last change, from the runner at once (GitHub confirms in a few seconds) or confirmed by GitHub.
- **When not:** the live mark of the frame (component 19); a time that is not a change of live data (component 68).
- **Anatomy:** a small dot, then `Live. Last change {time}, {source}.`.
- **Looks:** muted small text; the dot has the done colour and is hidden from a screen reader (the word `Live` says it, CORE-5).
- **States:** `runner` (from the runner), `github` (confirmed by GitHub).
- **Keyboard and screen reader:** a polite live region, so a change of source is read once and does not interrupt.
- **Narrow screens:** the sentence wraps; no sideways scroll (UX-49).
- **Props:** `at` (the time, already written by the page's date part), `by` (`runner` or `github`).
- **Source:** `packages/ui/src/components/Freshness.tsx`, `components.css` (`.ds-fresh`).
- **Rules:** CORE-3, CORE-5, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/Freshness.test.tsx`.

## 119. State word, job row and run block

- **Status:** proposed (LOOK149, prototype `parts.tsx` StateWord, JobRow, RunBlock); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the same job on Now, Run and Machine (CORE-1): `StateWord` is the state as a status word; `JobRow` is one job (state, name as a link, the line that says where it is, the queue line while it waits, where it runs, the time); `RunBlock` heads a run's jobs with its title as a link and one meta line.
- **When not:** a table of many runs to sort and filter (component 7); a job with its steps (component 121).
- **Anatomy:** a run block is a state word and the title, the meta line, then a list of job rows; a job row is four columns (state, name and lines, where, time).
- **Looks:** the name is semibold; a failed job's line has the problem colour and always says `Failed at step n of m` too (CORE-5); where and time are small and muted, the time right-aligned with tabular digits.
- **States:** the six job states `waiting`, `running`, `passed`, `failed`, `skipped`, `cancelled` and `upcoming`, each with its status kind.
- **Keyboard and screen reader:** the name and the title are links; the run block is a labelled region named by the title.
- **Narrow screens:** under 720 px a job row is three columns (state, name and lines, time) with the place on a second line; long words break (UX-49).
- **Props:** `StateWord`: `state`. `JobRow`: `job` (`state`, `name`, `to`, `inRun?`, `line`, `queue?`, `where?`, `time?`). `JobList`: `jobs`. `RunBlock`: `run` (`state`, `title`, `to`, `meta`, `jobs`). The page writes the words from its data; the part adds none.
- **Source:** `packages/ui/src/components/Jobs.tsx`, `components.css` (`.ds-run`, `.ds-job`)
- **Rules:** CORE-1, CORE-3, CORE-5, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/Jobs.test.tsx`; `GalleryParts.test.tsx`

## 120. Header parts: needs count, update line, service banner

- **Status:** proposed (LOOK149, prototype `ui6.tsx` HeaderNeeds, HeaderUpdate, ServiceBanner); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the frame's three header facts: `HeaderNeedsCount` (`Needs you n` as a link to Doctor, nothing at zero), `HeaderUpdate` (the version that is ready and when it installs, or `up to date`, with the link to Updates), `ServiceBanner` (a runner service did not start on a machine, with a busy `Start it`).
- **When not:** a message that is not about the frame (component 12).
- **Anatomy:** a count link; one sentence and a link; a problem message with one button in the app-wide banner slot (UX-27).
- **Looks:** the count is the Needs-you count form (component 100); the banner is the shared Message in the problem tone.
- **States:** `ServiceBanner`: `down`, `starting` (button busy, says `Starting`), `up` (nothing).
- **Keyboard and screen reader:** the banner is an alert; the button is a native button that says when it is busy.
- **Narrow screens:** the banner text wraps; the button stays under the words.
- **Props:** `HeaderNeedsCount`: `count`, `to?`. `HeaderUpdate`: `ready`, `version`, `installs?`, `to?`. `ServiceBanner`: `service`, `machine`, `runners`, `onStart`.
- **Source:** `packages/ui/src/components/HeaderParts.tsx`
- **Rules:** CORE-2, CORE-3, CORE-5, UX-6, UX-27.
- **Guard:** `packages/ui/src/components/HeaderParts.test.tsx`

## 121. Step list

- **Status:** proposed (LOOK149, prototype `screens.tsx` StepList); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the steps of a job as a glyph list with times: passed steps fold into one line, the running or failed step is open with its last lines, the next three show and the rest are counted; a job that passed folds whole under `All n steps passed`.
- **When not:** a step with a full log (component 123).
- **Anatomy:** one row for each step: glyph, number, name, time; a fold for the passed steps; the last lines of the open step; one line that counts the steps left.
- **Looks:** a failed step has the problem colour and weight, a running glyph the primary colour, a passed glyph the done colour, a pending step is inactive; an error line of the log is bold in the problem colour. The state is also in the glyph and the time word (`skipped`) (CORE-5).
- **States:** `pending`, `running`, `passed`, `failed`, `skipped`, `cancelled`.
- **Keyboard and screen reader:** the glyph is hidden from a screen reader; the fold is a native `details` (UX-49); the log has the label `Last lines of {step}`.
- **Narrow screens:** names wrap; the log wraps; no sideways scroll.
- **Props:** `steps` (`n`, `name`, `state`, `secs`, `log?`), `after?`.
- **Source:** `packages/ui/src/components/StepList.tsx`, `components.css` (`.ds-step`)
- **Rules:** CORE-1, CORE-3, CORE-5, UX-49.
- **Guard:** `packages/ui/src/components/StepList.test.tsx`

## 122. Markdown lite

- **Status:** proposed (LOOK149, prototype `runs7.tsx` Summary); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the job summary a workflow writes: `### ` headings, `- ` list items and plain lines, drawn as text nodes only.
- **When not:** any other markup: no links, images, bold or HTML are read (a summary can never inject a tag).
- **Anatomy:** a heading, a list for each run of items, a paragraph for each other line.
- **Looks:** the shared text look; the list is indented by the large space.
- **States:** none.
- **Keyboard and screen reader:** headings and lists are native elements.
- **Narrow screens:** lines wrap anywhere.
- **Props:** `text`.
- **Source:** `packages/ui/src/components/MarkdownLite.tsx`, `components.css` (`.ds-md`)
- **Rules:** CORE-3, UX-49.
- **Guard:** `packages/ui/src/components/MarkdownLite.test.tsx` (never markup from the text)

## 123. Log viewer

- **Status:** proposed (LOOK149, prototype `runs7.tsx` LogViewer, StepLog; amends component 18 (code lines)); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the log of one job on the job page: the steps as folds, each with its lines; line numbers that are links; one search over every step (`Mark matches` or `Only matching lines`) with the count in words; the failed or running step open at first with its first error line in view; error lines bold in the problem colour and warning lines in the needs-you colour (the line kind is also a data attribute for a screen reader, CORE-5); download progress and runner notes folded into one line with `Show all`; long lines wrapped, or scrolled when `Wrap long lines` is off; set-up and clean-up steps folded under one line; a live step that follows its newest line until the person scrolls up (`Jump to the latest line`).
- **When not:** a short output (component 121); a file to download (component 5).
- **Anatomy:** a pane `Steps and log` with a search bar, the search mode, a count line, two check rows, the step folds and the set-up fold.
- **Looks:** mono-spaced lines on the page colour inside a border; a matched line has the selection colour, the linked line a focus outline.
- **States:** closed or open for each step; searching opens the steps that match; live (following, paused with the count of new lines); no match.
- **Keyboard and screen reader:** a line number is a link named `Link to line n of step m`; the count line is polite; each log has the label `Log of step {name}`; the folds are native `details`.
- **Narrow screens:** lines wrap by default; with wrapping off the log scrolls sideways inside its own box, never the page (UX-49); the toolbar wraps.
- **Props:** `steps` (`n`, `name`, `state`, `secs`, `quiet?`, `lines`: `text`, `kind`), `target?` (`step:line`), `lineHref?`, `title?`. The page streams more lines of the running step by passing a longer list.
- **Source:** `packages/ui/src/components/LogViewer.tsx`, `components.css` (`.ds-log`, `.ds-logstep`)
- **Rules:** CORE-1, CORE-3, CORE-5, CORE-7, UX-49.
- **Guard:** `packages/ui/src/components/LogViewer.test.tsx`

## 124. Manual steps

- **Status:** proposed (LOOK149, prototype `doctor6.tsx` DockerSteps; component 114 gains `fix.does` and `fix.disabled`, an `actions` slot and a `below` slot); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the steps a person does by hand, per system, inside the `I'll do it myself` fold of a problem row (component 114): a choice of Windows, macOS or Linux that starts on the machine's own system, the numbered steps and the line to copy.
- **When not:** steps that are the same on every system (component 75).
- **Anatomy:** the system choice, the numbered steps (component 75), the code block (component 15).
- **Looks:** the shared segmented choice, steps and code block; nothing of its own.
- **States:** one system chosen at all times; a system with no steps is not offered; a system with no line shows no code block.
- **Keyboard and screen reader:** the choice is a group of buttons that say which is pressed; the steps are an ordered list named by the title.
- **Narrow screens:** the steps and the line wrap; no sideways scroll.
- **Props:** `title`, `body` (`windows`, `macos`, `linux`: `steps`, `code?`), `defaultOs?`, `codeLabel?`.
- **Source:** `packages/ui/src/components/ManualSteps.tsx`
- **Rules:** CORE-3, CORE-5, UX-49, UX-116.
- **Guard:** `packages/ui/src/components/ManualSteps.test.tsx`

## 125. Trend row

- **Status:** proposed (LOOK149, prototype `analytics6.tsx` p-trend); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** one thing that moved over the range, in the `Slower?` pane: its name (a link when it has a page), a status word that says how (`12% slower`), one detail line and its 32-bar trend (component 110).
- **When not:** a table where every number matters (component 7).
- **Anatomy:** name and status on one line, the detail, the bars at the full row width.
- **Looks:** the status word is a status (CORE-5); the bars take the done or the needs-you colour.
- **States:** `ok`, `needs` tone.
- **Keyboard and screen reader:** the bars are an image named by the label with the first and last value.
- **Narrow screens:** the name wraps and the status stays on its line; the bars fill the row at 360 px.
- **Props:** `TrendRow`: `row` (`name`, `to?`, `status`, `detail?`, `label`, `values`, `tone?`, `unit?`). `TrendRows`: `rows`, `label?`.
- **Source:** `packages/ui/src/components/TrendRow.tsx`, `components.css` (`.ds-trend-row`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/RowParts.test.tsx`

## 126. Question panes

- **Status:** proposed (LOOK149, prototype `analytics6.tsx` p-three); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the three questions of Analytics (`Slower?`, `Waiting why?`, `Runner or code?`): three panes in three columns that stack on a phone.
- **When not:** two or four panes (component 116 alone).
- **Anatomy:** pane columns with `columns` 3 and one pane for each question with its count.
- **Looks:** all of component 116 and component 8.
- **States:** a layout only.
- **Keyboard and screen reader:** the panes are regions with a heading.
- **Narrow screens:** one column at 360 and 393 px; the order is the reading order (UX-14).
- **Props:** `panes` (`title`, `count?`, children).
- **Source:** `packages/ui/src/components/QuestionPanes.tsx`
- **Rules:** CORE-2, CORE-7, UX-10, UX-14.
- **Guard:** `packages/ui/src/components/RowParts.test.tsx`

## 127. Status row, progress list and code diff

- **Status:** proposed (LOOK149, prototype `setup6.tsx`, `setup8.tsx`); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** the setup lists: `StatusRow` is one line (status word, bold title, detail, actions on the right); `ProgressList` is the steps of a join or a pull request as `done`, `now` and `next`; `CodeDiff` is one line that changes, before and after (the runs-on line).
- **When not:** a problem with a fix (component 114); a job in a running wizard (component 4).
- **Anatomy:** a row with its words and its actions; a list of steps; a figure with the file and two lines.
- **Looks:** the row is the shared row look (`ds-row`); the diff has the removed line in the problem colour and the added line in the done colour, with `-` and `+` marks and the words `removed` and `added` for a screen reader (CORE-5).
- **States:** progress: done, now, next.
- **Keyboard and screen reader:** the progress list is polite; the diff is a figure named by its label.
- **Narrow screens:** actions wrap under the words; diff lines wrap.
- **Props:** `StatusRow`: `kind`, `word`, `title`, `detail?`, `actions?`. `StatusRows`: children, `label?`. `ProgressList`: `steps`, `at`, `label?`. `CodeDiff`: `label`, `file?`, `line?`, `before`, `after`.
- **Source:** `packages/ui/src/components/StatusRow.tsx`, `components.css` (`.ds-statusrow`, `.ds-progresslist`, `.ds-codediff`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-58.
- **Guard:** `packages/ui/src/components/RowParts.test.tsx`

## 128. Meter row

- **Status:** proposed (LOOK149, prototype `p-meters`); built in `packages/ui` by LOOK149; the owner approves this entry.
- **Used for:** up to three meters of one thing side by side (Memory, CPU, Runners of a machine; the outcomes of a window of jobs); each is the meter of component 79 with its words.
- **When not:** one meter (component 79).
- **Anatomy:** a grid of meters, each at least 15 em wide.
- **Looks:** component 79; `noLevels` turns the amber and red off for a count.
- **States:** as the meter.
- **Keyboard and screen reader:** each is a meter with a label and a value text.
- **Narrow screens:** one column on a phone.
- **Props:** `meters` (`key`, `label`, `value`, `max?`, `text`, `budget?`, `noLevels?`).
- **Source:** `packages/ui/src/components/MeterRow.tsx`, `components.css` (`.ds-meter-row`)
- **Rules:** CORE-3, CORE-5, UX-49.
- **Guard:** `packages/ui/src/components/RowParts.test.tsx`

### Amended and covered by the parts of LOOK149

- **Component 107 (Fact grid):** `unknownOn` (the system's name) and the value `*` draw the footnote `* Unknown on {system}: {system} does not report it to crsp.` (`FACT_UNKNOWN`; `FactGrid.test.tsx`).
- **Component 114 (Problem row):** `fix.does` writes `Fix it: crsp will {action}.`; `fix.disabled` and `busy` stop a second press; the `actions` slot holds more buttons; the `below` slot holds a confirmation or a details fold; the fold is open only when crsp offers nothing (`ProblemRow.test.tsx`).
- **Component 111 (Range control)** already is the range bar of Analytics (24 h, 7, 14, 30, 90 days, 14 by default); no second part. Components 110 (trend bars), 113 (in-page confirmation), 115 (folded checks) and 116 (pane columns) are used as they are.

# Components 129 to 135 (CRSP724)

## 129. Row timeline

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** the one timeline of rows on a clock: runs on a clock, the jobs of a run, the steps of a job. A row has a wait segment (hatched), a bar, a forecast bracket and a now line; a row opens a detail or is picked. Supersedes 50 (Waterfall) and 77 (Slot timeline) on the CRSP, Pool and Setup pages; those stay for Analytics.
- **Anatomy and looks:** rows on one shared time axis; the label on the left, the bar on the clock; the detail of an opened row sits under it (component 135). A row that opens something is at least the touch target high (UX-16; CRSP738), and a Job log step head (130) is the same height.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5). A line's name starts with what it shows, its label and its time, then its words (`test-1 4 min 30 s. test-1: passed, queued 09:00, …`), so the spoken name holds the visible text (WCAG 2.5.3; CRSP738); the hover text is the words.
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `label`, `groups` (`TLGroup` of `TLItem`), `from?`, `to?`, `now?`, `tick`, `emptyText`, `legend?`, `dense?`; `lanesToGroups` turns slot lanes into groups.
- **Source:** `packages/ui/src/components/RowTimeline.tsx`, `components.css` (`.ds-row-timeline`, `.ds-mrt`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

## 130. Job log

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** the log of a job as GitHub shows it: a header (job, result, duration), a row per step, lines with anchor numbers, `##[group]` sections, command, error and warning lines, a search with hits, a timestamps switch, Follow, Expand all. Supersedes 123 (Log viewer) on the run and job pages.
- **Anatomy and looks:** steps open to their lines; a failed step opens at its error line; a running step tails live and Follow scrolls the page, never an inner box. A step marked `loaded: false` is fetched when it opens (`onOpenStep`, `loadingText`): the controller serves one step per call.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5).
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `jobId`, `name`, `kind`, `stateWord`, `sub`, `steps` (`JobLogStepData`: `n`, `name`, `kind`, `stateWord`, `time`, `items`, `lineCount`, `errorNo?`, `loaded?`, `loading?`), `emptyText`, `search?`, `searchHits?`, `highlight?`, `focus?`, `pageLink?`, `onOpenStep?`, `loadingText?`.
- **Source:** `packages/ui/src/components/JobLog.tsx`, `components.css` (`.ds-job-log`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

## 131. Filter bar

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** the one compact row of filters of every list page: search, each filter as a name beside a box or as chips (three answers or fewer), "2 filters on" with Clear, the count. `useQueryFilters` keeps the values in the address.
- **Anatomy and looks:** one control row high on a wide screen; wraps at 360 and 393 px. The box is the shared `SelectField` in its `compact` form. A bar with more than three filters keeps the first three in the row and folds the rest behind one button, "More filters" (with " · n" when n of the folded filters are set); it opens the folded filters on a row of their own under the toolbar and closes again. The search, the "n filters on" and Clear, the page's `extra` (Select all N and Clear) and the count stay in the one row (CRSP742, D369). A page passes `fold={false}` to keep every filter in the row on a wide screen with no "More filters" (Pool Runs and Jobs lists, CRSP770, owner 08 Dec 2026); the phone still folds the bar behind "Filters".
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5). The fold button has `aria-expanded` and `aria-controls`; the folded filters are not drawn while it is closed and come next in the Tab order when it is open, so Tab reaches every filter.
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `label`, `filters` (`FilterDef`: `id`, `label`, `value`, `options`, `allLabel?`, `kind?`; the filters after the third fold, `FILTERS_IN_ROW`), `onChange`, `search?` (`value`, `onChange`, `label`, `placeholder?`, `autoFocus?`: focus starts in the box, as component 67 says for a list whose first act is to search; Jobs history uses it), `count?`, `extra?`, `fold?` (default true).
- **Source:** `packages/ui/src/components/FilterBar.tsx`, `components.css` (`.ds-filter-bar`, `.ds-filter`, `.ds-filter-bar__folded`)
- **Rules:** CORE-3, CORE-5, UX-7, UX-12, UX-16, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`, `packages/ui/src/components/FilterBar.test.tsx`

## 132. Expand all

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** one control that opens or closes every fold of a list (steps, groups, rows). `useFold` keeps the open keys.
- **Anatomy and looks:** a link-weight button "Expand all" / "Collapse all", disabled when nothing can change.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5).
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `allOpen`, `allClosed`, `onExpand`, `onCollapse`, `what?`; `useFold(keys, initial?)`.
- **Source:** `packages/ui/src/components/ExpandAll.tsx`
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

## 133. Setting row

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** a setting that has a pool default (runner, machine, repository pages): the field on the left, the pool default and, only when the value differs, "Use the default" on the right (LOOK330: a value at its default adds no "Same as default" line).
- **Anatomy and looks:** `SettingRows` lays rows in columns that fill the pane.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5).
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `control`, `name`, `defaultText`, `same`, `onUseDefault`, `scope?`, `locked?`, `toggle?` (LOOK445: a switch is its own way back, so its row is the plain field, with no pool default and no Use the default button).
- **Source:** `packages/ui/src/components/SettingRow.tsx`, `components.css` (`.ds-setting-row`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

## 134. Percent meter

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** a percentage with an inline five-cell bar, in a table cell or an overview line (CPU, Memory, Disk). Replaces the app-drawn bar.
- **Anatomy and looks:** the number and five cells; amber and red levels as the meter (79); the word carries the state.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5).
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `label`, `value`, `warnAt?`.
- **Source:** `packages/ui/src/components/PercentMeter.tsx`, the shared meter (79)
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

## 135. Row detail

- **Status:** proposed (CRSP724, ported from the review prototype, LOOK211); built in `packages/ui`; the owner approves this entry.
- **Used for:** the layout of the detail under an opened table row: the facts first, then the timeline, with a gap, on the page surface (not the selection fill).
- **Anatomy and looks:** a grid of one column; a nested table keeps its own look.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** every control is a real button or link with a name; state is never colour alone (CORE-5).
- **Narrow screens:** wraps or stacks under 600 px; no sideways scroll of the page (UX-49).
- **Props:** `children`.
- **Source:** `packages/ui/src/components/RowDetail.tsx`, `components.css` (`.ds-row-detail`)
- **Rules:** CORE-3, CORE-5, UX-49, UX-72.
- **Guard:** `packages/ui/src/components/Look211.test.tsx`

### Amended and superseded by CRSP724

- **Status glyph:** `iconOnly` draws the glyph alone; the word is its label and tooltip.
- **Component 15 (Tables and list rows):** `found` (a set of row keys) is the fourth row state, a search hit, beside cursor, ticked and open; a column may be `wrap` and a free-text cell longer than 24 characters wraps by itself.
- **Component 107 (Fact grid):** `dense` fills the row with as many facts as fit (about 11 rem each) with tight gaps.
- **Component 72 (Card grid):** `columns` 2, 3 or `split` (main and a narrower side) besides 1 and 4; one column under 1100 px.
- **Component 58 (Stat tile):** `StatReadout` draws a row of tiles as the Radar readout; the unit has its own spacing.
- **Top menu:** an area is current at any of its pages (`areaHere`), so Pool is current on Runs and Jobs although it opens on Repositories.
- **Component 110 (Trend bars):** `TREND_BARS` is the prototype's name of `BAR_COUNT`.
- **Type scale tokens:** `--ds-size-row`, `--ds-size-code`, `--ds-size-caption`, `--ds-row-block` (tokens.md).
- **Superseded on CRSP, Pool and Setup pages, kept for Analytics and Settings:** 50 Waterfall, 77 Slot timeline, 119 State word, job row and run block, 121 Step list, 123 Log viewer (replaced by 129, 130).
- **Text link:** `external` makes the link open an address on another site (GitHub) in a new tab, with the mark ↗ and the words "(opens in a new tab)" for a screen reader.
- **Chips (component 12):** `ChipsMulti` takes several choices at once (the runs on a timeline): a chip is pressed while its value is in `values`; the first chip, with `allLabel`, presses all or none.

## 136. More section

- **Status:** proposed (CRSP724); built in `packages/ui`; the owner approves this entry.
- **Used for:** the one collapsed "More" section at the end of a CRSP, Pool or Setup page. It holds the features the new layout has no place for, so nothing shipped is lost.
- **Anatomy and looks:** a Disclosure (`details` and its summary) whose body is the named region; closed by default. The fold is the outer element, so a closed More section is a fold of the page like any Disclosure, not a page section outside a pane (Look Option B; CRSP738).
- **States:** closed, open. The page passes the content and draws loading, empty and failed around it.
- **Keyboard and screen reader:** the summary is a real button; the region it opens is named "More" (CORE-5). The panes in the open body keep the page's section gap (`--ds-space-6`) between them (CRSP738, UX-69).

## 137. Docs layout

- **Status:** proposed (LOOK214, prototype Help as a documentation site; ported to the console by CRSP740, owner decision 07 Dec 2026), built in `packages/ui`; the owner approves this entry. (The prototype branch numbered it 109; 109 is the row list here.)
- **Used for:** a page that holds many topics to read, each at its own address: Help. A tree of topics with a search box at the left, one topic in the middle, Previous and Next under it. A page may also pass the topic's own headings; they then show as On this page at the right from 1300 px. Help passes none, so its topic takes the full width.
- **When not:** a short list of pages with a numbered menu (component 76, Side menu); a search over a flat list of results (component 38, Search list); a marketing site (component 91, Doc search).
- **Anatomy:** a search box (the shared search bar) over groups of topic links (a small-caps group title, then the links); the topic (the page's header, then the text in the prose style of component 90); Previous and Next links, each with its small-caps word above the topic's name. With a list of headings: On this page (a small-caps title and a list of anchor links); the aside exists only then.
- **Looks:** the links are those of component 76 (`.ds-sidemenu__link`). The tree is 16 rem wide; the gaps are `--ds-space-4` and `--ds-space-5`. A rule (`--ds-border-thin`, `--ds-color-divider`) stands over Previous and Next. The three-column grid at 1300 px applies only when the aside exists (`.ds-docs:has(> .ds-docs__aside)`). No new token.
- **States:** the open topic is marked with `aria-current="page"`; the search box filters as you type and says *Nothing matches* when it finds nothing; hover, focus and visited links take tokens in every state (UX-85).
- **Keyboard and screen reader:** the tree is a `nav` named by the site; each group is a section named by its title; the links are a list. Typing filters the tree (title and keywords, every word must match); Enter opens the first topic, clears the box and closes the tree on a phone. A new topic starts at its top; an address with a heading scrolls to it.
- **Narrow screens:** under 900 px the tree is behind a Topics button (`aria-expanded`, `aria-controls`). From 900 px the tree is always shown at the left. At 360 and 393 px the page never scrolls sideways (UX-16, UX-107).
- **Props:** `label`, `groups` (`{ title, items: { to, label, keywords? }[] }[]`), `searchLabel`, `words`, `header`, `onThisPage` (optional), `prev`, `next`, children. Props only: a page passes data, never classes or `style=`.
- **Source:** `packages/ui/src/components/DocsLayout.tsx` (`DocsLayout`, `filterDocs`), `packages/ui/src/components.css` (`.ds-docs`).
- **Rules:** CORE-1, CORE-2, CORE-3, CORE-4, CORE-6, UX-16, UX-17, UX-31, UX-85, UX-107.
- **Guard:** `packages/ui/src/components/DocsLayout.test.tsx` (the groups, the open topic, filter by title and keyword, Enter, Previous and Next, the Topics button, no aside without a list); the DOM layout checks at 360, 393 and 1300 px on `/help/*`.

## 138. Card lines

- **Status:** proposed (CRSP767, ported from the review prototype `overview205.tsx`, owner 08 Dec 2026 10:14); built in `packages/ui`; the owner approves this entry.
- **Used for:** the insides of an overview card (component 72 card grid, CRSP overview): one inline line per fact, as the review build draws it. `CountLine` holds the key numbers (`5 running · 1 failing · 1 waiting`), `QuietLine` one short sentence, `InlineFacts` named rows with a part on the same line (`Passed, last 24 h ▮▮▮▮▯ 76%`), `StateLines` rows of a state word and a link (`▶ running  Fix cache key · CI #777 · moobable`), `UnitBlocks` one block per thing (a machine: name and state, slots on the right, then the CPU, Memory and Disk meters inline).
- **When not:** the facts of a thing's own page (component 107, Fact grid, with its small-caps label and rule); a list that opens screens (component 15, Table).
- **Anatomy and looks:** the numbers of a count line are bold in the text colour at `--ds-size-3`, the words muted at `--ds-size-1`; named rows are a two-column grid (the name muted, the part beside it), no small caps and no rule; state lines are a two-column grid with a 7.5 em state column, no bullets and no rules; unit blocks have a thin divider rule (`--ds-border-thin`, `--ds-color-divider`) between blocks. No new token.
- **States:** as the words and data the page passes; loading, empty and failed are drawn by the page around it (components 19).
- **Keyboard and screen reader:** state lines and unit blocks are lists named by `label`; named rows are a description list; the state is a word, never colour alone (CORE-5).
- **Narrow screens:** a link wraps under itself in its column; a unit block's meters wrap; no sideways scroll of the page at 360 and 393 px (UX-16, UX-49).
- **Props:** `CountLine` `items` (`{ count, word, tone? }[]`); `QuietLine` children; `InlineFacts` `items` (`{ name, value }[]`); `StateLines` `label`, `items` (`{ key, state, body }[]`); `UnitBlocks` `label`, `items` (`{ key, head, aside?, line? }[]`). Props only: a page passes data, never classes or `style=`.
- **Source:** `packages/ui/src/components/CardLines.tsx`, `packages/ui/src/components.css` (`.ds-count-line`, `.ds-quiet-line`, `.ds-inline-facts`, `.ds-state-lines`, `.ds-unit-blocks`).
- **Rules:** CORE-2, CORE-3, CORE-5, UX-16, UX-49, UX-86.
- **Guard:** `packages/ui/src/components/CardLines.test.tsx`; the DOM layout checks at 360, 393 and 1300 px on `/`.

### Amended by CRSP767

- **Component 8 (Pane):** `bare` draws the pane frame without its title; the title still names the region for a screen reader. For a page whose header already says what the one table is (Shared services, as the review build draws it), so the table stays inside a pane (UX-10) without repeating the page title.

## 139. Picture views

- **Status:** proposed (LOOK260, owner decisions D458, D470, D474); built in `packages/ui` and the console by LOOK264.
- **Used for:** the view tab row of Pool > Runs and Pool > Jobs: the pictures that once belonged to one layout are shared views, drawn in every layout.
- **Looks:** one fixed tab row of 13 (component 3), the same in every layout: *List*, *Timeline*, *Steps*, *Board*, *Radar*, *Tree*, *Table*, *Pool map*, *Gates*, *Telemetry*, *Yard*, *Session*, *Worksheet*. Each picture is one shared part; its CSS is keyed on `:root` so it draws in every layout, and a layout's CSS may restyle it. The choice is in the address (`?view=<id>`, ids `list`, `timeline`, `steps`, `board`, `radar`, `tree`, `table`, `map`, `gates`, `telemetry`, `yard`, `session`, `worksheet`); the default is List and an unknown id shows List.
- **Narrow screens:** the 13 tabs wrap into rows (3 to 4 rows at 360 px), never a sideways scroll (UX-16, UX-49; D470).
- **Props:** a picture takes pool facts only (`VisualProps`: machines, slots, jobs, the clock and the console-shaped data); it fetches nothing and holds no demo data. `PICTURE_IDS` lists the 11 pictures after List and Timeline.
- **Source:** `packages/ui/src/layouts/visuals.ts` (`PICTURE_IDS`, `PictureId`), `apps/controller-console/src/screens/crsp/common/views.tsx`.
- **Rules:** UX-120, UX-49, UX-16, CORE-3, CORE-7.
- **Guard:** `packages/ui/src/layouts/visuals.test.tsx` and `e2e/tests/web-console/pool-views.spec.ts` (LOOK264).

### Amended by LOOK260

- **Top bar (the app header, component 1 in the shell, UX-69 note; owner decision D466):** every layout draws the same header. The product mark is CSS (an SVG mask in the scheme's ink, never text); the long name is its accessible name. The controls sit in one box at the right, in the order version, live mark, Commands, account last. A phone wraps the box as one group under the mark. No role text is drawn. The breadcrumb shows from the third step (UX-112).
- **User menu (account button):** a person icon, then the login; a dot for the GitHub sign-in whenever the sign-in exists (`data-github` active in the done colour, ended in the needs-you colour); its accessible label is *Signed in to GitHub* or *GitHub sign-in ended*. The icon is from the shared icon set.
- **Frame slots: status line and ruler row (D477, LOOK266):** the one frame draws two optional slots in every layout and hides both in the shared CSS; a look turns one on in its own CSS only, keyed on `:root[data-layout='x']`, and no look has markup of its own for them. The *status line* (`.ds-frame-status`) sits over the page, before the banner, and says the worst state and the count, the first thing that needs the owner as its heading, the others as lines with their links and the action of the first; it is drawn only while something needs the owner, and Mission Control turns it on. The *ruler row* (`.ds-frame-ruler`) sits over the main column and holds no word: the column letters are a CSS counter, the address and the text under the cursor are data attributes drawn by the look, and it is hidden from assistive technology; the Worksheet turns it on. They use the existing words of the page and add none (UX-120; CORE-1, CORE-3, CORE-7).
- **Component 99 Live mark:** on a list page the live mark is drawn in the top bar before the version, styled as the version chip. The page publishes it and the header draws it; a page without one draws none.
- **Component 3 Tabs (view tab row):** see 139 Picture views.
- **Components 94, 95, 96 (Look settings):** the first two rows are **Layout** (94, the 10 layouts with their picture) and **Colour scheme** (one list of 21 schemes, with 95 swatches drawn in each scheme's own colours; LOOK287), each applied at once to the whole page as the live preview and saved; a line under them names the Theme (*Theme: Terminal · Dracula*). Picking a layout applies the layout's own scheme `<slug>-default` (LOOK286); a scheme picked after it stays. With no record the defaults are Terminal and Dracula (D469).


## 140. View frame

- **Status:** proposed (LOOK341, ported from the review prototype: LOOK283, LOOK314, LOOK318, LOOK332); built in `packages/ui`; the owner approves this entry.
- **Used for:** the ONE frame of every Pool view (Timeline, Board, Radar, Pool map, History) and of a Setup list: the same titled pane under the same control lines.
- **Anatomy and looks:** line 1 is the view's switch (`switcher`, Runs | Jobs) at the start and *Full screen* with the key `f` at the end; line 2 is the filter bar (`controls`); then one pane (`title`, `count`) holding the view. The two lines never share a row. Full screen shows only the view: the browser's Fullscreen API on the frame, or, when it refuses, a fixed layer over the window. Esc, the same button (*Exit full screen*) or `f` leave it and focus returns to the button.
- **States:** closed, full screen by the browser, full screen by the layer. `fullScreen={false}` (a Setup list, LOOK332): no button, no key `f`; the switch, if any, stays on line 1.
- **Keyboard and screen reader:** `f` is ignored in a text box and with Ctrl, Meta or Alt; the button says `aria-pressed`; the pane is a named region (CORE-5).
- **Narrow screens:** the button wraps onto its own line; nothing scrolls sideways (UX-49).
- **Props:** `title`, `count?`, `words`, `switcher?`, `controls?`, `fullScreen?` (default true), children. `filterLine(filters)` names what each filter is set to.
- **Source:** `packages/ui/src/components/ViewFrame.tsx`, `components.css` (`.ds-view-frame`)
- **Rules:** CORE-1, CORE-3, CORE-5, UX-16, UX-49.
- **Guard:** `packages/ui/src/components/FrameParts341.test.tsx`

## 141. Side frame

- **Status:** proposed (LOOK341, ported from LOOK295, LOOK296, LOOK305, LOOK308); built in `packages/ui`; the owner approves this entry.
- **Used for:** the frame of a run or job page: a list at the side and the picked thing beside it.
- **Anatomy and looks:** from 761 px the list is a column at the start; under it the list is one block on top that folds behind a button (`toggle`), then the content. The list stays in view (sticky) while it fits the window and scrolls with the page when taller; a rule and a section gap set the page header apart from the frame.
- **Keyboard and screen reader:** the list is a `nav` named by `label`; the fold button says `aria-expanded`.
- **Props:** `side`, `label`, `toggle`, children.
- **Source:** `packages/ui/src/components/SideFrame.tsx`, `components.css` (`.ds-sideframe`)
- **Rules:** CORE-1, CORE-3, UX-49.
- **Guard:** `packages/ui/src/components/FrameParts341.test.tsx`

## 142. Info panel

- **Status:** proposed (LOOK341, ported from LOOK311, D541, D542); built in `packages/ui`; the owner approves this entry.
- **Used for:** the Info tab of a run and of a job: one layout for both.
- **Anatomy and looks:** groups (`title`, `items` of name and value, or a `part` that draws its own pane such as a table). Short groups stand side by side on a wide screen (`PaneColumns`) and one above the other on a phone; a group with a table takes the full width. One label column for every group, labels and values on one baseline, token spacing; a group with no items and no part is left out.
- **Props:** `groups`.
- **Source:** `packages/ui/src/components/InfoPanel.tsx`, `components.css` (`.ds-info-panel`)
- **Rules:** CORE-3, CORE-5, UX-16, UX-49.
- **Guard:** `packages/ui/src/components/FrameParts341.test.tsx`

## 143. Action slot and fixed cluster

- **Status:** proposed (LOOK341, ported from LOOK314, D547 to D549); built in `packages/ui`; the owner approves this entry.
- **Used for:** a page header's action row. `Cluster` with `fixed` keeps one arrangement: one line from 600 px, two equal columns below, whatever buttons are in it. An action that exists only in some states (Debug shell) sits in an `ActionSlot`: it fills the place when it exists; when it does not, the place stays empty at the size of a button with the `reserve` label, hidden from a screen reader, so the buttons beside it never move and the row never changes height (UX-3).
- **Props:** `Cluster fixed`; `ActionSlot reserve`, children.
- **Source:** `packages/ui/src/components/layout.tsx`, `components.css` (`.ds-cluster[data-fixed]`, `.ds-action-slot`)
- **Rules:** UX-3, UX-16, CORE-3.
- **Guard:** `packages/ui/src/components/FrameParts341.test.tsx`

### Amended by LOOK341

- **Filter bar, `kind: 'toggle'` (LOOK314, D549; LOOK318):** one chip with a count: `options[0]` is its answer; pressed it sets the filter to that value, pressed again clears it. The chip draws a mark (check when on, empty circle when off) so the state never rests on colour alone. Toggles that follow each other with the same `group` stand under one small name. `visibleCount` leaves the count out when it only repeats the number on the lit chip; a screen turns it on with `dedupeCount`.
- **Pane, `plain` (LOOK311, D545):** the content of a tab: no frame, no title and no padding; the title still names the region.
- **Action bar (LOOK333):** an idle bar draws no status text; the status line keeps its place so the buttons do not move.
- **Chip `toggle` (LOOK318):** the mark of an on/off chip (`data-toggle`).
- **Live mark (D508):** `TopLiveMark` is the one live mark of the top bar; a page's own `live` stays until the shell moves to it.
## 144. Run flow

- **Status:** built (LOOK276, LOOK314; ported by LOOK342), not on a screen yet.
- **Used for:** the flow of a run: jobs in columns by dependency, a connector from a job to the jobs it needs, like a workflow graph.
- **Looks:** columns from the shared `layoutGraph` of the job graph; SVG connectors measured from the real boxes, so a box that opens still joins; three or more jobs of one matrix fold into one box with *Show all jobs*; a job that waits for another is hatched and says so; status is the shared glyph plus a word, never colour alone (UX-58). The box under the pointer or with the focus lights its lines and the boxes at their other ends in `--ds-color-primary` (`data-lit`, `data-active`); the other lines step back. Below 600 px the columns stack and each job says *after: a, b*; no connectors.
- **Props:** `nodes`, `edges`, `words` (group, show, hide, blocked, after, label), `empty`. A node has `status`, `word`, `sub`, `group`, `blocked`, `current`, `onOpen`.
- **States:** empty, folded group, open group, blocked, current, hot or focused, failed, running.
- **Layouts:** all; the page passes data only.
- **Source:** `packages/ui/src/components/RunFlow.tsx`, `packages/ui/src/components.css` (`ds-runflow`)
- **Rules:** UX-58, UX-17, CORE-1, CORE-3, CORE-5, CORE-6.

## 145. Run jobs list

- **Status:** built (LOOK276, LOOK295, LOOK302, LOOK309; ported by LOOK342), not on a screen yet.
- **Used for:** the "All jobs" list of a run, like the sidebar of a job page.
- **Looks:** jobs in run order, each a button with its status glyph and word; three or more jobs of one matrix fold into one row with a chevron and the worst state (the folding rule of Run flow); the job on show is marked (`aria-current`); an optional lead entry (the run's summary) above the jobs shows the run's own state, read from the jobs with `runState` when the caller gives none.
- **Props:** `nodes`, `label`, `empty`, `groupText`, `groupTitle`, `lead`.
- **States:** empty, folded group, open group (opens by itself when it holds the current job), current, lead current.
- **Layouts:** all.
- **Source:** `packages/ui/src/components/RunJobsList.tsx`, `packages/ui/src/components.css` (`ds-jobslist`)
- **Rules:** UX-58, UX-17, CORE-1, CORE-3, CORE-6.

## 146. State board

- **Status:** built (LOOK281, LOOK314; ported by LOOK342), not on a screen yet.
- **Used for:** the one board of Runs and Jobs: columns of states, one card per job or run.
- **Looks:** a column per state with its title and the full count in the heading, even when fewer cards are drawn; a card is a link to its page: the state icon and name, then up to two short lines; a failed card is red; an empty column says why in one line. Columns stack in a narrow container (below 700 px).
- **Props:** `label`, `columns` (`id`, `title`, `count`, `cards`, `emptyText`; a card has `id`, `to`, `title`, `status`, `word`, `lines`).
- **States:** empty column, waiting, running, done, failed.
- **Layouts:** all; pages pass data only.
- **Source:** `packages/ui/src/components/StateBoard.tsx`, `packages/ui/src/components.css` (`ds-state-board`)
- **Rules:** UX-58, UX-17, CORE-1, CORE-3, CORE-6.

## 147. State swatch

- **Status:** built (LOOK309, D540; ported by LOOK342), not on a screen yet.
- **Used for:** the legend of a timeline: each state as a small sample of its own mark, then its word.
- **Looks:** the sample is drawn by the same rules as a bar of that state (`ds-state-swatch` shares the rules of the bars), so it is right in every scheme: the hatch of waiting, the stripe of running in a one-colour look, the cross-hatch of failed where colour alone cannot tell it, the dashed line of not started.
- **Props:** `state` (waiting, running, ok, failed, forecast), `word` (default from `SWATCH_WORDS`).
- **States:** the five states.
- **Layouts:** all.
- **Source:** `packages/ui/src/components/StateSwatch.tsx`, `packages/ui/src/components.css` (`ds-state-swatch`)
- **Rules:** UX-58, UX-60, CORE-1, CORE-5.

### Amended by LOOK342

- **98 Pool tree:** the row under the pointer or with the focus lights its route, from either tree (`data-lit` on the rows and the wires, `data-active` on the body); the line lane takes the space between the two trees (`fit-content(40%) | 1fr | fit-content(40%)`); a picked row can show its facts and link under itself (`info`). The side pane stays for a caller that gives no `info` (`action`, `facts`). (LOOK314, D512, D547 to D549; CORE-1, CORE-3.)
## 148. State legend

- **Status:** built (LOOK343, ported from the review prototype, LOOK309, D540); not on a screen yet: the timeline pages place it.
- **Used for:** the legend of a timeline: five small samples of a bar, each with its word (Waiting, Running, Done, Failed, Not started). Each sample is drawn by the same rules as a bar of that state, so it is right in every scheme and layout (the hatch of waiting, the stripe of running in a one-colour look, the cross-hatch of failed where colour alone cannot tell it).
- **Anatomy and looks:** a row of samples; a sample is its mark, then its word. Tokens only.
- **States:** one per state; `forecast` is the dashed "Not started" bar.
- **Keyboard and screen reader:** not interactive; the word is the text (CORE-5: state is never colour alone).
- **Narrow screens:** wraps (UX-49).
- **Shares:** `StateSwatch.tsx` with 147 State swatch, which draws one sample.
- **Props:** `StateSwatch`: `state`, `word?`; `StateLegend`: none (the five states, in order).
- **Source:** `packages/ui/src/components/StateSwatch.tsx`, `components.css` (`.ds-state-swatch`, `.ds-state-legend`)
- **Rules:** CORE-5, UX-17, UX-55, UX-58, UX-49.
- **Guard:** `packages/ui/src/components/Look343.test.tsx`

## 150. Row timeline note

- **Status:** built (LOOK347, from the prototype's Jobs timeline, LOOK291).
- **Used for:** the one row under a timeline row that says "Loading the steps" or that the steps could not be read, while a job's child rows are read. A page passes the content and never writes the row's class.
- **Anatomy and looks:** a list row inside the timeline's list, the open-row look of 129 Row timeline. Tokens only.
- **States:** the content decides (loading, problem message).
- **Keyboard and screen reader:** a list item; the loading and message parts carry their own roles.
- **Narrow screens:** wraps (UX-49).
- **Shares:** the `.ds-row-timeline__open` rule of 129 Row timeline.
- **Props:** `children`.
- **Source:** `packages/ui/src/components/RowTimelineNote.tsx`
- **Rules:** CORE-3, CORE-5, UX-49.
- **Guard:** `packages/ui/src/components/RowTimelineNote.test.tsx`

## 151. Proposal row

- **Status:** proposed (CRSP820; owner decisions D90, D652; UX-124). Not built.
- **Used for:** one proposal at the Review of a wizard that turns something on (Turn on the pool, Change pool), inside the shared Needs part of the repository screens: a kept runner to add on a machine, GitHub-hosted for a system or a size, a machine to add.
- **Anatomy and looks:** a list row with a check box (component 6 look), the proposal sentence (*Add 1 kept Windows runner on {machine}*), an optional reason line under it, and, when several machines fit, a compact select of the machines on the same row. Tokens only.
- **States:** checked, unchecked, greyed with its reason (UX-38), applying (the row's progress word), done, failed with its reason. The page passes the state; the part never decides it.
- **Keyboard and screen reader:** the check box is the row's name; the machine select is labelled *Machine for {proposal}*; the progress word is in a live region of the wizard (component 4).
- **Narrow screens:** the select goes under the sentence below 600 px (UX-49); the row never scrolls sideways.
- **Shares:** the step, lock and busy state stay in the shared Wizard (component 4); this part draws one row only.
- **Props:** `id`, `text`, `reason`, `checked`, `onCheck`, `choices` (machines, optional), `choice`, `onChoose`, `state`, `stateReason`, `disabled`, `disabledReason`.
- **Source:** to be added in `packages/ui/src/components/ProposalRow.tsx` by the console task.
- **Rules:** UX-124, UX-38, UX-49, CORE-3, CORE-5.
- **Guard:** to be added with the part (`ProposalRow.test.tsx`).

### Amended by LOOK343 (port of LOOK268 to LOOK309)

- **129 Row timeline:** a run header (a group with `bar`) has a caret that folds its jobs, Expand all and Collapse all in the empty left cell of the ruler row (`rulerStart`, by default its own pair), and `oneLine` makes a header one line like a step row (D543, D544). A row with nothing to open is a plain line, not a button; a row opens details (`detail`), a log (`log`, `logKey`, with the timeline's `logs`), or picks (`onPress`, `selected`). A line may carry a second line `sub` and a third `where`; a bar waiting is hatched. `flat` draws the rows as a plain list of steps without an axis. Added props: `startFolded`, `logs`, `rulerStart`, `oneLine`, `flat`. Words of the log tools (Search logs, Timestamps, Follow, Expand all, Collapse all) are in content.md.
- **130 Job log:** the lines (`LogLines`) and the log tools (`useRowLogs`, `findLogHits`) are their own parts: a timeline row with a `log` opens to its numbered lines, groups fold, a search of two characters or more marks every match, Enter goes to the next. `JobLog` keeps its props; the flat form of the prototype is the timeline's `flat` mode.
- **97 Step board:** `rich` draws one lane per repository (`group`, a foldable header with counts), six step columns with one sticky header, cards that carry their own lines (`lines`) and an `action`, a crowded cell with a Show N more button, and no detail pane; `noSwitch` hides the Board / Tree / Table switch. The default `more` word is `+N more`.

## 152. Stale result

- **Status:** built (LOOK492, from the prototype's Doctor checking state).
- **Used for:** the last answer of a list kept on screen while a new one is on its way: a Doctor tab while the checks run. The page never goes blank and never shows the old answer as if it were new.
- **Anatomy and looks:** one box around the old content; while `on` the content is dimmed (opacity .5, a short fade, tokens only) and keeps its place. Dimming alone says nothing (UX-58): the words that say it is old (*Each check keeps its result of {time} until its new result arrives.*, *last result*) sit beside it.
- **States:** fresh, stale (`on`).
- **Keyboard and screen reader:** content stays readable and focusable; with a `label` the box is a named region (the tab's name).
- **Narrow screens:** adds no layout (UX-49).
- **Props:** `on`, `label?`, `children`.
- **Source:** `packages/ui/src/components/Stale.tsx`, `packages/ui/src/components.css` (`.ds-stale`)
- **Rules:** UX-35, UX-58, CORE-1, CORE-5.
- **Guard:** `packages/ui/src/components/Stale.test.tsx`
