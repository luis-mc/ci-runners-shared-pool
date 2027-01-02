package health

import (
	"context"
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

const (
	dfVolumesKey = "docker system df -v --format {{json .}}"
	dockerJobKey = "docker ps -q --filter label=crsp.docker-job"
)

// testdata/system-df-v.json is what Docker 29 answered on a real engine.
func realDFVolumes(t *testing.T) string {
	t.Helper()
	b, err := os.ReadFile("testdata/system-df-v.json")
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

// CRSP969
func TestParseVolumesOfRealDockerOutput(t *testing.T) {
	list, ok := parseVolumes("WARNING: something\n" + realDFVolumes(t))
	if !ok || len(list) != 3 {
		t.Fatalf("%v %v", ok, list)
	}
	home := list[0]
	if home.Name != "crsp-acme-web-home" || home.Kind != "home" || home.Pool != "crsp-acme-web" || home.Bytes != 5243000 || !home.SizeKnown || home.InUse || !home.MadeByCrsp {
		t.Fatalf("home: %v", home)
	}
	job, plain := list[1], list[2]
	if job.Kind != "docker_job" || !job.MadeByCrsp || job.Pool != "" {
		t.Fatalf("docker job: %v", job)
	}
	// An unlabelled volume is listed as not made by crsp.
	if plain.Name != "plainvol" || plain.Kind != "other" || plain.MadeByCrsp || !plain.InUse {
		t.Fatalf("unlabelled: %v", plain)
	}
}

func TestParseVolumesKindsAndBadAnswers(t *testing.T) {
	list, ok := parseVolumes(`{"Volumes":[{"Name":"crsp-pgdata-crsp-acme-web","Labels":"","Links":"1","Size":"N/A"}]}`)
	if !ok || list[0].Kind != "database" || list[0].Pool != "crsp-acme-web" || !list[0].MadeByCrsp || list[0].SizeKnown {
		t.Fatalf("%v %v", ok, list)
	}
	for _, out := range []string{"", "Cannot connect", `{"Images":[]}`, `{"Volumes":[`} {
		if _, ok := parseVolumes(out); ok {
			t.Errorf("%q was read", out)
		}
	}
}

func TestVolumeSizesWaitForNoJobAndKeepTheLastGoodRead(t *testing.T) {
	f := newFake("linux")
	f.runs["docker system df --format {{.Type}}|{{.Size}}"] = Result{Out: "Images|1GB\n"}
	f.runs[dfVolumesKey] = Result{Out: realDFVolumes(t)}
	f.runs[dockerJobKey] = Result{Out: "abc\n"}
	pool := &agentv1.PoolUseHealth{Known: true}
	m := NewMonitor(Config{Env: f, Sync: true, PoolUse: func() *agentv1.PoolUseHealth { return pool }})
	read := func() *agentv1.DockerUseHealth { return m.Collect(context.Background()).DockerUse }

	// A Docker job runs: nothing is read.
	if d := read(); d.Volumes != nil || d.VolumesUnknownReason != volumesNotYet || d.ImagesBytes != 1e9 {
		t.Fatalf("%v", d)
	}
	// A pool container runs a job: still nothing.
	delete(f.runs, dockerJobKey)
	pool = &agentv1.PoolUseHealth{Known: true, Containers: []*agentv1.PoolContainerUse{{Name: "a", JobRunning: true}}}
	if d := read(); d.Volumes != nil {
		t.Fatalf("%v", d)
	}
	// Idle: the read that was due happens at once.
	pool = &agentv1.PoolUseHealth{Known: true}
	first := read()
	at := f.now.UnixMilli()
	if len(first.Volumes) != 3 || first.VolumesReadUnixMs != at || first.VolumesUnknownReason != "" {
		t.Fatalf("%v", first)
	}
	// A slow engine: the last sizes stay with their time, and the reason says why.
	delete(f.runs, dfVolumesKey)
	f.now = f.now.Add(29 * time.Minute)
	if d := read(); d.VolumesUnknownReason != "" {
		t.Fatalf("read again before 30 minutes: %v", d)
	}
	f.now = f.now.Add(2 * time.Minute)
	if d := read(); len(d.Volumes) != 3 || d.VolumesReadUnixMs != at || !strings.Contains(d.VolumesUnknownReason, "did not answer") {
		t.Fatalf("%v", d)
	}
}

func TestVolumeListIsBounded(t *testing.T) {
	var rows []string
	for i := range maxVolumes + 5 {
		rows = append(rows, fmt.Sprintf(`{"Name":"v%03d","Links":"0","Size":"%dB"}`, i, i))
	}
	f := newFake("linux")
	f.runs[dfVolumesKey] = Result{Out: `{"Volumes":[` + strings.Join(rows, ",") + `]}`}
	v := NewMonitor(Config{Env: f, Sync: true}).readVolumes(nil)
	if len(v.list) != maxVolumes || v.omitted != 5 || v.list[0].Bytes != maxVolumes+4 {
		t.Fatalf("%d %d %v", len(v.list), v.omitted, v.list[0])
	}
}
