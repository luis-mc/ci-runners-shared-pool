package container

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobneed"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// svcFake is a container runtime for the job services: it keeps the service
// containers it started and answers health probes from a script.
type svcFake struct {
	mu      sync.Mutex
	calls   []string
	ctrs    map[string]bool
	nets    map[string]bool
	jobs    map[string]string // container or network name -> job label
	healthy bool
}

func (f *svcFake) Run(_ context.Context, _ map[string]string, args ...string) (jobsvc.Result, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls = append(f.calls, strings.Join(args, " "))
	switch {
	case args[0] == "network" && args[1] == "create":
		f.nets[args[len(args)-1]] = true
		f.jobs[args[len(args)-1]] = jobLabel(args)
	case args[0] == "network" && args[1] == "rm":
		delete(f.nets, args[2])
	case args[0] == "run":
		for i, a := range args {
			if a == "--name" {
				f.ctrs[args[i+1]] = true
				f.jobs[args[i+1]] = jobLabel(args)
			}
		}
	case args[0] == "exec":
		if !f.healthy {
			return jobsvc.Result{ExitCode: 1, Stderr: "refused"}, nil
		}
	case args[0] == "ps" && args[1] == "-a" && args[2] != "-q":
		var keys []string
		for n := range f.ctrs {
			keys = append(keys, f.jobs[n])
		}
		return jobsvc.Result{Stdout: strings.Join(keys, "\n")}, nil
	case args[0] == "network" && args[1] == "ls":
		var keys []string
		for n := range f.nets {
			keys = append(keys, f.jobs[n])
		}
		return jobsvc.Result{Stdout: strings.Join(keys, "\n")}, nil
	case args[0] == "ps" && args[2] == "-q":
		var ids []string
		for n := range f.ctrs {
			if contains(args, "label="+jobsvc.LabelJob+"="+f.jobs[n]) {
				ids = append(ids, n)
			}
		}
		return jobsvc.Result{Stdout: strings.Join(ids, "\n")}, nil
	case args[0] == "rm":
		for _, n := range args[3:] {
			delete(f.ctrs, n)
		}
	}
	return jobsvc.Result{}, nil
}

func jobLabel(args []string) string {
	for i, a := range args {
		if v, ok := strings.CutPrefix(a, jobsvc.LabelJob+"="); ok && i > 0 && args[i-1] == "--label" {
			return v
		}
	}
	return ""
}

func withServices(f *svcFake) func(*Config) {
	return func(c *Config) {
		c.Services = func(pool string) *jobsvc.Runtime {
			return &jobsvc.Runtime{Engine: f, Pool: pool, Tries: 2, Wait: func(context.Context, time.Duration) error { return nil }}
		}
	}
}

func newSvcFake(healthy bool) *svcFake {
	return &svcFake{ctrs: map[string]bool{}, nets: map[string]bool{}, jobs: map[string]string{}, healthy: healthy}
}

func TestJobServicesStartBeforeStepsAndEndWithTheJob(t *testing.T) {
	sf := newSvcFake(true)
	r := newRig(t, withServices(sf))
	s := r.specWith("j1", func(s *backend.RunnerSpec) {
		s.Pool.Services = []jobsvc.Spec{{Name: "redis"}, {Name: "q", Image: "rabbitmq:3", Port: 5672, HostEnv: "Q_HOST"}}
	})
	h, err := r.startSpec(s)
	if err != nil {
		t.Fatal(err)
	}
	st := startCall(r.f)
	has(t, st, "-e CRSP_SERVICES_ENV_FILE=/home/runner/jobs/j1/services.env")
	file := r.pool("app").files["/home/runner/jobs/j1/services.env"]
	has(t, file, "REDIS_URL=redis://:", "@crsp-svc-j1-redis:6379/0", "Q_HOST=crsp-svc-j1-q")
	if len(sf.ctrs) != 2 || !sf.nets["crsp-svcnet-j1"] {
		t.Fatalf("services %v nets %v", sf.ctrs, sf.nets)
	}
	for _, c := range r.f.calls {
		hasNot(t, c, "REDIS_URL=redis")
	}
	if len(r.learn) == 0 {
		t.Error("the redactor did not learn the generated password")
	}
	if err := r.b.CleanUp(context.Background(), h); err != nil {
		t.Fatal(err)
	}
	if len(sf.ctrs) != 0 || len(sf.nets) != 0 {
		t.Fatalf("left behind: %v %v", sf.ctrs, sf.nets)
	}
}

func TestJobServicesThatNeverGetHealthyStopTheStartWithAClearError(t *testing.T) {
	sf := newSvcFake(false)
	r := newRig(t, withServices(sf))
	s := r.specWith("j2", func(s *backend.RunnerSpec) { s.Pool.Services = []jobsvc.Spec{{Name: "mongodb"}} })
	_, err := r.startSpec(s)
	if err == nil || !errors.Is(errors.Unwrap(err), jobsvc.ErrNotHealthy) && !strings.Contains(err.Error(), "mongodb did not answer after 2 tries") {
		t.Fatalf("err %v", err)
	}
	if len(sf.ctrs) != 0 || len(sf.nets) != 0 {
		t.Fatalf("left behind: %v %v", sf.ctrs, sf.nets)
	}
	// The runner never started: no start call carries the job.
	hasNot(t, r.f.text(), "Runner.Listener --jitconfig")
}

func TestPostgresAloneNeedsNoServiceContainer(t *testing.T) {
	if wantsServices(backend.RunnerSpec{Pool: backend.PoolSetup{Services: []jobsvc.Spec{{Name: "postgres"}}}}) {
		t.Fatal("postgres is the pool's database")
	}
	if !wantsServices(backend.RunnerSpec{Pool: backend.PoolSetup{Services: []jobsvc.Spec{{Name: "postgres"}, {Name: "mysql"}}}}) {
		t.Fatal("mysql needs a container")
	}
}

func TestCleanUpSweepsLeftoversOfACrashedJob(t *testing.T) {
	sf := newSvcFake(true)
	r := newRig(t, withServices(sf))
	// a job that crashed: containers and network are there, its folder is not
	sf.ctrs["crsp-svc-dead-redis"], sf.nets["crsp-svcnet-dead"] = true, true
	sf.jobs["crsp-svc-dead-redis"], sf.jobs["crsp-svcnet-dead"] = "dead", "dead"
	s := r.specWith("j3", func(s *backend.RunnerSpec) { s.Pool.Services = []jobsvc.Spec{{Name: "redis"}} })
	if _, err := r.startSpec(s); err != nil {
		t.Fatal(err)
	}
	if sf.ctrs["crsp-svc-dead-redis"] {
		t.Fatal("the leftover of the crashed job was not swept")
	}
}

// LOOK444 (D778): the services of a job follow from its workflow's images.
func TestApplyNeedPlansServicesAndTheDatabaseFromTheImages(t *testing.T) {
	var none backend.RunnerSpec
	if got := applyNeed(none); got.Pool.Database != nil || len(got.Pool.Services) != 0 {
		t.Fatalf("a spec with no need changed: %+v", got.Pool)
	}
	r := backend.RunnerSpec{Need: &jobneed.Need{Images: []string{"postgres:16", "docker.io/library/redis:7", "acme/unknown:1"}},
		Pool: backend.PoolSetup{Services: []jobsvc.Spec{{Name: "mysql"}}}}
	got := applyNeed(r)
	var names []string
	for _, s := range got.Pool.Services {
		names = append(names, s.Name)
	}
	if strings.Join(names, ",") != "mysql,postgres,redis" {
		t.Fatalf("services = %v", names)
	}
	if got.Pool.Database == nil {
		t.Fatal("a Postgres image did not turn the database on")
	}
	if !wantsServices(got) {
		t.Fatal("redis and mysql need containers")
	}
	// A database the repository declared is kept.
	r.Pool.Database = &backend.PoolDatabase{CreateDB: true}
	if d := applyNeed(r).Pool.Database; d == nil || !d.CreateDB {
		t.Fatalf("declared database lost: %+v", d)
	}
}

func TestStartedJobGetsTheServicesOfItsNeed(t *testing.T) {
	sf := newSvcFake(true)
	r := newRig(t, withServices(sf))
	s := r.specWith("j9", func(s *backend.RunnerSpec) { s.Need = &jobneed.Need{Images: []string{"redis:7"}} })
	if _, err := r.startSpec(s); err != nil {
		t.Fatal(err)
	}
	has(t, startCall(r.f), "-e CRSP_SERVICES_ENV_FILE=/home/runner/jobs/j9/services.env")
	if len(sf.ctrs) != 1 {
		t.Fatalf("service containers %v", sf.ctrs)
	}
}

func TestJobWithNoNeedStartsNoService(t *testing.T) {
	sf := newSvcFake(true)
	r := newRig(t, withServices(sf))
	s := r.specWith("j10", func(s *backend.RunnerSpec) { s.Need = &jobneed.Need{} })
	if _, err := r.startSpec(s); err != nil {
		t.Fatal(err)
	}
	hasNot(t, startCall(r.f), "CRSP_SERVICES_ENV_FILE")
	if len(sf.ctrs) != 0 {
		t.Fatalf("service containers %v", sf.ctrs)
	}
}

func TestCacheEnvFollowsTheCacheKindsOfTheNeed(t *testing.T) {
	keys := func(uses ...string) string {
		return strings.Join(cacheEnvKeys(backend.RunnerSpec{Need: &jobneed.Need{Uses: uses}}), ",")
	}
	if got := len(cacheEnvKeys(backend.RunnerSpec{})); got != 5 {
		t.Fatalf("unknown need: %d keys, want all 5", got)
	}
	if got := keys(); got != "" {
		t.Fatalf("no cache use: %q", got)
	}
	tool := runnercache.EnvToolQuota + "," + runnercache.EnvBudget + "," + runnercache.EnvAlert
	if got := keys("actions/setup-node@v4"); got != tool {
		t.Fatalf("setup action: %q, want %q", got, tool)
	}
	rust := keys("dtolnay/rust-toolchain@stable")
	for _, k := range []string{runnercache.EnvToolQuota, runnercache.EnvRustCap, runnercache.EnvRustKeyCap} {
		if !strings.Contains(rust, k) {
			t.Fatalf("rust: %q lacks %s", rust, k)
		}
	}
	if got := keys("actions/cache@v4"); got != runnercache.EnvBudget+","+runnercache.EnvAlert {
		t.Fatalf("actions cache: %q", got)
	}
}
