package agent

import (
	"context"
	"errors"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// dnsPool is a container backend that only answers the resolver calls.
type dnsPool struct {
	ContainerRunners
	pools []container.PoolDNS
	fixes []container.DNSFix
	err   error
	fixed int
}

func (d *dnsPool) PoolsDNS(context.Context) ([]container.PoolDNS, error) { return d.pools, d.err }
func (d *dnsPool) FixPoolDNS(context.Context) ([]container.DNSFix, error) {
	d.fixed++
	return d.fixes, d.err
}

func dnsLink(p *dnsPool) (*link, *sent) {
	return newFixLink(&fixSys{goos: "linux"}, Config{Caches: FoundRunners{Container: p}})
}

func TestContainerDNSReportNamesTheFailingPool(t *testing.T) {
	rep := dnsReportOf([]container.PoolDNS{{Pool: "crsp-persistent-pool", Persistent: true, Failing: []string{"static.rust-lang.org"}}})
	if !rep.GetKnown() || len(rep.GetPools()) != 1 || !rep.GetPools()[0].GetPersistent() || rep.GetPools()[0].GetFailing()[0] != "static.rust-lang.org" {
		t.Fatalf("%v", rep)
	}
}

func TestMachineReportCarriesContainerDNS(t *testing.T) {
	p := &dnsPool{pools: []container.PoolDNS{{Pool: "crsp-persistent-pool", Persistent: true, Failing: []string{"x"}}}}
	l, s := dnsLink(p)
	l.reportMachine(t.Context(), "")
	// The probe runs in the background; the report that follows carries it.
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	if first := s.msgs[0].GetMachineReport(); !first.GetContainerDnsFix() {
		t.Fatalf("an agent with a container backend must say it can fix DNS: %v", first)
	}
	last := s.msgs[len(s.msgs)-1].GetMachineReport()
	if len(last.GetContainerDns().GetPools()) != 1 {
		t.Fatalf("report after the probe: %v", last)
	}
}

// slowHeal is a service heal that, the first time it runs, waits for the DNS probe to end and then for
// another report to be sent (at most slowHealWait), as a heal that takes long on a busy machine does
// (Windows CI): the report built around it is the slow one.
type slowHeal struct {
	probed chan struct{}
	sent   chan struct{} // a report went out
	first  atomic.Bool
}

const slowHealWait = 300 * time.Millisecond

func (h *slowHeal) HealServices(ctx context.Context) ([]backend.ServiceHealth, error) {
	if h.first.CompareAndSwap(false, true) {
		select {
		case <-h.probed:
		case <-time.After(10 * time.Second):
		}
		select {
		case <-h.sent:
		case <-time.After(slowHealWait):
		}
	}
	return nil, nil
}

// probeSignal is a dnsPool whose probe tells when it has answered.
type probeSignal struct {
	*dnsPool
	probed chan struct{}
}

func (p probeSignal) PoolsDNS(ctx context.Context) ([]container.PoolDNS, error) {
	defer close(p.probed)
	return p.dnsPool.PoolsDNS(ctx)
}

// A report built before the probe ended but slow to finish must not be the last one sent: the controller
// would keep the machine without the DNS answer until the next probe.
func TestSlowReportDoesNotReplaceTheOneWithTheProbe(t *testing.T) {
	probed := make(chan struct{})
	p := probeSignal{dnsPool: &dnsPool{pools: []container.PoolDNS{{Pool: "crsp-persistent-pool", Persistent: true, Failing: []string{"x"}}}}, probed: probed}
	out := make(chan struct{}, 1)
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{Caches: FoundRunners{Container: p}, Healer: &slowHeal{probed: probed, sent: out}})
	record := l.out
	l.out = func(m *agentv1.SessionRequest) error {
		err := record(m)
		select {
		case out <- struct{}{}:
		default:
		}
		return err
	}
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	last := s.msgs[len(s.msgs)-1].GetMachineReport()
	if len(last.GetContainerDns().GetPools()) != 1 {
		t.Fatalf("the last report must carry the probe: %v", last)
	}
}

func TestFixContainerDNSAnswersTruthfully(t *testing.T) {
	cases := []struct {
		name    string
		p       *dnsPool
		outcome string
		reason  string
	}{
		{"nothing to fix", &dnsPool{}, FixDone, "already"},
		{"fixed", &dnsPool{fixes: []container.DNSFix{{Pool: "a", Recreated: true, Message: "a was made again with working resolvers"}}}, FixDone, "made again"},
		{"a job runs", &dnsPool{fixes: []container.DNSFix{{Pool: "a", Message: "a job is running in a; nothing was stopped"}}}, FixFailed, "nothing was stopped"},
		{"engine error", &dnsPool{err: errors.New("no engine")}, FixFailed, "no engine"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			l, s := dnsLink(c.p)
			l.fixContainerDNS(t.Context(), &agentv1.FixContainerDns{CommandId: "d1"})
			r := s.fix(t)
			if r.GetOutcome() != c.outcome || !strings.Contains(r.GetReason(), c.reason) || r.GetCommandId() != "d1" {
				t.Fatalf("%s: %v", c.name, r)
			}
		})
	}
}

func TestFixContainerDNSWithoutABackendIsNotSupported(t *testing.T) {
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{})
	l.fixContainerDNS(t.Context(), &agentv1.FixContainerDns{CommandId: "d2"})
	if r := s.fix(t); r.GetOutcome() != FixNotSupported {
		t.Fatalf("%v", r)
	}
}
