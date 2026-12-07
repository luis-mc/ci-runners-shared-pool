package container

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
)

// PoolDNS is the DNS state of one running pool container, read from inside it.
type PoolDNS struct {
	Pool       string
	Persistent bool
	// Failing are the probe names the container's own resolver does not answer.
	Failing []string
	// Servers are the resolvers the container was made with (`--dns`); none means
	// the engine's own.
	Servers []string
}

// poolNames lists the pool containers that exist: the persistent pool, then the
// job pools (one per repository).
func (b *Backend) poolNames(ctx context.Context) ([]string, error) {
	var out []string
	if exists, _, _, err := b.poolState(ctx, PersistentPool); err != nil {
		return nil, err
	} else if exists {
		out = append(out, PersistentPool)
	}
	res, err := b.run(ctx, "ps", "-a", "--filter", "label="+LabelPool, "--format", "{{.Names}}")
	if err != nil {
		return nil, err
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("list pools: %s", b.redact(strings.TrimSpace(res.Stderr)))
	}
	for _, n := range strings.Fields(res.Stdout) {
		if n != PersistentPool {
			out = append(out, n)
		}
	}
	return out, nil
}

// PoolsDNS probes the resolver of every running pool container from inside it,
// as a job would. It changes nothing. A container that is not running is left out.
func (b *Backend) PoolsDNS(ctx context.Context) ([]PoolDNS, error) {
	names, err := b.poolNames(ctx)
	if err != nil {
		return nil, err
	}
	var out []PoolDNS
	for _, n := range names {
		if _, running, _, err := b.poolState(ctx, n); err != nil || !running {
			continue
		}
		p := PoolDNS{Pool: n, Persistent: IsPersistentPool(n)}
		for _, name := range DNSProbeNames {
			pctx, cancel := context.WithTimeout(ctx, dnsProbeTimeout)
			res, err := b.run(pctx, "exec", n, "getent", "ahostsv4", name)
			cancel()
			if err != nil || res.ExitCode != 0 || strings.TrimSpace(res.Stdout) == "" {
				p.Failing = append(p.Failing, name)
			}
		}
		if res, err := b.run(ctx, "inspect", "--format", "{{json .HostConfig.Dns}}", n); err == nil && res.ExitCode == 0 {
			var s []string
			if json.Unmarshal([]byte(strings.TrimSpace(res.Stdout)), &s) == nil {
				p.Servers = s
			}
		}
		out = append(out, p)
	}
	return out, nil
}

// DNSFix is what the fix did for one pool container.
type DNSFix struct {
	Pool string
	// Recreated is true when the container was made again with working resolvers.
	Recreated bool
	// Message is the one truthful line for the person.
	Message string
}

// FixPoolDNS makes again, with working resolvers, each pool container whose own
// resolver fails a probe name (CRSP719). The volumes, and so every runner folder,
// stay. A container with a job running is never touched: its line says so and the
// fix is run again when it is idle. When no resolver answers from the host or the
// public ones either, the container is not made again, because that would not help.
func (b *Backend) FixPoolDNS(ctx context.Context) ([]DNSFix, error) {
	pools, err := b.PoolsDNS(ctx)
	if err != nil {
		return nil, err
	}
	var out []DNSFix
	for _, p := range pools {
		if len(p.Failing) == 0 {
			continue
		}
		out = append(out, b.fixOne(ctx, p))
	}
	return out, nil
}

func (b *Backend) fixOne(ctx context.Context, p PoolDNS) DNSFix {
	f := DNSFix{Pool: p.Pool}
	b.mu.Lock()
	defer b.mu.Unlock()
	busy, err := b.busy(ctx, p.Pool)
	switch {
	case err != nil:
		f.Message = "not changed: " + b.redact(err.Error())
		return f
	case busy:
		f.Message = "a job is running in " + p.Pool + "; nothing was stopped. Run the fix again when it is idle."
		return f
	}
	res, err := b.run(ctx, "inspect", "--format", `{{.Config.Image}} {{index .Config.Labels "`+LabelPool+`"}}`, p.Pool)
	if err != nil || res.ExitCode != 0 {
		f.Message = "not changed: the container could not be read"
		return f
	}
	fields := strings.Fields(res.Stdout)
	if len(fields) == 0 || ValidateImageRef(fields[0]) != nil {
		f.Message = "not changed: the image of the container is not known"
		return f
	}
	image := fields[0]
	owner, repo := "", ""
	if !p.Persistent {
		if len(fields) < 2 {
			f.Message = "not changed: the repository of the container is not known"
			return f
		}
		owner, repo, _ = strings.Cut(fields[1], "/")
	}
	if pr := b.ProbeDNS(ctx, image); len(pr.Servers) == 0 {
		f.Message = "not changed: no resolver of this computer or of the public ones answers either, so a new container would fail the same way"
		return f
	}
	_, _, key, err := b.poolState(ctx, p.Pool)
	if err != nil {
		f.Message = "not changed: " + b.redact(err.Error())
		return f
	}
	var sw RefreshResult
	if err := b.swap(ctx, owner, repo, p.Pool, key, image, &sw); err != nil {
		f.Message = sw.Message
		if f.Message == "" {
			f.Message = "not changed: " + b.redact(err.Error())
		}
		return f
	}
	f.Recreated = true
	f.Message = p.Pool + " was made again with working resolvers"
	return f
}
