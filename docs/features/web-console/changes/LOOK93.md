---
change: minor
task: LOOK93
---
Terminal (layout `current`) draws its Overview in the approved prototype's arrangement: the page header sits tight on its lead line, the Best next change reads as three lines (the sentence, what it saves, the link), a machine card shows CPU and Memory as segment meters with their words after them, Next to start lists each job as a row of facts (name, then state and start), the jobs-over-time chart names its states in a legend, and the pane borders cycle their four colours from the first pane as the prototype does.
The frame carries `data-screen` (overview, pool, page) so the layout's own stylesheet `layouts/current/screens.css` keys each page body on it; a link in a line of text keeps its 44 px hit box but no longer pushes the lines apart. The machine card form `terminal` is the seam; every other layout keeps its card.
Pool > Overview in Terminal lists the machines (name, state, slots in use, what runs) above the queue plan, and the queue plan's hint and link share the line under its title.
