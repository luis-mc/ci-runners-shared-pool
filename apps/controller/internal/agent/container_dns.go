package agent

import (
	"context"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Container DNS (CRSP719): the machine report says which pool containers fail to
// resolve a CNAME-chain name or a blob host, and FixContainerDns makes them again
// with resolvers that work. The container backend does the work; this file is the
// link to the controller.

// ContainerDNSRunner is the part of ContainerRunners that reads and fixes the
// resolver of the pool containers.
type ContainerDNSRunner interface {
	PoolsDNS(ctx context.Context) ([]container.PoolDNS, error)
	FixPoolDNS(ctx context.Context) ([]container.DNSFix, error)
}

// dnsReportTTL is how long a probe result is reused: a probe of a broken
// resolver takes up to 20 s per name, so a report never waits for one.
const dnsReportTTL = 5 * time.Minute

// dnsCache keeps the last probe of the pool containers.
type dnsCache struct {
	mu         sync.Mutex
	at         time.Time
	rep        *agentv1.ContainerDnsReport
	refreshing bool
}

func (l *link) containerDNSRunner() ContainerDNSRunner {
	if cs, ok := l.cfg.Caches.(containerSource); ok && cs.ContainerRunners() != nil {
		r, _ := cs.ContainerRunners().(ContainerDNSRunner)
		return r
	}
	return nil
}

// dnsReportOf turns the probe result into the report.
func dnsReportOf(pools []container.PoolDNS) *agentv1.ContainerDnsReport {
	rep := &agentv1.ContainerDnsReport{Known: true}
	for _, p := range pools {
		rep.Pools = append(rep.Pools, &agentv1.PoolDnsReport{Pool: p.Pool, Persistent: p.Persistent, Failing: p.Failing, Servers: p.Servers})
	}
	return rep
}

// containerDNSReport gives the last probe and, when it is old, starts a new one in
// the background; the report that follows carries it.
func (l *link) containerDNSReport(ctx context.Context) *agentv1.ContainerDnsReport {
	r := l.containerDNSRunner()
	if r == nil {
		return nil
	}
	c := &l.dns
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.refreshing && time.Since(c.at) > dnsReportTTL {
		c.refreshing = true
		l.spawn(func() { l.refreshContainerDNS(ctx, r) })
	}
	return c.rep
}

func (l *link) refreshContainerDNS(ctx context.Context, r ContainerDNSRunner) {
	pctx, cancel := context.WithTimeout(ctx, 3*time.Minute)
	pools, err := r.PoolsDNS(pctx)
	cancel()
	c := &l.dns
	c.mu.Lock()
	c.refreshing = false
	c.at = time.Now()
	changed := false
	if err == nil {
		next := dnsReportOf(pools)
		changed = c.rep == nil || dnsReportKey(c.rep) != dnsReportKey(next)
		c.rep = next
	}
	c.mu.Unlock()
	if changed {
		l.reportMachine(ctx, "")
	}
}

func dnsReportKey(r *agentv1.ContainerDnsReport) string {
	var b strings.Builder
	for _, p := range r.GetPools() {
		b.WriteString(p.GetPool() + "|" + strings.Join(p.GetFailing(), ",") + "|" + strings.Join(p.GetServers(), ",") + ";")
	}
	return b.String()
}

// fixContainerDNS runs the fix and answers once. It never touches a pool with a
// job running: the answer then says to run it again when idle.
func (l *link) fixContainerDNS(ctx context.Context, m *agentv1.FixContainerDns) {
	res := &agentv1.FixResult{CommandId: m.GetCommandId()}
	r := l.containerDNSRunner()
	if r == nil {
		res.Outcome, res.Reason = FixNotSupported, "this machine has no container backend"
		l.answerFix(res)
		return
	}
	fctx, cancel := context.WithTimeout(ctx, FixLimit)
	defer cancel()
	fixes, err := r.FixPoolDNS(fctx)
	if err != nil {
		res.Outcome, res.Reason = FixFailed, err.Error()
		if fctx.Err() != nil {
			res.Reason = silentFixReason(l.cfg.sys(), "Docker")
		}
		l.answerFix(res)
		return
	}
	// Probe again now, so the report the Doctor reads is the truth after the fix.
	l.dns.mu.Lock()
	l.dns.at = time.Time{}
	l.dns.mu.Unlock()
	var lines []string
	done := true
	for _, f := range fixes {
		lines = append(lines, f.Message)
		done = done && f.Recreated
	}
	switch {
	case len(fixes) == 0:
		res.Outcome, res.Reason = FixDone, "every pool container resolves the probe names already"
	case done:
		res.Outcome, res.Reason = FixDone, strings.Join(lines, "; ")
	default:
		res.Outcome, res.Reason = FixFailed, strings.Join(lines, "; ")
	}
	l.spawn(func() { l.reportMachine(ctx, "") })
	l.answerFix(res)
}
