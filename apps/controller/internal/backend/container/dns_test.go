package container

import (
	"context"
	"slices"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

func TestParseDNSServersKeepsReachableAddressesOnce(t *testing.T) {
	got := ParseDNSServers([]string{"192.168.1.1, 192.168.1.1", "127.0.0.1", "::1", "0.0.0.0", "169.254.1.1", "fe80::1", "not-an-ip", "8.8.4.4;1.1.1.1"})
	want := []string{"192.168.1.1", "8.8.4.4", "1.1.1.1"}
	if !slices.Equal(got, want) {
		t.Fatalf("got %v want %v", got, want)
	}
	if got := ParseResolvConf("# c\nnameserver 10.0.0.1\nsearch lan\nnameserver 10.0.0.2\n"); !slices.Equal(got, []string{"10.0.0.1", "10.0.0.2"}) {
		t.Fatalf("resolv.conf: %v", got)
	}
}

func TestDNSArgsAreOnePairPerServer(t *testing.T) {
	if got := DNSArgs([]string{"10.0.0.1", "bad", "1.1.1.1"}); !slices.Equal(got, []string{"--dns", "10.0.0.1", "--dns", "1.1.1.1"}) {
		t.Fatalf("got %v", got)
	}
	if DNSArgs(nil) != nil {
		t.Fatal("no servers must add no flag")
	}
}

func TestRunArgsCarryTheDNSServers(t *testing.T) {
	a, err := PersistentRunArgs(PersistentSpec{ImageTag: "crsp-pool:abc", ImageKey: "abc", DNS: []string{"192.168.1.1", "1.1.1.1"}})
	if err != nil {
		t.Fatal(err)
	}
	if s := strings.Join(a, " "); !strings.Contains(s, "--dns 192.168.1.1 --dns 1.1.1.1") {
		t.Fatalf("persistent args lack --dns: %s", s)
	}
	a, err = PersistentRunArgs(PersistentSpec{ImageTag: "crsp-pool:abc", ImageKey: "abc"})
	if err != nil || slices.Contains(a, "--dns") {
		t.Fatalf("a healthy engine must keep its own resolver: %v %v", a, err)
	}
	p, err := RunArgs(PoolSpec{Owner: "luis-mc", Repo: "demo", ImageTag: "crsp-pool:abc", ImageKey: "abc", DNS: []string{"8.8.8.8"}})
	if err != nil || !slices.Contains(p, "--dns") {
		t.Fatalf("job pool args lack --dns: %v %v", p, err)
	}
}

func dnsRig(t *testing.T, mod func(*DNSConfig)) *rig {
	return newRig(t, func(c *Config) {
		c.DNS = DNSConfig{Host: func(context.Context) []string { return []string{"192.168.1.1", "127.0.0.1"} }}
		if mod != nil {
			mod(&c.DNS)
		}
	})
}

func TestProbeLeavesAHealthyEngineAlone(t *testing.T) {
	r := dnsRig(t, nil)
	res := r.b.ProbeDNS(context.Background(), "crsp-pool:abc")
	if !res.Probed || len(res.Failing) != 0 || res.Servers != nil || res.Unresolved {
		t.Fatalf("result %+v", res)
	}
	if len(r.f.probes) != 0 {
		t.Fatalf("a healthy engine needs no other resolver tried: %v", r.f.probes)
	}
}

func TestProbeTriesTheHostThenThePublicResolvers(t *testing.T) {
	r := dnsRig(t, nil)
	r.f.dnsBroken = []string{"static.rust-lang.org", "productionresultssa5.blob.core.windows.net"}
	r.f.dnsWorks = map[string]bool{"192.168.1.1": true, "1.1.1.1": true}
	res := r.b.ProbeDNS(context.Background(), "crsp-pool:abc")
	if !slices.Equal(res.Servers, []string{"192.168.1.1"}) || len(res.Failing) != 2 {
		t.Fatalf("host resolvers first: %+v", res)
	}
	r = dnsRig(t, nil)
	r.f.dnsBroken = []string{"static.rust-lang.org"}
	r.f.dnsWorks = map[string]bool{"1.1.1.1": true}
	res = r.b.ProbeDNS(context.Background(), "crsp-pool:abc")
	if !slices.Equal(res.Servers, []string{"1.1.1.1", "8.8.8.8"}) {
		t.Fatalf("public fallback: %+v", res)
	}
	if len(r.f.probes) != 2 || !slices.Equal(r.f.probes[0], []string{"192.168.1.1"}) {
		t.Fatalf("host was not tried first: %v", r.f.probes)
	}
}

func TestProbeUsesTheOwnersServersAlone(t *testing.T) {
	r := dnsRig(t, func(d *DNSConfig) { d.Servers = []string{"9.9.9.9"} })
	r.f.dnsBroken = []string{"static.rust-lang.org"}
	r.f.dnsWorks = map[string]bool{"9.9.9.9": true}
	res := r.b.ProbeDNS(context.Background(), "crsp-pool:abc")
	if !slices.Equal(res.Servers, []string{"9.9.9.9"}) || len(r.f.probes) != 1 {
		t.Fatalf("owner's list only: %+v %v", res, r.f.probes)
	}
}

func TestProbeReportsWhenNothingAnswersAndWhenSwitchedOff(t *testing.T) {
	r := dnsRig(t, nil)
	r.f.dnsBroken = []string{"static.rust-lang.org"}
	res := r.b.ProbeDNS(context.Background(), "crsp-pool:abc")
	if !res.Unresolved || res.Servers != nil {
		t.Fatalf("%+v", res)
	}
	r = dnsRig(t, func(d *DNSConfig) { d.Off = true })
	r.f.dnsBroken = []string{"static.rust-lang.org"}
	if res := r.b.ProbeDNS(context.Background(), "crsp-pool:abc"); res.Probed || len(r.f.probes) != 0 {
		t.Fatalf("off must not probe: %+v", res)
	}
}

func TestPersistentPoolIsCreatedWithWorkingResolvers(t *testing.T) {
	r := dnsRig(t, nil)
	r.f.dnsBroken = []string{"productionresultssa5.blob.core.windows.net"}
	r.f.dnsWorks = map[string]bool{"192.168.1.1": true}
	if _, err := r.b.StartPersistent(context.Background(), persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	args := strings.Join(r.f.containers[PersistentPool].args, " ")
	if !strings.Contains(args, "--dns 192.168.1.1") {
		t.Fatalf("the pool was made without the host's resolver: %s", args)
	}
}

// brokenPool makes the persistent pool on a healthy engine, then breaks the engine's
// resolver for the CNAME-chain name, as the PC of the owner does.
func brokenPool(t *testing.T) *rig {
	t.Helper()
	r := dnsRig(t, nil)
	if _, err := r.b.StartPersistent(context.Background(), persistentSpec(), backend.StartConfig{Registration: "reg-tok"}); err != nil {
		t.Fatal(err)
	}
	r.f.dnsBroken = []string{"static.rust-lang.org", "productionresultssa5.blob.core.windows.net"}
	r.f.dnsWorks = map[string]bool{"192.168.1.1": true}
	return r
}

func TestPoolsDNSNamesTheFailingNames(t *testing.T) {
	r := brokenPool(t)
	got, err := r.b.PoolsDNS(context.Background())
	if err != nil || len(got) != 1 || !got[0].Persistent || len(got[0].Failing) != 2 || len(got[0].Servers) != 0 {
		t.Fatalf("%+v %v", got, err)
	}
}

func TestFixPoolDNSMakesThePoolAgainWithWorkingResolvers(t *testing.T) {
	r := brokenPool(t)
	fixes, err := r.b.FixPoolDNS(context.Background())
	if err != nil || len(fixes) != 1 || !fixes[0].Recreated {
		t.Fatalf("%+v %v", fixes, err)
	}
	if args := strings.Join(r.f.containers[PersistentPool].args, " "); !strings.Contains(args, "--dns 192.168.1.1") {
		t.Fatalf("recreated without the resolver: %s", args)
	}
	got, _ := r.b.PoolsDNS(context.Background())
	if len(got) != 1 || len(got[0].Failing) != 0 || !slices.Equal(got[0].Servers, []string{"192.168.1.1"}) {
		t.Fatalf("after the fix: %+v", got)
	}
	if again, _ := r.b.FixPoolDNS(context.Background()); len(again) != 0 {
		t.Fatalf("a healthy pool needs no fix: %+v", again)
	}
}

func TestFixPoolDNSNeverStopsARunningJob(t *testing.T) {
	r := brokenPool(t)
	r.f.workers = 1
	fixes, err := r.b.FixPoolDNS(context.Background())
	if err != nil || len(fixes) != 1 || fixes[0].Recreated || !strings.Contains(fixes[0].Message, "job is running") {
		t.Fatalf("%+v %v", fixes, err)
	}
	if r.f.count("stop") != 0 || r.f.count("rm") != 0 {
		t.Fatalf("a busy pool was touched:\n%s", r.f.text())
	}
}

func TestFixPoolDNSLeavesThePoolWhenNoResolverHelps(t *testing.T) {
	r := brokenPool(t)
	r.f.dnsWorks = nil
	fixes, _ := r.b.FixPoolDNS(context.Background())
	if len(fixes) != 1 || fixes[0].Recreated || r.f.count("rm") != 0 {
		t.Fatalf("%+v", fixes)
	}
}

func TestHostDNSOnWindowsReadsTheAdaptersAndDropsDockersOwn(t *testing.T) {
	r := newRig(t, func(c *Config) { c.HostOS = "windows" })
	r.f.hostDNS = "192.168.65.7\n192.168.1.1\n"
	got := dropEngineInternal(ParseDNSServers(r.b.hostDNS(context.Background())))
	if !slices.Equal(got, []string{"192.168.1.1"}) {
		t.Fatalf("got %v", got)
	}
}
