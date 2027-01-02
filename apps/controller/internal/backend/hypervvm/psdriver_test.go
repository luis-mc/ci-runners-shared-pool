package hypervvm_test

import (
	"context"
	"net/netip"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

type recCmd struct {
	calls []sys.Command
	out   map[string]string // substring of the script -> stdout
	fail  string            // substring of the script that exits 1
}

func (r *recCmd) Run(_ context.Context, c sys.Command) (sys.Result, error) {
	r.calls = append(r.calls, c)
	if r.fail != "" && strings.Contains(c.Stdin, r.fail) {
		return sys.Result{ExitCode: 1, Stderr: "boom"}, nil
	}
	for k, v := range r.out {
		if strings.Contains(c.Stdin, k) {
			return sys.Result{Stdout: v}, nil
		}
	}
	return sys.Result{}, nil
}

// R5.18: a value never joins the script text; it travels in the environment.
func TestPSDriverValuesGoInEnvNotScript(t *testing.T) {
	rc := &recCmd{out: map[string]string{"New-VM": "11111111-2222-3333-4444-555555555555\n"}}
	p := &hypervvm.PSDriver{Cmd: rc}
	evil := `x'; Remove-Item C:\ -Recurse; '`
	ref, err := p.NewVM(context.Background(), hypervvm.VMSpec{Name: "crsp-job-" + evil, JobID: "j", Owner: "a", CPUs: 2, MemoryMB: 4096, Disk: `D:\vm\a.vhdx`, Switch: "crsp-nat"})
	if err != nil || ref.ID != "11111111-2222-3333-4444-555555555555" {
		t.Fatalf("%v %+v", err, ref)
	}
	c := rc.calls[0]
	if strings.Contains(c.Stdin, "Remove-Item C") || strings.Contains(c.Stdin, "4096") {
		t.Fatalf("a value is in the script: %s", c.Stdin)
	}
	if c.Env["CRSP_MEM_MB"] != "4096" || c.Env["CRSP_CPUS"] != "2" || !strings.Contains(c.Env["CRSP_NOTES"], hypervvm.Marker) {
		t.Fatalf("env %v", c.Env)
	}
	for _, want := range []string{"-Generation 2", "ExposeVirtualizationExtensions $false", "-CheckpointType Disabled"} {
		if !strings.Contains(c.Stdin, want) {
			t.Fatalf("script lacks %q", want)
		}
	}
}

func TestPSDriverFenceOrderAndCleanup(t *testing.T) {
	rc := &recCmd{}
	p := &hypervvm.PSDriver{Cmd: rc}
	rules := hypervvm.BuildFence(hypervvm.FenceSpec{Allowed: []netip.AddrPort{netip.MustParseAddrPort("10.1.1.5:443")}})
	if err := p.ApplyFence(context.Background(), hypervvm.VMRef{ID: "i", Name: "crsp-job-a"}, rules); err != nil {
		t.Fatal(err)
	}
	if len(rc.calls) != len(rules) {
		t.Fatalf("%d calls for %d rules", len(rc.calls), len(rules))
	}
	if rc.calls[0].Env["CRSP_ACTION"] != "Allow" || rc.calls[0].Env["CRSP_WEIGHT"] != "1000" || rc.calls[1].Env["CRSP_WEIGHT"] != "999" {
		t.Fatalf("first calls %v %v", rc.calls[0].Env, rc.calls[1].Env)
	}
	// A failing rule removes what was made, and reports the rule.
	rc2 := &recCmd{fail: "Add-VMNetworkAdapterExtendedAcl"}
	err := (&hypervvm.PSDriver{Cmd: rc2}).ApplyFence(context.Background(), hypervvm.VMRef{Name: "n"}, rules)
	if err == nil || !strings.Contains(err.Error(), "rule 1") {
		t.Fatalf("got %v", err)
	}
	last := rc2.calls[len(rc2.calls)-1]
	if !strings.Contains(last.Stdin, "Remove-VMNetworkAdapterExtendedAcl") {
		t.Fatalf("no cleanup: %s", last.Stdin)
	}
}

func TestPSDriverListReadsOneAndMany(t *testing.T) {
	one := `{"id":"1","name":"crsp-job-a","notes":"crsp-job-vm;owner=a;job=a","running":true,"memory_mb":8192,"disks":["D:\\a.vhdx"]}`
	rc := &recCmd{out: map[string]string{"Get-VM": one}}
	l, err := (&hypervvm.PSDriver{Cmd: rc}).List(context.Background())
	if err != nil || len(l) != 1 || !hypervvm.IsOurs(l[0]) || l[0].MemoryMB != 8192 {
		t.Fatalf("%v %+v", err, l)
	}
	rc.out["Get-VM"] = "[" + one + "," + one + "]"
	if l, _ = (&hypervvm.PSDriver{Cmd: rc}).List(context.Background()); len(l) != 2 {
		t.Fatalf("%+v", l)
	}
	rc.out["Get-VM"] = ""
	if l, err = (&hypervvm.PSDriver{Cmd: rc}).List(context.Background()); err != nil || len(l) != 0 {
		t.Fatalf("%v %+v", err, l)
	}
}

func TestPSDriverHostStates(t *testing.T) {
	cases := map[string]string{
		`{"feature":"Disabled","service":"","switch":false}`:       "feature is off",
		`{"feature":"Enabled","service":"Stopped","switch":false}`: "restart may be pending",
		`{"feature":"Enabled","service":"Running","switch":true}`:  "",
	}
	for out, reason := range cases {
		h, err := (&hypervvm.PSDriver{Cmd: &recCmd{out: map[string]string{"Get-WindowsOptionalFeature": out}}}).Host(context.Background())
		if err != nil {
			t.Fatal(err)
		}
		if reason == "" && !h.Enabled || reason != "" && (h.Enabled || !strings.Contains(h.Reason, reason)) {
			t.Fatalf("%s -> %+v", out, h)
		}
	}
}

func TestPSDriverDialNeedsDialer(t *testing.T) {
	if _, err := (&hypervvm.PSDriver{}).Dial(context.Background(), hypervvm.VMRef{}); err == nil {
		t.Fatal("want ErrNotSupported")
	}
}

func TestPSDriverFreeBytesAndDisks(t *testing.T) {
	rc := &recCmd{out: map[string]string{"SizeRemaining": "12345\n", "Get-ChildItem": `"D:\\vm\\a.crsp-job.vhdx"`}}
	p := &hypervvm.PSDriver{Cmd: rc}
	n, err := p.FreeBytes(context.Background(), `D:\vm`)
	if err != nil || n != 12345 {
		t.Fatalf("%v %d", err, n)
	}
	d, err := p.ListDisks(context.Background(), `D:\vm`)
	if err != nil || len(d) != 1 {
		t.Fatalf("%v %v", err, d)
	}
}
