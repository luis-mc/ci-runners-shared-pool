package aws

// The cloud machine: one AWS instance crsp starts so it joins the pool, and ends (decision 0010). The records are kept
// in the secret store next to the connection, never in the database. Nothing here calls AWS except through the EC2
// interface, which every test fills with FakeCloud.

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

const keyMachines = secrets.Key("crsp/aws/machines")

// Cloud machine states the API shows.
const (
	MachineStarting    = "starting"
	MachineRunning     = "running"
	MachineTerminating = "terminating"
	MachineEnded       = "ended"
)

// Why a cloud machine ended; the console words each one.
const (
	EndedByOwner    = "owner"
	EndedIdle       = "idle"
	EndedLimit      = "limit"
	EndedSweep      = "sweep"
	EndedDisconnect = "disconnect"
	EndedLost       = "lost"
)

// Errors of the cloud machine.
var (
	ErrNoSuchMachine  = errors.New("no such cloud machine")
	ErrNotCloud       = errors.New("this machine is not an AWS machine")
	ErrRunningAlready = errors.New("this machine is running already")
	ErrJobRunning     = errors.New("a job is running on this machine")
	ErrOverLimit      = errors.New("the monthly limit would be passed")
	ErrTooMany        = errors.New("the most machines at once is reached")
	ErrBadRequest     = errors.New("not an allowed machine")
)

// CloudMachine is one AWS machine of the owner. The record stays after the instance ends, so the page and the cost
// keep their history; Instance is empty while no instance runs.
type CloudMachine struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	Region    string    `json:"region"`
	Type      string    `json:"type"`
	Arch      string    `json:"arch"`
	System    string    `json:"system"`
	Instance  string    `json:"instance,omitempty"`
	State     string    `json:"state"`
	HourlyUSD float64   `json:"hourly_usd"`
	Launched  time.Time `json:"launched_at,omitempty"`
	Ended     time.Time `json:"ended_at,omitempty"`
	EndedBy   string    `json:"ended_by,omitempty"`
	LastJob   time.Time `json:"last_job_at,omitempty"`
	// Spans are the closed and open runs of this machine, for the cost of a month.
	Spans []Span `json:"spans,omitempty"`
}

// Span is one run of one instance. End is zero while it runs.
type Span struct {
	Start     time.Time `json:"start"`
	End       time.Time `json:"end,omitempty"`
	HourlyUSD float64   `json:"hourly_usd"`
}

// LaunchRequest is what the owner chooses on the Add a machine page.
type LaunchRequest struct {
	Name   string
	Type   string
	System string // linux-x64 or linux-arm64 (decision 0010: Linux only)
}

// PoolView is what the fleet needs to know from the pool; the machines service fills it.
type PoolView interface {
	// Busy says whether a job runs on the machine of this name now.
	Busy(ctx context.Context, name string) bool
}

// JoinSource makes the join script that goes into the instance's user data: a Linux installer with one fresh join code.
type JoinSource func(ctx context.Context, system string) (string, error)

// price is the on-demand price per hour in USD, Linux, as an estimate for the money limit. AWS prices differ a little
// by region and change; the estimate is stated as an estimate wherever it is shown.
var price = map[string]float64{
	"c7a.large": 0.1027, "c7a.xlarge": 0.2053, "c7a.2xlarge": 0.4106,
	"c7g.large": 0.0725, "c7g.xlarge": 0.1450, "c7g.2xlarge": 0.2900,
}

// HourlyPrice returns the estimated hourly price of a type and whether the type is known.
func HourlyPrice(t string) (float64, bool) {
	p, ok := price[t]
	return p, ok
}

// SystemArch maps a system choice to the AWS architecture.
func SystemArch(system string) (string, bool) {
	switch system {
	case "linux-x64":
		return "x64", true
	case "linux-arm64":
		return "arm64", true
	}
	return "", false
}

func archOfType(t string) string {
	if strings.HasPrefix(t, "c7g") {
		return "arm64"
	}
	return "x64"
}

// Machines reads the records.
func (s *Store) Machines(ctx context.Context) ([]CloudMachine, error) {
	b, err := s.Secrets.Get(ctx, keyMachines)
	if errors.Is(err, secrets.ErrNotFound) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	var ms []CloudMachine
	if err := json.Unmarshal(b, &ms); err != nil {
		return nil, err
	}
	return ms, nil
}

// SaveMachines writes the records.
func (s *Store) SaveMachines(ctx context.Context, ms []CloudMachine) error {
	b, err := json.Marshal(ms)
	if err != nil {
		return err
	}
	return s.Secrets.Put(ctx, keyMachines, b)
}

func newMachineID() string {
	raw := make([]byte, 6)
	_, _ = rand.Read(raw)
	return "cm_" + hex.EncodeToString(raw)
}

// SpentUSD is what the machines cost in the month of now: the running time of each span inside the month, per second,
// at the span's hourly price. An open span counts up to now.
func SpentUSD(ms []CloudMachine, now time.Time) float64 {
	from := time.Date(now.Year(), now.Month(), 1, 0, 0, 0, 0, time.UTC)
	var total float64
	for _, m := range ms {
		for _, sp := range m.Spans {
			start, end := sp.Start, sp.End
			if end.IsZero() || end.After(now) {
				end = now
			}
			if start.Before(from) {
				start = from
			}
			if end.After(start) {
				total += end.Sub(start).Hours() * sp.HourlyUSD
			}
		}
	}
	return total
}

// RunningCount is the number of machines with an instance now.
func RunningCount(ms []CloudMachine) int {
	n := 0
	for _, m := range ms {
		if m.State == MachineStarting || m.State == MachineRunning {
			n++
		}
	}
	return n
}

func (s *Service) poolBusy(ctx context.Context, name string) bool {
	return s.Pool != nil && s.Pool.Busy(ctx, name)
}

// connected loads the connection and a session; it answers ErrNotConnected unless the connection is on.
func (s *Service) connected(ctx context.Context) (Connection, Credentials, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, Credentials{}, err
	}
	if c.State != Connected && c.State != Expiring {
		return Connection{}, Credentials{}, ErrNotConnected
	}
	cr, err := s.Deps.Creds.Session(ctx, c)
	if err != nil {
		return Connection{}, Credentials{}, err
	}
	return c, cr, nil
}

// Machines lists the cloud machines and what they cost this month.
func (s *Service) Machines(ctx context.Context) ([]CloudMachine, float64, error) {
	ms, err := s.Store.Machines(ctx)
	if err != nil {
		return nil, 0, err
	}
	sort.SliceStable(ms, func(i, j int) bool { return ms[i].Launched.After(ms[j].Launched) })
	return ms, SpentUSD(ms, s.Deps.now()), nil
}

// LaunchMachine makes a new cloud machine and starts its instance. It refuses a type the owner did not allow in the
// wizard, a system that is not Linux, more machines than the owner allowed, and a start that the month's limit cannot
// pay for one more hour.
func (s *Service) LaunchMachine(ctx context.Context, req LaunchRequest) (CloudMachine, error) {
	c, cr, err := s.connected(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	arch, ok := SystemArch(req.System)
	if !ok {
		return CloudMachine{}, fmt.Errorf("%w: the system must be linux-x64 or linux-arm64", ErrBadRequest)
	}
	if !contains(c.Limits.InstanceTypes, req.Type) || archOfType(req.Type) != arch {
		return CloudMachine{}, fmt.Errorf("%w: %s is not an allowed size for %s", ErrBadRequest, req.Type, req.System)
	}
	hourly, ok := HourlyPrice(req.Type)
	if !ok {
		return CloudMachine{}, fmt.Errorf("%w: no price is known for %s", ErrBadRequest, req.Type)
	}
	ms, err := s.Store.Machines(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	name, ok := machineName(req.Name)
	if !ok {
		return CloudMachine{}, fmt.Errorf("%w: a name has 1 to 40 letters, digits and dashes", ErrBadRequest)
	}
	m := CloudMachine{ID: newMachineID(), Name: name, Region: c.Region, Type: req.Type, Arch: arch, System: req.System, HourlyUSD: hourly}
	if m.Name == "" {
		m.Name = "aws-" + m.ID[3:9]
	}
	ms = append(ms, m)
	return s.startInstance(ctx, c, cr, ms, m.ID)
}

// StartMachine starts a new instance for a machine whose instance ended. The machine keeps its name and choices; the
// disk of the old instance is gone (decision 0010 Q-B).
func (s *Service) StartMachine(ctx context.Context, id string) (CloudMachine, error) {
	c, cr, err := s.connected(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	ms, err := s.Store.Machines(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	m, _ := find(ms, id)
	if m == nil {
		return CloudMachine{}, ErrNoSuchMachine
	}
	if m.State == MachineStarting || m.State == MachineRunning {
		return CloudMachine{}, ErrRunningAlready
	}
	return s.startInstance(ctx, c, cr, ms, id)
}

func (s *Service) startInstance(ctx context.Context, c Connection, cr Credentials, ms []CloudMachine, id string) (CloudMachine, error) {
	now := s.Deps.now()
	m, _ := find(ms, id)
	if RunningCount(ms) >= c.Limits.MaxRunners {
		return CloudMachine{}, ErrTooMany
	}
	if SpentUSD(ms, now)+m.HourlyUSD > c.Limits.MonthlyUSD {
		return CloudMachine{}, ErrOverLimit
	}
	if s.Join == nil || s.Deps.EC2 == nil {
		return CloudMachine{}, ErrNotConnected
	}
	script, err := s.Join(ctx, m.System)
	if err != nil {
		return CloudMachine{}, fmt.Errorf("making the join file: %w", err)
	}
	script = withHostname(script, m.Name)
	image, err := s.Deps.EC2.LatestImage(ctx, cr, m.Region, m.Arch)
	if err != nil {
		return CloudMachine{}, fmt.Errorf("finding the system image: %w", err)
	}
	// A cloud machine has no hard end time of its own: the idle hours and the monthly limit end it. The tag still gets a
	// far time, so a sweep that lost its records ends an instance that is a day old without a record.
	tags := Tags(c.ControllerID, m.ID, KindCloud, now.Add(24*time.Hour*31))
	in, err := s.Deps.EC2.Launch(ctx, cr, LaunchSpec{Region: m.Region, Type: m.Type, Arch: m.Arch, Image: image, UserData: script, Tags: tags})
	if err != nil {
		return CloudMachine{}, fmt.Errorf("starting the instance: %w", err)
	}
	m.Instance, m.State, m.Launched, m.Ended, m.EndedBy, m.LastJob = in.ID, MachineStarting, now, time.Time{}, "", now
	m.Spans = append(m.Spans, Span{Start: now, HourlyUSD: m.HourlyUSD})
	if err := s.Store.SaveMachines(ctx, ms); err != nil {
		return CloudMachine{}, err
	}
	return *m, nil
}

// TerminateMachine ends the instance of a machine. It refuses while a job runs on it (the owner waits or the job
// ends); the limit and the idle check end a machine by themselves without that refusal, because the limit is a limit.
func (s *Service) TerminateMachine(ctx context.Context, id string) (CloudMachine, error) {
	ms, err := s.Store.Machines(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	m, _ := find(ms, id)
	if m == nil {
		return CloudMachine{}, ErrNoSuchMachine
	}
	if m.State == MachineEnded || m.Instance == "" {
		return CloudMachine{}, fmt.Errorf("%w: its instance has ended already", ErrBadRequest)
	}
	if s.poolBusy(ctx, m.Name) {
		return CloudMachine{}, ErrJobRunning
	}
	return s.end(ctx, ms, id, EndedByOwner)
}

func (s *Service) end(ctx context.Context, ms []CloudMachine, id, why string) (CloudMachine, error) {
	_, cr, err := s.connected(ctx)
	if err != nil {
		return CloudMachine{}, err
	}
	m, _ := find(ms, id)
	if err := s.Deps.EC2.Terminate(ctx, cr, m.Region, []string{m.Instance}, false); err != nil {
		return CloudMachine{}, fmt.Errorf("ending the instance: %w", err)
	}
	closeMachine(m, s.Deps.now(), why)
	if err := s.Store.SaveMachines(ctx, ms); err != nil {
		return CloudMachine{}, err
	}
	return *m, nil
}

func closeMachine(m *CloudMachine, now time.Time, why string) {
	for i := range m.Spans {
		if m.Spans[i].End.IsZero() {
			m.Spans[i].End = now
		}
	}
	m.State, m.Instance, m.Ended, m.EndedBy = MachineEnded, "", now, why
}

func find(ms []CloudMachine, id string) (*CloudMachine, int) {
	for i := range ms {
		if ms[i].ID == id {
			return &ms[i], i
		}
	}
	return nil, -1
}

func contains(list []string, v string) bool {
	for _, x := range list {
		if x == v {
			return true
		}
	}
	return false
}

// Tick is the periodic work of the cloud machines: it marks an instance that AWS no longer has as ended, turns a
// starting machine into a running one, ends a machine with no job for the idle hours, ends every machine when the
// month's limit is passed, and then sweeps. It returns the ids it ended.
func (s *Service) Tick(ctx context.Context) ([]string, error) {
	c, cr, err := s.connected(ctx)
	if err != nil {
		if errors.Is(err, ErrNotConnected) {
			return nil, nil
		}
		return nil, err
	}
	ms, err := s.Store.Machines(ctx)
	if err != nil {
		return nil, err
	}
	now := s.Deps.now()
	have, err := s.Deps.EC2.Instances(ctx, cr, c.Region, c.ControllerID)
	if err != nil {
		return nil, err
	}
	alive := map[string]string{}
	for _, in := range have {
		alive[in.ID] = in.State
	}
	var ended []string
	over := SpentUSD(ms, now) >= c.Limits.MonthlyUSD
	idle := time.Duration(c.Limits.IdleHours) * time.Hour
	changed := false
	for i := range ms {
		m := &ms[i]
		if m.Instance == "" {
			continue
		}
		st, there := alive[m.Instance]
		switch {
		case !there || st == "terminated" || st == "shutting-down":
			closeMachine(m, now, EndedLost)
			changed = true
			continue
		case st == "running" && m.State == MachineStarting:
			m.State, changed = MachineRunning, true
		}
		if s.poolBusy(ctx, m.Name) {
			m.LastJob, changed = now, true
			if !over {
				continue
			}
		}
		why := ""
		switch {
		case over:
			why = EndedLimit
		case !m.LastJob.IsZero() && now.Sub(m.LastJob) >= idle:
			why = EndedIdle
		}
		if why == "" {
			continue
		}
		id := m.Instance
		if err := s.Deps.EC2.Terminate(ctx, cr, m.Region, []string{id}, false); err != nil {
			return ended, fmt.Errorf("ending %s: %w", id, err)
		}
		closeMachine(m, now, why)
		ended = append(ended, id)
		changed = true
	}
	if changed {
		if err := s.Store.SaveMachines(ctx, ms); err != nil {
			return ended, err
		}
	}
	swept, err := s.SweepOnce(ctx)
	return append(ended, swept...), err
}

// liveInstances is the Live of the sweep: an instance is wanted while a record names it.
func (s *Service) liveInstances(ctx context.Context) Live {
	ms, _ := s.Store.Machines(ctx)
	want := map[string]bool{}
	for _, m := range ms {
		if m.Instance != "" {
			want[m.Instance] = true
		}
	}
	return func(id string) bool { return want[id] }
}

// machineName returns the name the instance takes as its host name, so the pool's machine and this record share it.
// An empty name is allowed and is made from the id later.
func machineName(in string) (string, bool) {
	n := strings.ToLower(strings.TrimSpace(in))
	if n == "" {
		return "", true
	}
	if len(n) > 40 || strings.HasPrefix(n, "-") {
		return "", false
	}
	for _, r := range n {
		if (r < 'a' || r > 'z') && (r < '0' || r > '9') && r != '-' {
			return "", false
		}
	}
	return n, true
}

// withHostname puts the host name line after the script's first line (its #! line), so the agent that joins reports
// the name the record has. The name is checked by machineName, so it holds nothing a shell would read.
func withHostname(script, name string) string {
	line := "hostnamectl set-hostname " + name + " 2>/dev/null || hostname " + name + " 2>/dev/null || true\n"
	if strings.HasPrefix(script, "#!") {
		if i := strings.IndexByte(script, '\n'); i >= 0 {
			return script[:i+1] + line + script[i+1:]
		}
		return script + "\n" + line
	}
	return "#!/bin/sh\n" + line + script
}
