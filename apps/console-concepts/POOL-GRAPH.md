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
