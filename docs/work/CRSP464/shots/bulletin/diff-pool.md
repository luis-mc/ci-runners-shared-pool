# diff-pool (CRSP511, pool port, branch CRSP511-pool cc917d78)

Route `pool:/pool`. pair.sh, 1300 / 393: 21.5% / 24.3% (wave 2: 21.0% / 23.3%; the number did not fall because the
prototype's map takes the middle of the first 900 px and is not ported).

Fixed in this port: the Bulletin template for the route (title, tabs in the frame's second row, counts, open tab);
four large tiles with the thick top bar and the shaded bar; queue plan yellow, running jobs green; the command in each
box (`crsp job list --state queued`, `--state running`); `crsp job list` and `crsp machine list` under the title on the
Jobs and Machines tabs.

Differences left:

1. NOT DONE: "The pool as a map" box (Map / Tree / Table switch, Pause, gate chips, demand tree, wires, supply tree
   with load blocks, Details pane). It is the prototype's `PoolTree` part (about 2,800 lines with css). The shared
   `PoolTree` of `@crsp/ui` is an older two-outline design and does not draw the prototype's map. It needs its own
   port and a model that builds the work and pool trees from the live overview.
2. Count tiles: the prototype shows the link text as a boxed button inside the tile ("Open the running jobs ►");
   the console's tile is one link whose text is visually hidden.
3. "No runner fits" 6 against 5, and "Does not start by itself" rows (prototype shows 5 jobs): the base fixture's
   waiting reasons differ from the prototype's (overview fixture).
4. Queue plan: the prototype's "MACHINE AND RUNNER" column shows the place each job will start on (build-linux-01 ·
   build-linux-01-5); the console shows "none yet" because the base fixture gives queued jobs no place. The
   "Open Queue Analysis" button is a dashed button under the command in the prototype and a link at the foot in the console.
   The position is a blue box in the prototype.
5. Queue plan wording: "No runner has the label No runner has the label pool-infra ..." repeats in the console's text
   (the fixture's wait_text already holds the sentence; the console prefixes it). Console words and fixture.
6. Running jobs: the state cell is dim blue text in the console and a coloured word with a dot in the prototype;
   runner names (all `-1` in the base fixture, `-1` to `-4` in the prototype); order (console sorts by timer).
7. Routing labels: the console lists the labels with job names and "runner carrying it" as "none yet" because the base
   fixture's runners carry no labels.
8. Frame offsets, as in diff-machines.
