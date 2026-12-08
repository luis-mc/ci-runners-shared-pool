# CRSP767 parity list (machines-config)

Shots: `shots/<proto|console>-<screen>-<1300|393|360>.png`. The console runs on the mock data of the e2e harness (5 machines, no
load samples, no findings), the prototype on its own demo data, so numbers differ by data and not by layout.

## machines-list
Same: title line `Machines N machines . N need a look . live`, tabs List / Default settings / Issues, System chips, Size and Type
selects, count, the pane "All machines N", columns Status / Machine / System (Tag) / Slots busy / CPU / Memory / Disk used / Version /
Last seen, bottom bar with Agent installers and Add a machine, no stat cards, no row ticks.
Different: Status says "Taking jobs" (the console's word) where the prototype says "online"; CPU, Memory and Disk show "no data" in the
mock (no load samples); Version "unknown" in the mock; the Issues tab shows its red count only when the Doctor has findings (the mock has none).

## machines-defaults
Same: pane "Default settings 4", the lead sentence, columns "Default for every machine" / "Machines with this value" / "Apply", the four rows,
Apply to all machines (asks first through a dialog when machines differ).
Different: Keep free on disk reads "Not set" until a pool default exists (new `disk_floor_gib`), so its Apply is off with "Choose a default first.";
Clean the workspace is read only and says "Not built yet" (the controller has no such setting).

## machines-issues
Same: pane "Machine and runner setup issues N", one row per problem with its fix.
Different: rows are the Doctor's own `FindingRow` (Fix it, question before a removal, "I'll do it myself"), not the prototype's single red button; empty state
is a Done message (the mock has no findings).

## pool-configuration
Same: pane "Pool 4" first (Pool name with Rename, Public repositories, Job timeout, Queue order, each with its default and "Same as default"), then Mode, then My machines.
Different: the defaults are the controller's (crsp-home, Off, 30 minutes, Fair share) where the prototype shows 360 minutes and Oldest first; the console keeps
"Not built yet" on AWS, GitHub-hosted and Mix (really not built) and shows only the one working mode as chosen; the prototype's mock-data sentence in the lead is not shown;
the console Save bar says "Nothing to save".
