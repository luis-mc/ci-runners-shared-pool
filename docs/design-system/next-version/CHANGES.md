# Changes from v5

One entry per change, `- C<n>: what changed (file; source)`.

- C1: content.md retired-words table: the row `Try again | Try again` (a word retired in favour of itself) is `Check again | Try again`, as in v4; the follow guard no longer reads a self-mapping row as retired (content.md; CRSP698)

- C2: components.md 8 Pane: a folded pane's summary keeps the native disclosure marker (the summary is `display: list-item`, not flex, which had hidden the marker so the fold read as plain text); no prop, token or word changed (components.md 8; CRSP704; UX-10, CORE-5)
- C3: content.md Runs-on pull request words: the mode choice (Open a pull request / Show the change to copy), the copy-mode and Switch all words, Choose the pull request; the "is not yours" lines are removed; the code block label names the file (content.md; CRSP707)
- C4: content.md Dependency setup words: the machine-page door note and its list of missing backends (content.md; CRSP711)
- C5: content.md words: the row action Clean up now (busy word Cleaning up) and the problem line Could not clean up. {why}; components.md row action list names it (content.md, components.md; CRSP717; UX-72)

- C6: content.md Fix it words: the Container DNS fix (button Fix container DNS, busy word Fixing, line crsp will make the pool containers again with working DNS) (content.md; CRSP719)
- C7: content.md Repository needs words: the scan line says Checked {time ago}. / Not checked yet.; Switch to crsp runners words say what the next pull request does and what the user fixes in crsp (content.md; CRSP709)

- C8: content.md and components.md: Pause (machine and runner) replaces Stop new jobs; Resume covers both; Remove replaces Delete for a failed runner; the state words paused, finishing jobs, removing; Pause, Resume and Remove are in the action bar of Runners and Machines before any row is ticked; the new Pause and remove words section (content.md, components.md; CRSP712; UX-72, UX-71, CORE-1, CORE-3)

- C9: ux-rules.md UX-112 and components.md component 112: a screen has ONE breadcrumb, the frame's, in every layout; a page draws no trail and no "Back to {parent}" link (the Back link of Breadcrumbs is no longer used by the console); the job and repository trail words follow the frame (ux-rules.md, components.md, content.md; CRSP715; UX-112, CORE-3, CORE-4)

- C10: content.md Restart and new build words: the note crsp was updated to v{version}. Refresh to use it. and the fault page crsp was updated. Refresh the page to use the new version. (content.md; CRSP723; UX-28)

<!-- - C3: what changed (file; source) -->

- C11: components 129 to 135 (Row timeline, Job log, Filter bar, Expand all, Setting row, Percent meter, Row detail) added; Status `iconOnly`, Table `found` and `wrap`, Fact grid `dense`, Card grid `columns`, Stat readout, area-current top menu amended; 50, 77, 119, 121, 123 superseded on the CRSP, Pool and Setup pages; type scale tokens `--ds-size-row`, `--ds-size-code`, `--ds-size-caption`, `--ds-row-block` (components.md, tokens.md; CRSP724; CORE-3, CORE-5)
- C12: component 136 (More section) added; Text link `external`, Chips `ChipsMulti` and Select field `compact` amended (components.md; CRSP724; CORE-3, CORE-5)

- C13: content.md Pool lists and overview words: the six overview cards, the live and history list words, How far back, Search jobs, Active runs, Waiting jobs, Last 10 runs (content.md; CRSP732)
- C14: content.md: the words of the run page and the job page that `words.ts` does not have (Prev job, Next job, Timeline, Search all logs, Search results, the failure line, the attempt line, the More lines, the viewer's reason, the Force cancel rule) (content.md; CRSP733; CORE-5, CORE-6)
- C15: content.md Setup repositories words: the list, the Add and Remove repository wizards (step, state and note words), the repository page's Its runs pane, and the Pool configuration words (content.md; CRSP734; UX-4, CORE-1, CORE-3)
- C18: content.md Setup Shared services table words and the Add a machine lead and Done button (content.md; CRSP735; CORE-5, UX-54)
- C17: content.md Setup Runners list and runner page words: the filter boxes, the selection buttons, the runner page panes (Now, Last 10 jobs, Setup, Recommendations) and the keep-dependencies setting row (content.md; CRSP735; D327, CORE-5, UX-4)
- C16: content.md Setup machines words: the list tiles, filters, table columns, hidden and empty lines, the runners row, the issues pane and the one machine page order; load bars (PercentMeter) only on the Machines list (content.md; CRSP735; D327, CORE-5, UX-4)
- C19: components.md 136 More section: the Disclosure is the outer element and the named region is its body, so a closed More section is a fold of the page, not a page section outside a pane; components.md Table `fold="lines"`: a line with more cells than fit wraps between cells and no cell is squeezed below its words; Tabs `section` drawn above the page (no frame slot) leaves one page gap under it (UX-69). No prop, token or word changed (components.md; CRSP738; UX-69, UX-10, CORE-5)
- C20: components.md 129 Row timeline and 130 Job log: a row that opens a job or a step is at least the touch target high (`max(--ds-row-block, --ds-target-min)`), so the dense row never makes a control under 44 px (components.md; CRSP738; UX-16)
- C21: content.md Setup Runners words: the selection buttons are Select all N and Clear, as UX-12 names them (Clear selection is gone) (content.md; CRSP738; UX-12)
- C22: components.md 46 Open row: a token with a hyphen stays on one line and a long one is cut in the middle (component 56); components.md 15 Table: outside `oneLine`, a `grow` column wraps and a status word with its reason and the Full error button stack in one column of the cell. No prop, token or word changed (components.md; CRSP738; UX-3, UX-49, UX-72)
- C23: components.md 136 More section: the panes in an open More section keep the page's section gap (`--ds-space-6`), as outside the fold. No prop, token or word changed (components.md; CRSP738; UX-69)
- C24: components.md 129 Row timeline: a line's name starts with its label and time, then its words (WCAG 2.5.3); 80 Spark: a spark is as wide as its characters and goes on onto a second line when its box is narrower, never past the page's width; 3 Tabs: the area section tab row sits one page gap (`--ds-space-6`) above the page, as UX-69 says. No prop or word changed (components.md; CRSP738; UX-49, UX-69, UX-17)
- C25: new component 137, Docs layout (the prototype's component 109, renumbered because 109 is the row list here and 129 to 136 are the CRSP724 parts), and new section "Help topic words (CRSP740)" in content.md: Help is the approved docs site (a tree of 32 topics in four groups, search, Previous and Next, one address per topic); no On this page column, so the aside is drawn only when a page passes a list and the three-column grid applies only then (components.md 137, content.md; `packages/ui` DocsLayout, components.css; CRSP740; CORE-1 to CORE-4, CORE-6, UX-16, UX-17, UX-31, UX-85, UX-107)
- C26: new ux-rules.md UX-119: a docs page is prose, not panes; the pane guard and the primary guard skip content inside `.ds-docs__body` only, every other page stays fully checked (ux-rules.md; CRSP741, owner decision D360; UX-4, UX-69, CORE-1, CORE-4)
- C27: components.md 131 Filter bar: a bar with more than three filters keeps the first three in the one row and folds the rest behind a "More filters" button (aria-expanded; "More filters · n" counts the folded filters that are set); content.md Setup Runners words gain More filters. Select all N and Clear sit in the same row, and every list with tick boxes (Machines, repositories groups) shows them (components.md 131; content.md; CRSP742, owner decision D369; UX-7, UX-12, UX-16)
- C28: ux-rules.md UX-57 and components.md 38 and 67: Down in a list's search box goes straight to the list's first row, past the filters and drop-downs between them; Tab still reaches every filter. No prop, token or word changed (ux-rules.md, components.md; CRSP742, owner decision D370; UX-57, CORE-5)
- C29: components.md 131 Filter bar: `search.autoFocus` starts focus in the search box (component 67); Jobs history opens with focus there. No token or word changed (components.md; CRSP742; UX-35, UX-57)
