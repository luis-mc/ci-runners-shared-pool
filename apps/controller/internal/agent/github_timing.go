package agent

import (
	"context"
	"crypto/tls"
	"net"
	"sync"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// GitHub timing (CRSP832): how long this process takes to resolve and connect to
// GitHub. It is measured inside the agent, not by a shell, because the slowness of
// a runner service can differ from the one a person sees at a prompt.

// githubHost is the host the probe reaches; it is the API the runner talks to.
const githubHost = "api.github.com"

// githubTimingTTL is how long a probe is reused.
const githubTimingTTL = 5 * time.Minute

// TimingProbe measures the DNS lookup and the TLS connect to host:443.
type TimingProbe func(ctx context.Context, host string) (dns, tlsConnect time.Duration, err error)

// githubTimingCache keeps the last probe.
type githubTimingCache struct {
	mu         sync.Mutex
	at         time.Time
	rep        *agentv1.GithubTimingReport
	refreshing bool
}

// ProbeGithub is the real probe: a lookup with the process's own resolver, then a
// TLS handshake to the first address.
func ProbeGithub(ctx context.Context, host string) (time.Duration, time.Duration, error) {
	t0 := time.Now()
	addrs, err := net.DefaultResolver.LookupHost(ctx, host)
	dns := time.Since(t0)
	if err != nil {
		return dns, 0, err
	}
	t1 := time.Now()
	d := tls.Dialer{NetDialer: &net.Dialer{}, Config: &tls.Config{MinVersion: tls.VersionTLS12, ServerName: host}}
	c, err := d.DialContext(ctx, "tcp", net.JoinHostPort(addrs[0], "443"))
	tlsT := time.Since(t1)
	if err != nil {
		return dns, tlsT, err
	}
	_ = c.Close()
	return dns, tlsT, nil
}

// githubTimingReport gives the last probe and, when it is old, starts a new one in
// the background; the report that follows carries it.
func (l *link) githubTimingReport(ctx context.Context) *agentv1.GithubTimingReport {
	probe := l.cfg.TimingProbe
	if probe == nil {
		return nil // the agent binary sets ProbeGithub; a test brings its own probe
	}
	c := &l.ghTiming
	c.mu.Lock()
	defer c.mu.Unlock()
	if !c.refreshing && time.Since(c.at) > githubTimingTTL {
		c.refreshing = true
		l.spawn(func() { l.refreshGithubTiming(ctx, probe) })
	}
	return c.rep
}

func (l *link) refreshGithubTiming(ctx context.Context, probe TimingProbe) {
	pctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	dns, tlsT, err := probe(pctx, githubHost)
	cancel()
	rep := &agentv1.GithubTimingReport{Known: true, DnsMs: dns.Milliseconds(), TlsMs: tlsT.Milliseconds()}
	if err != nil {
		rep.Error = l.cfg.redactor().Redact(err.Error())
	}
	c := &l.ghTiming
	c.mu.Lock()
	c.refreshing = false
	c.at = time.Now()
	changed := c.rep == nil || c.rep.GetError() != rep.GetError() || slow(c.rep) != slow(rep)
	c.rep = rep
	c.mu.Unlock()
	if changed {
		l.reportMachine(ctx, "")
	}
}

// slow is the verdict the Doctor draws from a report, here only to decide whether a
// new probe is worth a new report.
func slow(r *agentv1.GithubTimingReport) bool {
	return r.GetDnsMs()+r.GetTlsMs() > 3000
}
