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

- C11: new component 129, Docs layout (the prototype's component 109, renumbered because 109 is the row list here), and new section "Help topic words (CRSP740)" in content.md: Help is the approved docs site (a tree of 32 topics in four groups, search, Previous and Next, one address per topic); no On this page column, so the aside is drawn only when a page passes a list and the three-column grid applies only then (components.md 129, content.md; `packages/ui` DocsLayout, components.css; CRSP740; CORE-1 to CORE-4, CORE-6, UX-16, UX-17, UX-31, UX-85, UX-107)

- C12: new ux-rules.md UX-119: a docs page is prose, not panes; the pane guard and the primary guard skip content inside `.ds-docs__body` only, every other page stays fully checked (ux-rules.md; CRSP741, owner decision D360; UX-4, UX-69, CORE-1, CORE-4)

<!-- - C3: what changed (file; source) -->
