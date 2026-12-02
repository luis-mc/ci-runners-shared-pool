# diff-machine (CRSP511, pool port, branch CRSP511-pool cc917d78)

Route: prototype `machine` is `/setup/machines/:id` (not `/pool/machines/m-linux-2`). Pairs are
`machine:/setup/machines/m-linux-2`. pair.sh, 1300 / 393: 17.5% / 22.2% (wave 2, wrong route and a missing machine
answer: 19.4% / 22.2%). The fixture now answers the machine, its uptime and its pool size check with the prototype
numbers (build-linux-02: 8 cores, Intel Xeon, agent 0.1.27, uptime 99.6 / 99.9 / 99.7 and the eight periods, pool 20 GiB
and 6 CPUs, recommended 14 GiB / 3 and 21 GiB / 4).

Fixed in this port: lettered section row [a]..[i]; action with its line under the row; two-column grid with the
Uptime box across; box colours in the prototype's order (cyan, green, magenta, yellow, cyan, green, magenta, yellow,
red last); dotted leaders in the facts; blue edit bar with Cancel and Save on the right.

Differences left:

1. Words: "Remove from the pool" against "Remove crsp"; "Longest wait for a slot" against "Gate maximum wait"; State
   "Taking jobs" against "Busy"; "Memory 34.4 GB" against "32 GiB"; "412 GiB free now" against "412 GB free now"; "This PC and its
   programs use" against "Linux and its services use"; "Nothing has changed yet." against "Unsaved changes"; extra
   "Slots in use" fact. Console words.
2. Form fields: the prototype draws label, box, unit and help on one line (Memory budget [75] %); the console stacks
   label over box and shows five budget fields in a row of two. Console field parts.
3. Radio and tick marks: prototype yellow dots and boxes; console's shared marks (dark ring).
4. Service box: prototype stacks the Mode choice help beside each option; console puts it on a second line.
5. Pool size box: the console adds a "How it was sized" line under each recommended size and the "Room for the pool"
   line at the foot.
6. Breadcrumb "Setup > Machines > m-linux-2" shows the id; the prototype shows the machine name. Shell.
7. Frame gutters and title size as in diff-machines.
8. The edit bar is the console's blue bar in the frame slot, not inside the page; the prototype has it as the last
   block of the page (same look).
