package checks

import (
	"context"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

type dnsSource struct {
	sts []doctor.ContainerDNSState
	err error
}

func (d dnsSource) ContainerDNS(context.Context) ([]doctor.ContainerDNSState, error) {
	return d.sts, d.err
}

func dnsMachine(name string) doctor.Machine {
	m := healthyMachine()
	m.ID, m.Name, m.OS = name, name, "windows"
	return m
}

// CRSP719: the evidence of the owner's PC: Docker Desktop's resolver does not
// answer the CNAME-chain name or the blob host.
func TestContainerDNSWarnsWithTheFailingNamesAndOffersTheFix(t *testing.T) {
	src := dnsSource{sts: []doctor.ContainerDNSState{
		{Machine: dnsMachine("pc"), CanFix: true, Pools: []doctor.ContainerDNSPool{
			{Pool: "crsp-persistent-pool", Persistent: true, Failing: []string{"static.rust-lang.org", "productionresultssa5.blob.core.windows.net"}}}},
		{Machine: dnsMachine("ok"), Pools: []doctor.ContainerDNSPool{{Pool: "crsp-persistent-pool"}}},
		{Machine: dnsMachine("none")},
	}}
	fs := run(t, doctor.Env{Fleet: &fleet{machines: []doctor.Machine{dnsMachine("pc")}}, ContainerDNS: src}, "machine.container.dns")
	got := map[string]doctor.Finding{}
	for _, f := range fs {
		got[f.Subject.Name] = f
	}
	if len(got) != 2 {
		t.Fatalf("a machine with no pool container has no finding: %+v", fs)
	}
	w := got["pc"]
	if w.Severity != doctor.Warn || !strings.Contains(w.Title, "static.rust-lang.org") || !strings.Contains(w.Detail, "productionresultssa5.blob.core.windows.net") ||
		!strings.Contains(w.Detail, "crsp-persistent-pool") || w.Fix.Text == "" {
		t.Fatalf("warning %+v", w)
	}
	if got["ok"].Severity != doctor.OK {
		t.Fatalf("ok %+v", got["ok"])
	}
}

func TestContainerDNSSkipsWithoutASource(t *testing.T) {
	fs := run(t, doctor.Env{Fleet: &fleet{}}, "machine.container.dns")
	if len(fs) != 1 || fs[0].Severity != doctor.Skip {
		t.Fatalf("%+v", fs)
	}
}
