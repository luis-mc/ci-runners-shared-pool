// Package scheduling holds the values crsp itself sets for the scheduler, so the owner does not have to (LOOK428, owner
// decisions D772, D775, D782): the timeout of each job, the wait before a job leaves the pool's machines, and the table of
// published GitHub-hosted prices that the money limit of a place counts with. Pure functions, no storage, no clock.
package scheduling
