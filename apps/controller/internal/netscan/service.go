package netscan

import (
	"context"
	"errors"
	"fmt"
	"net/netip"
	"sort"
	"strconv"
	"sync"
	"sync/atomic"
	"time"
)

// Errors the API turns into its envelope.
var (
	// ErrNotAllowed: the person has not allowed the scan (D802). Scanning needs consent.
	ErrNotAllowed = errors.New("scanning the network is not allowed")
	// ErrBlocked: the operating system's firewall blocked the scan (Windows).
	ErrBlocked = errors.New("the firewall blocked the scan")
	// ErrNotFound: no such scan.
	ErrNotFound = errors.New("no such scan")
	// ErrNoAnswer: the probed address did not answer.
	ErrNoAnswer = errors.New("nothing answered")
)

// Source says who scans (D703): the controller when it sees the network, else a pool machine on it, else nobody.
type Source struct {
	Kind string // controller, machine or none
	Name string
}

// Network is every network call of a scan. The real one asks TCP ports; tests pass a fake.
type Network interface {
	// Preflight returns ErrBlocked when the operating system refuses the scan.
	Preflight(ctx context.Context) error
	// Probe looks at one address. ok is false when nothing answered.
	Probe(ctx context.Context, a netip.Addr) (Host, bool)
}

// Vantage says which network sees which range.
type Vantage interface {
	// Default is the range of the controller's own network; ok is false when it has none.
	Default() (Range, bool)
	// Pick says who scans r and through which Network (nil for Kind none).
	Pick(r Range) (Source, Network)
}

// PoolMachine is what the pool knows about a machine at an address.
type PoolMachine struct {
	ID, Name, OS, Arch string
	// Virt, SettingHint and SettingKnown come from the agent's guest checks (agent.CheckGuest).
	Virt         string
	SettingHint  string
	SettingKnown bool
}

// Pool looks a pool machine up by address; nil means the pool has none.
type Pool interface {
	AtAddress(addr string) (PoolMachine, bool)
}

// Store keeps the person's permission and the machines they ignored (D709, D802). It survives a restart when the
// implementation does.
type Store interface {
	Enabled() bool
	SetEnabled(on bool)
	Ignored() []Found
	Ignore(f Found)
	Unignore(id string)
}

// Scan is one scan as the page reads it.
type Scan struct {
	ID      string
	State   string // scanning, done, stopped
	Network string
	Scanned int
	Total   int
	Found   []Found
	Skipped int
	Source  Source
}

// Config builds a Service.
type Config struct {
	Store   Store
	Vantage Vantage
	Pool    Pool
	// Workers is how many addresses are asked at once; 0 is 64.
	Workers int
}

// Service runs scans. It is safe for concurrent use.
type Service struct {
	cfg     Config
	seq     atomic.Int64
	mu      sync.Mutex
	scans   map[string]*run
	last    []Found // what the latest finished scan found, for Rescan
	lastRng Range
	blocked bool
}

type run struct {
	mu      sync.Mutex
	scan    Scan
	cancel  context.CancelFunc
	stopped bool
}

// New returns a Service.
func New(cfg Config) *Service {
	if cfg.Workers <= 0 {
		cfg.Workers = 64
	}
	return &Service{cfg: cfg, scans: map[string]*run{}}
}

// Enabled says whether the person allowed scanning.
func (s *Service) Enabled() bool { return s.cfg.Store.Enabled() }

// SetEnabled saves the permission.
func (s *Service) SetEnabled(on bool) { s.cfg.Store.SetEnabled(on) }

// FirewallBlocked says the last scan was blocked by the firewall.
func (s *Service) FirewallBlocked() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.blocked
}

// StartRequest is POST /network-scan.
type StartRequest struct {
	// Range is a typed private range; empty scans the controller's own network.
	Range string
	// Rescan asks again at the machines found before (a Mac whose Remote Login was turned on).
	Rescan bool
}

// Start begins a scan and returns it with nothing found yet. It needs consent, a private range of at most 1,024
// addresses, and a firewall that lets the scan through. The scan goes on in the background until it is done or stopped.
func (s *Service) Start(req StartRequest) (Scan, error) {
	if !s.Enabled() {
		return Scan{}, ErrNotAllowed
	}
	rng, err := s.rangeFor(req)
	if err != nil {
		return Scan{}, err
	}
	src, net := s.cfg.Vantage.Pick(rng)
	ctx, cancel := context.WithCancel(context.Background())
	if net != nil {
		if perr := net.Preflight(ctx); perr != nil {
			cancel()
			if errors.Is(perr, ErrBlocked) {
				s.setBlocked(true)
				return Scan{}, ErrBlocked
			}
			return Scan{}, perr
		}
	}
	s.setBlocked(false)
	addrs := s.addressesFor(rng, req.Rescan)
	id := "scan-" + strconv.FormatInt(s.seq.Add(1), 10)
	r := &run{cancel: cancel, scan: Scan{ID: id, State: "scanning", Network: rng.Label(), Total: len(addrs), Source: src}}
	if net == nil || len(addrs) == 0 {
		r.scan.State, r.scan.Total = "done", rngTotal(net, len(addrs))
	}
	s.mu.Lock()
	s.scans[id] = r
	s.lastRng = rng
	s.mu.Unlock()
	if r.scan.State == "done" {
		cancel()
		return r.snapshot(), nil
	}
	go s.execute(ctx, r, net, addrs)
	return r.snapshot(), nil
}

// rngTotal is the total of a scan nobody can run: with no network the page shows 0 of the range, not a fake count.
func rngTotal(net Network, n int) int {
	if net == nil {
		return 0
	}
	return n
}

func (s *Service) rangeFor(req StartRequest) (Range, error) {
	if req.Range != "" {
		return ParseRange(req.Range)
	}
	if req.Rescan {
		s.mu.Lock()
		last := s.lastRng
		s.mu.Unlock()
		if last.Prefix.IsValid() {
			return last, nil
		}
	}
	if r, ok := s.cfg.Vantage.Default(); ok {
		return r, nil
	}
	return Range{}, &RangeError{Message: "crsp cannot see a network from here. Type a range like 192.168.1.0/24."}
}

// addressesFor is the whole range, or on Rescan the addresses found before inside it.
func (s *Service) addressesFor(rng Range, rescan bool) []netip.Addr {
	if !rescan {
		return rng.Addresses()
	}
	s.mu.Lock()
	last := append([]Found(nil), s.last...)
	s.mu.Unlock()
	var out []netip.Addr
	for _, f := range last {
		if a, err := netip.ParseAddr(f.Address); err == nil && rng.Prefix.Contains(a) {
			out = append(out, a)
		}
	}
	if len(out) == 0 {
		return rng.Addresses()
	}
	return out
}

func (s *Service) setBlocked(b bool) {
	s.mu.Lock()
	s.blocked = b
	s.mu.Unlock()
}

// execute asks the addresses with a bounded number of workers.
func (s *Service) execute(ctx context.Context, r *run, net Network, addrs []netip.Addr) {
	defer r.cancel()
	jobs := make(chan netip.Addr)
	var wg sync.WaitGroup
	ignored := map[string]bool{}
	for _, f := range s.cfg.Store.Ignored() {
		ignored[f.ID] = true
	}
	for range min(s.cfg.Workers, len(addrs)) {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for a := range jobs {
				s.probeOne(ctx, r, net, a, ignored)
			}
		}()
	}
feed:
	for _, a := range addrs {
		select {
		case jobs <- a:
		case <-ctx.Done():
			break feed
		}
	}
	close(jobs)
	wg.Wait()
	r.mu.Lock()
	if r.stopped {
		r.scan.State = "stopped"
	} else {
		r.scan.State = "done"
	}
	sort.Slice(r.scan.Found, func(i, j int) bool { return addrLess(r.scan.Found[i].Address, r.scan.Found[j].Address) })
	found := append([]Found(nil), r.scan.Found...)
	r.mu.Unlock()
	s.mu.Lock()
	s.last = found
	s.mu.Unlock()
}

func (s *Service) probeOne(ctx context.Context, r *run, net Network, a netip.Addr, ignored map[string]bool) {
	h, ok := net.Probe(ctx, a)
	if ctx.Err() != nil {
		return
	}
	var f Found
	var runnable bool
	if ok {
		h.Address = a.String()
		s.applyPool(&h)
		f, runnable = Classify(h)
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	r.scan.Scanned++
	switch {
	case !ok:
	case !runnable:
		r.scan.Skipped++
	case ignored[f.ID]:
	default:
		r.scan.Found = append(r.scan.Found, f)
	}
}

// applyPool merges what the pool knows of the machine at this address (its id, name and the agent's guest checks).
func (s *Service) applyPool(h *Host) {
	if s.cfg.Pool == nil {
		return
	}
	m, ok := s.cfg.Pool.AtAddress(h.Address)
	if !ok {
		return
	}
	h.MachineID, h.Virt, h.SettingHint, h.SettingKnown = m.ID, m.Virt, m.SettingHint, m.SettingKnown
	if m.Name != "" {
		h.Name = m.Name
	}
	if h.OS == "" {
		h.OS = m.OS
	}
	if h.Arch == "" {
		h.Arch = m.Arch
	}
}

func addrLess(a, b string) bool {
	x, ex := netip.ParseAddr(a)
	y, ey := netip.ParseAddr(b)
	if ex != nil || ey != nil {
		return a < b
	}
	return x.Less(y)
}

func (r *run) snapshot() Scan {
	r.mu.Lock()
	defer r.mu.Unlock()
	out := r.scan
	out.Found = append([]Found(nil), r.scan.Found...)
	sort.Slice(out.Found, func(i, j int) bool { return addrLess(out.Found[i].Address, out.Found[j].Address) })
	return out
}

// Get reads a scan as it is now.
func (s *Service) Get(id string) (Scan, error) {
	s.mu.Lock()
	r := s.scans[id]
	s.mu.Unlock()
	if r == nil {
		return Scan{}, ErrNotFound
	}
	return r.snapshot(), nil
}

// Stop ends a scan. It keeps what it found and reads state stopped.
func (s *Service) Stop(id string) error {
	s.mu.Lock()
	r := s.scans[id]
	s.mu.Unlock()
	if r == nil {
		return ErrNotFound
	}
	r.mu.Lock()
	if r.scan.State == "scanning" {
		r.stopped = true
		r.scan.State = "stopped"
	}
	r.mu.Unlock()
	r.cancel()
	return nil
}

// Probe looks at one typed address. It needs consent like a scan (D802).
func (s *Service) Probe(ctx context.Context, address string) (Found, error) {
	if !s.Enabled() {
		return Found{}, ErrNotAllowed
	}
	a, err := ParseAddress(address)
	if err != nil {
		return Found{}, err
	}
	rng := Range{Prefix: netip.PrefixFrom(a, 32)}
	_, net := s.cfg.Vantage.Pick(rng)
	if net == nil {
		return Found{}, noAnswer(a)
	}
	h, ok := net.Probe(ctx, a)
	if !ok {
		return Found{}, noAnswer(a)
	}
	h.Address = a.String()
	s.applyPool(&h)
	f, _ := Classify(h)
	return f, nil
}

// NoAnswerError is the 404 of a probe, with the words.
type NoAnswerError struct{ Address string }

func (e *NoAnswerError) Error() string {
	return fmt.Sprintf("Nothing answered at %s. Check the address and that the machine is on.", e.Address)
}

// Is makes errors.Is(err, ErrNoAnswer) true.
func (e *NoAnswerError) Is(t error) bool { return t == ErrNoAnswer }

func noAnswer(a netip.Addr) error { return &NoAnswerError{Address: a.String()} }

// Ignored lists the machines the person ignored (D709).
func (s *Service) Ignored() []Found { return s.cfg.Store.Ignored() }

// Ignore remembers a found machine; every later scan leaves it out.
func (s *Service) Ignore(f Found) []Found {
	s.cfg.Store.Ignore(f)
	return s.cfg.Store.Ignored()
}

// Unignore takes a machine back.
func (s *Service) Unignore(id string) []Found {
	s.cfg.Store.Unignore(id)
	return s.cfg.Store.Ignored()
}

// Wait blocks until the scan has left "scanning" or the timeout runs out; tests use it instead of sleeping on a clock.
func (s *Service) Wait(id string, timeout time.Duration) (Scan, error) {
	deadline := time.Now().Add(timeout)
	for {
		sc, err := s.Get(id)
		if err != nil || sc.State != "scanning" || time.Now().After(deadline) {
			return sc, err
		}
		time.Sleep(time.Millisecond)
	}
}
