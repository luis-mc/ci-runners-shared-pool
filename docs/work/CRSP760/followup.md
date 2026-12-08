# CRSP760 follow-up (owner 08 Dec 13:35: "do not block agents")
Branch CRSP760-doctor-data (continue it; draft PR #928). Read docs/work/agent-common.md first.
Finish what the first run left:
1. `saw` on every check that is not ok (about 40 left). Each check already measures something to decide its state; put that measured value (with unit) in `saw`. Where a check has no single number, `saw` is the short fact it judged (e.g. "service stopped", "label linux-x64 missing"). Do not invent values the check never read: in that case read it in the check.
2. Run docs_check (scripts from the luismc-docs plugin; if absent, fetch the dev-standards tools the way scripts/delivery does) and branch_gate.py --no-publish.
Final message first line READY or NOT READY.
