package container

import (
	"context"
	"net/netip"
	"os"
	"runtime"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// Container DNS (CRSP719). Docker Desktop answers the containers of a Windows PC
// through its own resolver (192.168.65.7). On some networks that resolver times
// out for names that end in a CNAME chain (static.rust-lang.org, the Azure blob
// hosts of the runner's log upload) while raw queries to a public resolver, and
// the host itself, answer. A container made with that resolver then cannot
// download a toolchain, and its job logs never upload. Before a pool container is
// made the engine's resolver is probed; when it fails for a probe name, the
// container is made with resolvers that work.

// DNSProbeNames are the names the probe resolves: one that ends in a CNAME chain
// and the blob host the runner uploads job logs to.
var DNSProbeNames = []string{"static.rust-lang.org", "productionresultssa5.blob.core.windows.net"}

// DefaultDNSFallback are the public resolvers tried after the host's own.
var DefaultDNSFallback = []string{"1.1.1.1", "8.8.8.8"}

// dnsProbeTimeout bounds one name: the engine's resolver takes 10 s to give up.
const dnsProbeTimeout = 20 * time.Second

// DNSConfig tells the backend which resolvers a pool container may be given.
type DNSConfig struct {
	// Servers are the resolvers the owner chose in settings. When set, they are the
	// only candidate: the host's own and the public ones are not tried.
	Servers []string
	// Fallback are the public resolvers; nil is DefaultDNSFallback.
	Fallback []string
	// Host reads the host's own DNS servers; nil reads them from the system.
	Host func(ctx context.Context) []string
	// Off turns the probe off: containers keep the engine's resolver.
	Off bool
}

// DNSResult is what the probe found for one image.
type DNSResult struct {
	// Probed is false when the probe did not run (switched off, no image).
	Probed bool
	// Failing are the probe names the engine's own resolver did not answer.
	Failing []string
	// Servers are the resolvers the container is made with; nil keeps the engine's.
	Servers []string
	// Unresolved is true when the engine's resolver failed and no candidate worked.
	Unresolved bool
}

// EnvDNS is the setting of the resolvers for pool containers: a list of
// addresses, separated by commas, that replaces the host's and the public ones;
// "off" turns the probe off. It is read where the container backend is built.
const EnvDNS = "CRSP_CONTAINER_DNS"

// DNSConfigFromEnv reads EnvDNS.
func DNSConfigFromEnv(getenv func(string) string) DNSConfig {
	v := strings.TrimSpace(getenv(EnvDNS))
	if strings.EqualFold(v, "off") {
		return DNSConfig{Off: true}
	}
	return DNSConfig{Servers: ParseDNSServers([]string{v})}
}

// ParseDNSServers cleans a list of resolver addresses: only IP addresses stay, no
// loopback, unspecified or link-local one (a container cannot reach the host's
// loopback), each once.
func ParseDNSServers(in []string) []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range in {
		for _, f := range strings.FieldsFunc(s, func(r rune) bool { return r == ',' || r == ' ' || r == ';' || r == '\n' || r == '\r' || r == '\t' }) {
			a, err := netip.ParseAddr(strings.TrimSpace(f))
			if err != nil || a.IsLoopback() || a.IsUnspecified() || a.IsLinkLocalUnicast() || a.IsMulticast() {
				continue
			}
			k := a.String()
			if !seen[k] {
				seen[k] = true
				out = append(out, k)
			}
		}
	}
	return out
}

// DNSArgs are the `docker run` arguments of a list of resolvers.
func DNSArgs(servers []string) []string {
	var a []string
	for _, s := range ParseDNSServers(servers) {
		a = append(a, "--dns", s)
	}
	return a
}

// probeArgs is one `docker run` that resolves name with getent, as the job would,
// through the given resolvers (none: the engine's own).
func probeArgs(image, name string, servers []string) []string {
	a := []string{"run", "--rm", "--pull", "never", "--network", "bridge"}
	a = append(a, DNSArgs(servers)...)
	return append(a, "--entrypoint", "getent", image, "ahostsv4", name)
}

// failingNames resolves each probe name and returns the ones that fail.
func (b *Backend) failingNames(ctx context.Context, image string, servers []string) []string {
	var bad []string
	for _, n := range DNSProbeNames {
		pctx, cancel := context.WithTimeout(ctx, dnsProbeTimeout)
		res, err := b.run(pctx, probeArgs(image, n, servers)...)
		cancel()
		if err != nil || res.ExitCode != 0 || strings.TrimSpace(res.Stdout) == "" {
			bad = append(bad, n)
		}
	}
	return bad
}

// ProbeDNS runs the probe on image and picks the resolvers a new pool container
// is made with. It never fails: a probe that cannot run leaves the container with
// the engine's resolver, as before.
func (b *Backend) ProbeDNS(ctx context.Context, image string) DNSResult {
	c := b.cfg.DNS
	if c.Off || image == "" {
		return DNSResult{}
	}
	res := DNSResult{Probed: true}
	if res.Failing = b.failingNames(ctx, image, nil); len(res.Failing) == 0 {
		return res
	}
	for _, cand := range b.dnsCandidates(ctx) {
		if len(b.failingNames(ctx, image, cand)) == 0 {
			res.Servers = cand
			b.log("dns", "the engine's resolver did not answer for "+strings.Join(res.Failing, ", ")+"; the pool container is made with "+strings.Join(cand, ", "))
			return res
		}
	}
	res.Unresolved = true
	b.log("dns", "no resolver answers for "+strings.Join(res.Failing, ", ")+"; the pool container keeps the engine's resolver")
	return res
}

// dnsCandidates lists the resolver sets to try, best first: the owner's choice
// alone, else the host's own servers, then the public ones.
func (b *Backend) dnsCandidates(ctx context.Context) [][]string {
	c := b.cfg.DNS
	if s := ParseDNSServers(c.Servers); len(s) > 0 {
		return [][]string{s}
	}
	var out [][]string
	host := c.Host
	if host == nil {
		host = b.hostDNS
	}
	if s := dropEngineInternal(ParseDNSServers(host(ctx))); len(s) > 0 {
		out = append(out, s)
	}
	fb := c.Fallback
	if fb == nil {
		fb = DefaultDNSFallback
	}
	if s := ParseDNSServers(fb); len(s) > 0 {
		out = append(out, s)
	}
	return out
}

// dropEngineInternal removes the engine's own resolver address (Docker Desktop
// 192.168.65.x): it is the one that failed.
func dropEngineInternal(in []string) []string {
	var out []string
	for _, s := range in {
		if !strings.HasPrefix(s, "192.168.65.") {
			out = append(out, s)
		}
	}
	return out
}

// windowsDNSCommand lists the IPv4 DNS servers of the host's adapters.
var windowsDNSCommand = sys.Command{Name: "powershell.exe", Args: []string{"-NoProfile", "-NonInteractive", "-Command",
	"Get-DnsClientServerAddress -AddressFamily IPv4 | ForEach-Object { $_.ServerAddresses } | Sort-Object -Unique"}}

// hostDNS reads the host's own DNS servers: the adapters' on Windows, else
// /etc/resolv.conf.
func (b *Backend) hostDNS(ctx context.Context) []string {
	goos := b.cfg.HostOS
	if goos == "" {
		goos = runtime.GOOS
	}
	if goos != "windows" {
		return SystemDNSServers(ctx)
	}
	res, err := b.d.Cmd.Run(ctx, windowsDNSCommand)
	if err != nil || res.ExitCode != 0 {
		return nil
	}
	return strings.Fields(res.Stdout)
}

// SystemDNSServers reads the host's own resolvers from /etc/resolv.conf. On
// Windows the agent wiring replaces it with the adapters' servers.
func SystemDNSServers(context.Context) []string {
	b, err := os.ReadFile("/etc/resolv.conf")
	if err != nil {
		return nil
	}
	return ParseResolvConf(string(b))
}

// ParseResolvConf reads the nameserver lines.
func ParseResolvConf(text string) []string {
	var out []string
	for _, l := range strings.Split(text, "\n") {
		f := strings.Fields(l)
		if len(f) >= 2 && f[0] == "nameserver" {
			out = append(out, f[1])
		}
	}
	return out
}
