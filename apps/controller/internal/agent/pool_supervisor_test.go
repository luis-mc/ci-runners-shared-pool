package agent

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
)

type beatPool struct {
	dnsPool
	age   time.Duration
	known bool
	err   error
}

func (b *beatPool) SupervisorBeatAge(context.Context) (time.Duration, bool, error) {
	return b.age, b.known, b.err
}

// CRSP965: the report carries the age of the supervisor's last tick; a Docker
// that no longer answers keeps the last beat and counts the time since.
func TestSupervisorBeatAgeGrowsWhenDockerStopsAnswering(t *testing.T) {
	p := &beatPool{age: 3 * time.Second, known: true}
	l, _ := newFixLink(&fixSys{goos: "linux"}, Config{Caches: FoundRunners{Container: p}})
	now := time.Now()
	if age, ok := l.beatAge(t.Context(), p, now); !ok || age != 3*time.Second {
		t.Fatalf("%s %v", age, ok)
	}
	p.err = errors.New("docker exec did not answer")
	if age, ok := l.beatAge(t.Context(), p, now.Add(5*time.Minute)); !ok || age != 5*time.Minute+3*time.Second {
		t.Fatalf("%s %v", age, ok)
	}
	p.err, p.known = nil, false
	if _, ok := l.beatAge(t.Context(), p, now); ok {
		t.Fatal("a pool that stopped has no beat")
	}
}

func TestMachineReportCarriesTheSupervisorBeat(t *testing.T) {
	p := &beatPool{dnsPool: dnsPool{pools: []container.PoolDNS{}}, age: 10 * time.Minute, known: true}
	l, s := newFixLink(&fixSys{goos: "linux"}, Config{Caches: FoundRunners{Container: p}})
	l.reportMachine(t.Context(), "")
	l.bg.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	if got := s.msgs[0].GetMachineReport().GetPoolSupervisor().GetBeatAgeSeconds(); got != 600 {
		t.Fatalf("beat age %d", got)
	}
}

func TestPoolLockupsKeepsTheLinesAboutThePoolsProcesses(t *testing.T) {
	log := "[ 1.0] watchdog: BUG: soft lockup - CPU#3 stuck for 22s! [basename:4711]\n" +
		"[ 2.0] watchdog: BUG: soft lockup - CPU#1 stuck for 22s! [mysqld:12]\n" +
		"[ 3.0] something else [bash:1]\n"
	got := poolLockups(log)
	if len(got) != 1 || got[0] != "[ 1.0] watchdog: BUG: soft lockup - CPU#3 stuck for 22s! [basename:4711]" {
		t.Fatalf("%q", got)
	}
}
