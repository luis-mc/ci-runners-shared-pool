package machines

import (
	"reflect"
	"testing"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

func TestFactChanges(t *testing.T) {
	docker := func(usable bool, v string) []Backend {
		return []Backend{{Name: "persistent", Present: true, Usable: true}, {Name: "docker", Present: true, Usable: usable, Version: v}}
	}
	base := Facts{HostName: "box", OSName: "Ubuntu", OSVersion: "24.04", Cores: 4, MemoryBytes: 32 << 30, DiskFreeBytes: 200 << 30, AgentVersion: "1.0.0"}
	moved := base
	moved.DiskFreeBytes, moved.DetectedAt = 190<<30, moved.DetectedAt.Add(1)
	hw := base
	hw.Cores = 8
	memSmall, memBig := base, base
	memSmall.MemoryBytes, memBig.MemoryBytes = base.MemoryBytes-(64<<20), 16<<30
	upd := base
	upd.AgentVersion = "1.1.0"
	cases := []struct {
		name         string
		oldF, newF   Facts
		oldB, newB   []Backend
		want         []string
		wantSentence string
	}{
		{"nothing but free disk and time", base, moved, docker(true, "27"), docker(true, "27"), nil, ""},
		{"docker stopped", base, base, docker(true, "27"), docker(false, "27"), []string{"Docker stopped"}, "GameRoomPC: Docker stopped"},
		{"docker back", base, base, docker(false, "27"), docker(true, "27"), []string{"Docker is running again"}, "GameRoomPC: Docker is running again"},
		{"docker version", base, base, docker(true, "27"), docker(true, "28"), []string{"Docker updated to 28"}, ""},
		{"hardware", base, hw, docker(true, "27"), docker(true, "27"), []string{"hardware changed (processor cores)"}, ""},
		{"small memory change", base, memSmall, docker(true, "27"), docker(true, "27"), nil, ""},
		{"memory", base, memBig, docker(true, "27"), docker(true, "27"), []string{"hardware changed (memory)"}, "GameRoomPC: hardware changed (memory)"},
		{"agent version", base, upd, docker(true, "27"), docker(true, "27"), []string{"agent updated to 1.1.0"}, ""},
	}
	for _, c := range cases {
		got := factChanges(c.oldF, c.oldB, c.newF, c.newB)
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %v want %v", c.name, got, c.want)
		}
		if c.wantSentence != "" {
			if s := factsSentence("GameRoomPC", got); s != c.wantSentence {
				t.Errorf("%s: sentence %q want %q", c.name, s, c.wantSentence)
			}
		}
	}
}

func TestNetworkFactsStoredButNoAuditRow(t *testing.T) {
	old := Facts{HostName: "box"}
	nu := FactsFromProto(&agentv1.Facts{HostName: "box", MacAddresses: []string{"aa:bb:cc:dd:ee:ff"}, IpAddresses: []string{"192.168.1.4"}})
	if nu.MACAddresses[0] != "aa:bb:cc:dd:ee:ff" || nu.IPAddresses[0] != "192.168.1.4" {
		t.Fatalf("%v", nu)
	}
	if got := factChanges(old, nil, nu, nil); len(got) != 0 {
		t.Fatalf("a changed address must not write an audit row: %v", got)
	}
}
