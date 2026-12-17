package vmcheck

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"sync"
	"time"
)

// The Check of a joined machine (LOOK431, port T5; D707, D807): a self-test of
// the machine, then one real job on it. A check runs on the controller in its
// own goroutine, so it goes on and ends with no page open; the console reads it
// by its id and the machines API reads the newest check of a machine for the
// machine's join_state.

// Check states (API MachineCheck.state).
const (
	CheckRunning = "running"
	CheckPassed  = "passed"
	CheckFailed  = "failed"
)

// Row states (API MachineCheckRow.status).
const (
	RowDone   = "done"
	RowActive = "active"
	RowLater  = "later"
	RowFailed = "failed"
)

// Probe is one step of a check. Run is asked again every poll interval until
// it answers done or an error, or the step's time runs out.
type Probe struct {
	Name string
	// Wait is how long the step may take; zero takes the Checks default.
	Wait time.Duration
	// Run answers done with a detail once the step passed. An error fails the
	// check at once with the error's text as the problem.
	Run func(ctx context.Context) (done bool, detail string, err error)
	// Late is the problem when the step's time runs out.
	Late string
}

// CheckJob names the real job of a check (API MachineCheck.job).
type CheckJob struct {
	Repo, Workflow, To string
}

// CheckRow is one row of a check (API MachineCheckRow).
type CheckRow struct {
	Name, Status, Detail string
}

// MachineCheck is a check as the API shows it.
type MachineCheck struct {
	ID        string
	MachineID string
	State     string
	Rows      []CheckRow
	Job       CheckJob
	Problem   string
	Attempt   int
	StartedAt time.Time
	EndedAt   time.Time
}

// ProbeSource makes the probes of one machine's check; it is called at each
// start and each retry, so a retry sees the machine as it is now.
type ProbeSource func(machineID string) ([]Probe, CheckJob)

type checkRec struct {
	MachineCheck
	cancel context.CancelFunc
	gen    int
}

// Checks keeps the checks of this controller run. The newest check of a
// machine decides its join_state.
type Checks struct {
	mu       sync.Mutex
	byID     map[string]*checkRec
	newest   map[string]string
	source   ProbeSource
	poll     time.Duration
	stepWait time.Duration
	now      func() time.Time
}

// NewChecks returns a check runner. poll is how often a step is asked again
// (default 2 seconds); stepWait how long a step may take (default 60 seconds).
func NewChecks(src ProbeSource, poll, stepWait time.Duration) *Checks {
	if poll <= 0 {
		poll = 2 * time.Second
	}
	if stepWait <= 0 {
		stepWait = 60 * time.Second
	}
	return &Checks{byID: map[string]*checkRec{}, newest: map[string]string{}, source: src, poll: poll, stepWait: stepWait, now: time.Now}
}

func newCheckID() string {
	var b [8]byte
	_, _ = rand.Read(b[:])
	return "mc_" + hex.EncodeToString(b[:])
}

// Start begins a new check of a machine. A running check of the same machine
// is stopped: the newest check is the one that counts.
func (c *Checks) Start(machineID string) MachineCheck {
	c.mu.Lock()
	if old, ok := c.byID[c.newest[machineID]]; ok && old.cancel != nil {
		old.cancel()
	}
	r := &checkRec{MachineCheck: MachineCheck{ID: newCheckID(), MachineID: machineID}}
	c.byID[r.ID] = r
	c.newest[machineID] = r.ID
	out := c.runLocked(r)
	c.mu.Unlock()
	return out
}

// Retry runs a check again under the same id (Check again).
func (c *Checks) Retry(id string) (MachineCheck, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	r, ok := c.byID[id]
	if !ok {
		return MachineCheck{}, false
	}
	if r.cancel != nil {
		r.cancel()
	}
	c.newest[r.MachineID] = r.ID
	return c.runLocked(r), true
}

// Get reads one check.
func (c *Checks) Get(id string) (MachineCheck, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	r, ok := c.byID[id]
	if !ok {
		return MachineCheck{}, false
	}
	return r.copy(), true
}

// Newest reads the newest check of a machine.
func (c *Checks) Newest(machineID string) (MachineCheck, bool) {
	c.mu.Lock()
	defer c.mu.Unlock()
	r, ok := c.byID[c.newest[machineID]]
	if !ok {
		return MachineCheck{}, false
	}
	return r.copy(), true
}

func (r *checkRec) copy() MachineCheck {
	out := r.MachineCheck
	out.Rows = append([]CheckRow(nil), r.Rows...)
	return out
}

// runLocked resets the record for a new attempt and starts its goroutine.
func (c *Checks) runLocked(r *checkRec) MachineCheck {
	probes, job := c.source(r.MachineID)
	r.gen++
	r.Attempt++
	r.State, r.Problem, r.Job, r.StartedAt, r.EndedAt = CheckRunning, "", job, c.now().UTC(), time.Time{}
	r.Rows = make([]CheckRow, len(probes))
	for i, p := range probes {
		r.Rows[i] = CheckRow{Name: p.Name, Status: RowLater}
	}
	if len(probes) > 0 {
		r.Rows[0].Status = RowActive
	}
	total := time.Duration(0)
	for _, p := range probes {
		total += c.waitOf(p) + c.poll
	}
	ctx, cancel := context.WithTimeout(context.Background(), total+time.Minute)
	r.cancel = cancel
	go c.run(ctx, cancel, r, r.gen, probes)
	return r.copy()
}

func (c *Checks) waitOf(p Probe) time.Duration {
	if p.Wait > 0 {
		return p.Wait
	}
	return c.stepWait
}

// set changes the record only while the attempt that writes is the current one.
func (c *Checks) set(r *checkRec, gen int, f func()) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if r.gen != gen {
		return false
	}
	f()
	return true
}

func (c *Checks) run(ctx context.Context, cancel context.CancelFunc, r *checkRec, gen int, probes []Probe) {
	defer cancel()
	for i, p := range probes {
		detail, problem := c.step(ctx, p)
		ok := c.set(r, gen, func() {
			r.Rows[i].Detail = detail
			if problem != "" {
				r.Rows[i].Status = RowFailed
				r.State, r.Problem, r.EndedAt = CheckFailed, problem, c.now().UTC()
				return
			}
			r.Rows[i].Status = RowDone
			if i+1 < len(r.Rows) {
				r.Rows[i+1].Status = RowActive
			}
		})
		if !ok || problem != "" {
			return
		}
	}
	c.set(r, gen, func() { r.State, r.EndedAt = CheckPassed, c.now().UTC() })
}

// step asks one probe until it is done, fails, or its time runs out.
func (c *Checks) step(ctx context.Context, p Probe) (detail, problem string) {
	deadline := time.NewTimer(c.waitOf(p))
	defer deadline.Stop()
	tick := time.NewTicker(c.poll)
	defer tick.Stop()
	for {
		done, d, err := p.Run(ctx)
		if err != nil {
			return d, err.Error()
		}
		if done {
			return d, ""
		}
		select {
		case <-ctx.Done():
			return d, "the check was stopped"
		case <-deadline.C:
			if p.Late != "" {
				return d, p.Late
			}
			return d, fmt.Sprintf("%s did not happen within %d seconds", p.Name, int(c.waitOf(p)/time.Second))
		case <-tick.C:
		}
	}
}
