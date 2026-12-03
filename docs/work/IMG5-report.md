# IMG5 report: layer restarts reach every runner

Cause: poollayers marked runners one at a time and waited for each; a runner not alive never left the "restart" state, so the loop stuck at the first dead pool-1 runner (5 of 13) and the other groups were never marked.
Fix: mark all runners of the container first, then wait; runners not running need no wait (supervisor drops the marker, next start reads env); stopped runners excluded from progress; layer-state.sh adds a STOPPED field.
Status: in progress; tests running.
