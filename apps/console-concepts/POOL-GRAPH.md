# The pool as a graph (LOOK77 research, 29 Nov 2026)

Owner, 29 Nov: "The pool as a map: machines as nodes, runners attached, jobs flowing in." Explore the pool as a graph or tree that connects machines, runners and slots (across systems, sizes and types) to the graph or tree of repositories, target systems, runs and jobs; keep the terminal feel; show how visualisation and animation improve the experience.

The model below is read from the product's contract and controller code. It is what a map may draw without inventing anything.

## Two trees and the edges between them

**Supply tree (what you own).**

```
pool (one name, one runner label)
└─ system            linux | windows | macos, x64 | arm64
   └─ machine        state active | draining | drained | removing; online; taking jobs; load against its budget
      ├─ backend     docker, podman, wsl2, hyperv, kvm, tart, ... (present, usable, allowed)
      ├─ runner      kind persistent | ephemeral; isolation container | VM | microVM | persistent;
      │              size small | medium | large | xl; state idle | busy | starting | offline | failed | ...;
      │              carries labels; managed by crsp or not
      └─ slot        kind ci | light | heavy; numbered; held by one job or free
```

- A machine has many runners and many slots. Slots belong to the machine, not to a runner: a slot is the machine's permission to run one more job; the runner is who runs it. A held slot may name its runner.
- Runners own no CPU. They share the machine's pool size (CPU and memory given to the pool) under the load budget (memory 85%, CPU 60% by default).
- Size classes are declared: small 2 CPU / 4 GiB, medium 4 / 8, large 8 / 16, xl 16 / 32.

**Demand tree (what asks for work).**

```
owner
└─ repository        pool on | off; policy: priority, maximum parallel jobs, labels, runner kinds;
   │                 routing: crsp | hosted | waiting, and why
   └─ workflow       a name only
      └─ run         run id + attempt
         └─ job      state queued > running > done; result success | failure | cancelled | timed out | lost;
                     runs-on labels; target system; job type light | standard | heavy; needs (edges to other jobs);
                     forecast; queue position
```

**The edges between the trees.** A job reaches a slot through gates, always in this order. Each gate is a place where a job can stop, and the product already has a word for each stop.

| Gate           | Passes when                                                                                              | Stop shown as (wait reason)                      |
| -------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1. Labels      | one runner carries every label of the job (system and `self-hosted` count)                               | no runner with labels ("No runner fits")         |
| 2. Machine     | that machine is online, taking jobs, of the job's system                                                 | machine drained; paused; on battery              |
| 3. Room        | the job's weight fits the pool size, under the load budget                                               | load over budget; load not measured; over memory |
| 4. Reservation | no bigger job holds the room (backfill only)                                                             | reserved                                         |
| 5. Queue order | repository priority, event class, fair share, time queued; a repository at its parallel limit is skipped | repository parallel limit                        |
| 6. Slot        | a free slot of the job's kind                                                                            | free slot (waits for one)                        |
| 7. Runner      | the smallest runner class that holds the job starts it                                                   | starting                                         |

So the true shape is: **job → label → runner → machine → slot**, with the label as the hinge. A label is worth drawing as its own node: a label that jobs want and no runner carries is a wire that ends in the air, and that picture explains "No runner fits" faster than any sentence. (Seen on a real pool: jobs asking for `Linux` while runners carry `linux`.)

A queued job that has passed the label gate holds a **ticket** on a machine: its place in that machine's line (1 = first) and its wait reason. Tickets are the "jobs flowing in".

## What moves (the live events the product already sends)

| Event                       | What a map can animate                                                     |
| --------------------------- | -------------------------------------------------------------------------- |
| job queued                  | a job node appears at the repository and travels to its label              |
| job waiting (with reason)   | the job stops at a gate; the gate shows the reason word                    |
| job started                 | the job travels the wire into a slot; the slot fills                       |
| job finished (with result)  | the slot empties; the result glyph flashes once at the repository          |
| machine load                | the machine's meter moves against its budget mark                          |
| machine state, runner state | a node changes state; wires to an offline node dim and its tickets back up |
| saved today                 | a counter ticks                                                            |

Motion carries meaning only: a thing moved because the pool changed. No idle animation. Under reduced motion every change is a state swap with no travel.

## Where a map helps, and where it does not

- **Helps:** "why does my job wait" (follow the wire to the gate that stops it); "what is this machine doing" (its slots and who holds them); "what breaks if this machine goes" (its wires); spotting a label nobody carries; seeing balance between systems at a glance.
- **Does not help:** long lists (30 finished jobs, an audit log), settings, forms. Those stay tables and forms; the map hands over to them.
- **Scale:** 1 to 5 machines and under 40 live jobs draw in full. Past that, nodes must fold: by system, by size, by repository ("linux x64: 12 machines, 3 over budget"), with open-on-demand. A concept must show its folded form, not only the pretty small case.
- **Accessibility:** a picture is never the only form. Every map has the same content as a tree or table reachable by keyboard (arrow keys walk the graph: left and right across layers, up and down among siblings), every node is a link or button with a name and a state word, and states are word + glyph, never colour or position alone.
- **Phone:** a wide node-link picture does not fit. The honest phone form is the tree: indented, foldable, with the wire target named in text ("waits for label pool-infra: no runner carries it").
- **Terminal feel:** wires and frames from box-drawing characters or thin square lines, nodes as text cells, tokens as glyphs (`▸ ● ◷`), meters as blocks. A map made of round bubbles and curved splines reads as a generic dashboard, not a terminal.

## Five map directions (slots 11 to 15)

All five: the real menu stays; the map is the lead of Overview and of Pool > Overview; every other screen shows the local piece of the map for its subject ("you are here": a machine page shows its branch with its slots and tickets; the repository page shows repositories to labels to runners; Suggestions marks on the map where each change would act). The wizard shows the new machine joining the tree. Data comes from `graph` in `src/data.ts` (nodes, edges, tickets, and a looped script of live events to animate).

### 11. Tree (serious, most terminal)

Two `tree`-style outlines side by side: work on the left (repository, run, job), pool on the right (system, machine, runner and slot), drawn with `├─ └─ │`. Between them a gutter of wires from each job to where it runs or where it stops, with the gate word on the wire. Folding a branch bundles its wires into one counted wire. Jobs move down their wire when they start. On a phone it is one tree with the other side named inline. Reference feel: `tree`, `git log --graph`, lazygit.

### 12. Flow (modern-cool)

Left to right in five columns: repositories, jobs, labels, runners, machines and slots. Wire thickness is the number of jobs; a stopped flow ends in a stub with the reason and the count ("7 no runner with labels"). Tokens travel the wires on live events. Hovering or focusing any node lights its whole path end to end and dims the rest. Reference feel: Sankey diagrams, CI pipeline graphs, railway departure boards.

### 13. Switchboard (fun, vintage)

A patch bay. Labels are the sockets in the middle rail; repositories plug in from the top, runners from the bottom; a job is a lamp on its cord. A cord with no runner socket hangs loose and blinks its word. Machines are panels with slot lamps and a load needle against the budget mark. Sounds are not used; lamps and cords say it all. Reference feel: telephone switchboards, modular synth patch bays, mainframe front panels.

### 14. Orbit (fun, modern, most animated)

The pool at the centre; systems as sectors; machines as bodies on a ring with their slots as cells around them; runners as small satellites; repositories on the outer ring. Queued jobs wait on the outer ring at their repository and fall inward along a straight spoke when they start; a job that cannot land circles with its reason. Square, pixel-like geometry and mono labels keep it terminal. The same content as an outline is one key away. Reference feel: radar scopes, air traffic displays, network topology maps.

### 15. Rack (serious, dense, the map is the app)

Machines as racks side by side, each a grid of slot cells (like CPU cores in a system monitor), runners listed on the rack door, the load meter on its edge. Above the racks the queue as lanes per label feeding down into the racks; lanes with no rack under them are marked. The map stays on screen as the frame: choosing any node opens its real page in a pane beside the map instead of leaving it, so the map is also the navigation (the top menu remains for the areas). Reference feel: data-centre rack views, htop core grids, tmux.

## UX research: what makes a map clear (29 Nov 2026)

Web research, about 20 pages opened. Items marked (unverified) rest on a search summary, not on the opened page. Not checked at all: Lens, Octant, Buildkite, CircleCI, Jenkins Blue Ocean, Tekton, Datadog service map, Honeycomb, Jaeger, Netdata, btop, lazygit, tmux, Tailscale, Portainer; the Argo CD and Headlamp pages did not open.

### Rules, with their source

1. **Overview first, zoom and filter, details on demand.** Shneiderman (unverified). The map is the overview; the page of a node is the detail.
2. **A node-link picture wins for small, sparse graphs and for "what connects to what"; tables win for large, dense data.** Ghoniem et al. (unverified). Our two trees are sparse. Only the job-to-pool wires can clutter.
3. **Layered left-to-right beats force-directed for ordered systems.** Grafana's node graph defaults to layered, shows 200 nodes at most and folds the rest behind "hidden nodes" markers, and offers a grid view without edges: https://grafana.com/docs/grafana/latest/panels-visualizations/visualizations/node-graph/
4. **About 100 visible nodes is the working limit.** User reports on topology views at hundreds of objects: https://bugzilla.redhat.com/show_bug.cgi?id=1403325 (unverified). Fold above it.
5. **Progressive disclosure.** Show the few essentials, defer the rest: https://www.nngroup.com/articles/progressive-disclosure/
6. **Draw relations on demand.** GitLab highlights the jobs a hovered job needs: https://docs.gitlab.com/ci/pipelines/ . Nomad draws lines between the allocations of the selected job only: https://developer.hashicorp.com/nomad/docs/monitor/cluster-topology
7. **Positions never jump.** Animated transitions help people track an object only when the object keeps its identity and landmarks stay (Heer and Robertson, unverified). A node's place is tied to what it is, never recomputed on an event.
8. **State is never colour alone.** WCAG 1.4.1: https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html . Glyph, word and colour together.
9. **Motion is brief, subtle and means something** (feedback, state change, where a thing went); never decorative, never several at once: https://www.nngroup.com/articles/animation-purpose-ux/ . Under reduced motion, replace travel with a swap: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
10. **Keyboard: the tree view pattern.** Right opens or enters, Left closes or goes to the parent, Up and Down move, Home and End jump, Enter activates, typing a letter jumps: https://www.w3.org/WAI/ARIA/apg/patterns/treeview/
11. **A complex picture has a full text equivalent shown to everyone**, not a hidden fallback: https://www.w3.org/WAI/tutorials/images/complex/
12. **A live view can be paused.** Kiali's graph has a pause control: https://kiali.io/docs/features/topology/

### Known products and what to take from each

| Product                        | What it draws                                                                                                                                                               | Take                                                                          | Leave                                                                                                                                   |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| HashiCorp Nomad, topology      | Each client is a box with a CPU row and a memory row; each allocation is a cell sized by what it reserves; selecting a job draws lines to its cells; detail in a side panel | Machine card with slot cells; lines only for the selection; side panel        | It shows reservation, not live use, and its own docs warn that free space in total does not mean a job fits. Say which number is shown. |
| Datadog, host map              | One hexagon per host, grouped, fill = a metric, filter box                                                                                                                  | The many-machines form: one cell per machine grouped by system, with a filter | Colour-only fill                                                                                                                        |
| GitHub Actions, workflow graph | Jobs left to right with dependency lines, a live status icon per job, click opens the log                                                                                   | Left-to-right job order, live status on the node                              | Nothing about why a job waits                                                                                                           |
| GitLab, pipeline graph         | Stages, or a needs view; hover highlights prerequisites; a compact mini graph                                                                                               | Highlight a path on focus; the mini graph as "you are here"                   | —                                                                                                                                       |
| Kiali, service graph           | Services with traffic dots (rate = density, errors = red diamonds), pause, find and hide                                                                                    | Dots for movement, pause, find                                                | Constant traffic animation distracts at volume: move only on events                                                                     |
| Grafana, node graph            | Layered, force or grid; hidden-nodes markers                                                                                                                                | Fold markers; the grid as the big-pool form                                   | The view choice resets on refresh: keep the user's choice                                                                               |
| k9s (terminal)                 | Command prompt (`:pods`), an x-ray tree of a resource, a pulses overview                                                                                                    | Jump by command; the tree as a first-class view                               | Poor discoverability alone: pair with visible search                                                                                    |
| Railway, project canvas        | Services as cards on a canvas                                                                                                                                               | Cards with state on a canvas as the home of a project                         | (deploy state on canvas not confirmed)                                                                                                  |

### What this means for the console (binding for slots 11 to 15)

1. **The gates are columns.** The strongest picture found for "why does my job wait" is ours to make: the seven gates in their fixed order as columns from left to right (labels, machine, room, reservation, queue order, slot, runner), every queued job sitting in the column that stops it with the reason word, running jobs past the last column in their slot. No product checked shows this. Fixed columns also give the stable layout rule for free.
2. **Machines are cards with slot cells** (Nomad), each cell a slot holding a job glyph or free; the load meter against its budget mark; the card says "pool size" for what is reserved and "load" for what is measured.
3. **Wires on demand.** At rest, wires are bundled and counted ("7 jobs → label pool-main"). Focusing or selecting any node draws its full path end to end and dims the rest.
4. **Nothing reshuffles.** Order by identity (system, then name); a new node takes the next place; an offline machine keeps its place, dimmed, with its word.
5. **Fold with the worst state showing.** Over about 100 nodes, fold by system, size or repository into one counted node that carries the worst state inside it ("linux x64: 12 machines, ✗ 1 over budget"). For many machines, the grid of cells (one per machine, grouped by system) replaces the cards.
6. **Three equal views of the same data: map, tree, table**, one switch, the choice remembered. The tree follows the tree view keyboard pattern. On a phone the tree is the default and the map shows one selected path.
7. **Detail in a side pane** on desktop and tablet (the map stays), a full sheet on a phone; "Open" goes to the real page.
8. **Live with a pause.** A Pause control and a lasting `PAUSED` mark; events queue while paused and a count shows how many.
9. **Motion budget.** A job token moves only on an event, one path at a time, under 600 ms, then rests; a state change is a 150 ms swap; a waiting job does not move (a slow caret blink on the gate word at most). Reduced motion: swaps only.
10. **Jump by command.** The command line accepts a node name (`machine build-linux-02`, `repo octo/app`, `label pool-infra`) and the map centres and selects it; a visible search box does the same.
11. **Beyond the plain terminal look, allowed:** thin square-cornered vector lines for wires (box-drawing where it stays crisp), a soft lift for the selected path, smooth easing, depth by tone. **Kept:** monospace, text cells as nodes, glyph + word states, block meters, key hints, square geometry.

### The five directions, revised by the research

- **11. Tree:** unchanged, and now the reference build of the tree view (rule 10) with the wire gutter; the other four reuse its keyboard model.
- **12. Flow becomes Gate Board:** the gate columns of point 1 are the page: repositories at the left, the seven gates, machine cards with slot cells at the right. The lead candidate.
- **13. Switchboard:** unchanged, with rule 4 (sockets never move) and wires on demand for cords beyond the selected one.
- **14. Orbit:** kept as the bold one, with its risk named: a radial layout is not layered, so it must prove a stable order, a readable fold and the tree and table views, or say plainly in its report that it fails.
- **15. Rack:** Nomad's cards and Datadog's grid, with the side pane and the map as the frame; the reference build of the many-machines form (show it with 120 machines from `graph.big`).
