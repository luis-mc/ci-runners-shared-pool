package agent_test

import (
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agent"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

func guestBox(virt string) *fakeProbeBase {
	b := linuxBox()
	b.cmds = []cmdRule{{prefix: []string{"systemd-detect-virt"}, res: load.Result{Out: virt + "\n"}, ok: true}}
	return b
}

func TestCheckGuestContainer(t *testing.T) {
	cases := []struct {
		name    string
		profile string
		keyctl  load.Result
		keyOK   bool
		nesting agent.Tri
		keyctlT agent.Tri
		hint    string
	}{
		{"both on", "lxc-container-default-with-nesting (enforce)", load.Result{Code: 0}, true, agent.Yes, agent.Yes, ""},
		{"nesting off", "lxc-container-default-cgns (enforce)", load.Result{Code: 0}, true, agent.No, agent.Yes, "Nesting and keyctl"},
		{"keyctl refused", "lxc-container-default-with-nesting (enforce)", load.Result{Code: 1, Out: "keyctl_read_alloc: Operation not permitted"}, true, agent.Yes, agent.No, "Nesting and keyctl"},
		{"nothing known", "unconfined", load.Result{}, false, agent.Unknown, agent.Unknown, "Nesting and keyctl"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			b := guestBox("lxc")
			b.files["/proc/self/attr/current"] = c.profile
			b.cmds = append(b.cmds, cmdRule{prefix: []string{"keyctl", "show"}, res: c.keyctl, ok: c.keyOK})
			g := agent.CheckGuest(fakeSys{b})
			if g.Virt != agent.VirtContainer || g.Nesting != c.nesting || g.Keyctl != c.keyctlT {
				t.Fatalf("got %+v", g)
			}
			if got := g.SettingHint(); got != c.hint {
				t.Fatalf("hint %q, want %q", got, c.hint)
			}
		})
	}
}

func TestCheckGuestVM(t *testing.T) {
	cases := []struct {
		name, model string
		want        agent.Tri
		hint        string
	}{
		{"default qemu cpu", "QEMU Virtual CPU version 2.5+", agent.No, "Processor type host"},
		{"kvm64", "Common KVM processor", agent.No, "Processor type host"},
		{"host cpu", "AMD Ryzen 7 5800X 8-Core Processor", agent.Yes, ""},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			b := guestBox("kvm")
			b.files["/proc/cpuinfo"] = "processor : 0\nmodel name : " + c.model + "\n"
			b.rw["/dev/kvm"] = c.want == agent.Yes
			g := agent.CheckGuest(fakeSys{b})
			if g.Virt != agent.VirtVM || g.CPUHost != c.want || g.SettingHint() != c.hint {
				t.Fatalf("got %+v hint %q", g, g.SettingHint())
			}
			if wantKVM := map[bool]agent.Tri{true: agent.Yes, false: agent.No}[c.want == agent.Yes]; g.KVM != wantKVM {
				t.Fatalf("kvm %v, want %v", g.KVM, wantKVM)
			}
		})
	}
}

func TestCheckGuestBareMetalAndOtherOS(t *testing.T) {
	g := agent.CheckGuest(fakeSys{guestBox("none")})
	if g.Virt != agent.VirtNone || g.SettingHint() != "" || g.KVM != agent.No {
		t.Fatalf("bare metal: %+v", g)
	}
	b := linuxBox()
	b.goos = "darwin"
	if g := agent.CheckGuest(fakeSys{b}); g.KVM != agent.Unknown || g.Virt != agent.VirtNone {
		t.Fatalf("mac: %+v", g)
	}
	if g := agent.CheckGuest(fakeSys{guestBox("docker")}); g.Virt != agent.VirtOther || g.SettingHint() != "" {
		t.Fatalf("docker: %+v", g)
	}
}
