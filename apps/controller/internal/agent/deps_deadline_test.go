package agent

import (
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/depsetup"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
)

// hungSys is a machine whose docker command never ends.
type hungSys struct {
	OSSys
	goos    string
	release chan struct{}
}

func (h hungSys) GOOS() string       { return h.goos }
func (h hungSys) Exists(string) bool { return false }
func (h hungSys) Run([]string) (load.Result, bool) {
	<-h.release
	return load.Result{}, false
}

// A hung engine gives a report that says the engine does not answer, within the deadline (CRSP665).
func TestDetectDepsWithinAnswersWhenTheEngineHangs(t *testing.T) {
	for _, goos := range []string{"linux", "windows", "darwin"} {
		h := hungSys{goos: goos, release: make(chan struct{})}
		start := time.Now()
		rep := detectDepsWithin(h, "linux", "ephemeral", 100*time.Millisecond)
		close(h.release)
		if time.Since(start) > 2*time.Second {
			t.Fatalf("%s: took %s", goos, time.Since(start))
		}
		var engine bool
		for _, it := range rep.GetItems() {
			if it.GetState() == depsetup.StateStopped && it.GetDetail() == EngineNoAnswer {
				engine = true
			}
		}
		if !engine {
			t.Fatalf("%s: no stopped engine item that says it does not answer: %v", goos, rep.GetItems())
		}
	}
}
