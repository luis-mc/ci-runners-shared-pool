package jobsvc

import (
	"context"
	"errors"
	"strings"
	"sync"
	"testing"
	"time"
)

// fakeEngine is a container runtime in memory: it records the calls, keeps the
// containers and networks it was told about, and answers health probes from a
// script.
type fakeEngine struct {
	mu      sync.Mutex
	calls   [][]string
	secrets []map[string]string
	ctrs    map[string]map[string]string // name -> labels
	nets    map[string]map[string]string
	healthy int // probes that fail before one passes; -1 never passes
	probes  int
	failRun string              // a docker verb that exits 1 ("run")
	members map[string][]string // network -> names of the containers on it
}

func newFake() *fakeEngine {
	return &fakeEngine{ctrs: map[string]map[string]string{}, nets: map[string]map[string]string{}, members: map[string][]string{}}
}

func labelsOf(args []string) map[string]string {
	m := map[string]string{}
	for i, a := range args {
		if a == "--label" && i+1 < len(args) {
			k, v, _ := strings.Cut(args[i+1], "=")
			m[k] = v
		}
	}
	return m
}

func (f *fakeEngine) Run(_ context.Context, env map[string]string, args ...string) (Result, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls = append(f.calls, args)
	f.secrets = append(f.secrets, env)
	switch {
	case args[0] == "network" && args[1] == "create":
		f.nets[args[len(args)-1]] = labelsOf(args)
	case args[0] == "network" && args[1] == "rm":
		delete(f.nets, args[2])
		delete(f.members, args[2])
	case args[0] == "network" && args[1] == "connect":
		f.members[args[2]] = append(f.members[args[2]], args[3])
	case args[0] == "network" && args[1] == "disconnect":
		// The real engine logs an error for a container that is not on the network.
		if !contains(f.members[args[3]], args[4]) {
			return Result{ExitCode: 1, Stderr: "container " + args[4] + " is not connected to the network " + args[3]}, nil
		}
		var rest []string
		for _, n := range f.members[args[3]] {
			if n != args[4] {
				rest = append(rest, n)
			}
		}
		f.members[args[3]] = rest
	case args[0] == "network" && args[1] == "inspect":
		if _, ok := f.nets[args[len(args)-1]]; !ok {
			return Result{ExitCode: 1, Stderr: "Error: No such network"}, nil
		}
		return Result{Stdout: strings.Join(f.members[args[len(args)-1]], " ") + " "}, nil
	case args[0] == "run":
		if f.failRun != "" {
			return Result{ExitCode: 1, Stderr: "boom " + env["MYSQL_ROOT_PASSWORD"]}, nil
		}
		name := ""
		for i, a := range args {
			if a == "--name" {
				name = args[i+1]
			}
		}
		f.ctrs[name] = labelsOf(args)
	case args[0] == "exec":
		f.probes++
		if f.healthy < 0 || f.probes <= f.healthy {
			return Result{ExitCode: 1, Stderr: "not yet"}, nil
		}
	case args[0] == "ps" && contains(args, "-q"):
		var ids []string
		for n, l := range f.ctrs {
			if contains(args, "label="+LabelJob+"="+l[LabelJob]) {
				ids = append(ids, n)
			}
		}
		return Result{Stdout: strings.Join(ids, "\n")}, nil
	case args[0] == "ps":
		var out []string
		for _, l := range f.ctrs {
			out = append(out, l[LabelJob])
		}
		return Result{Stdout: strings.Join(out, "\n")}, nil
	case args[0] == "network" && args[1] == "ls":
		var out []string
		for _, l := range f.nets {
			out = append(out, l[LabelJob])
		}
		return Result{Stdout: strings.Join(out, "\n")}, nil
	case args[0] == "rm":
		for _, n := range args[3:] {
			delete(f.ctrs, n)
		}
	}
	return Result{}, nil
}

func contains(a []string, s string) bool {
	for _, x := range a {
		if x == s {
			return true
		}
	}
	return false
}

func (f *fakeEngine) verbs() []string {
	var v []string
	for _, c := range f.calls {
		v = append(v, c[0])
	}
	return v
}

func rt(f *fakeEngine) *Runtime {
	return &Runtime{Engine: f, Pool: "crsp-pool-x", Tries: 3, Wait: func(context.Context, time.Duration) error { return nil }}
}

func envMap(t *testing.T, a Access) map[string]string {
	t.Helper()
	kv, err := a.Env()
	if err != nil {
		t.Fatal(err)
	}
	m := map[string]string{}
	for _, e := range kv {
		m[e.Key] = e.Value
	}
	return m
}

func TestEnvPerBuiltin(t *testing.T) {
	pw := strings.Repeat("a", 3) + "Zz9"
	mysql := envMap(t, Access{Spec: Spec{Name: MySQL}.Resolved(), Host: "h", Password: pw})
	for k, want := range map[string]string{"MYSQL_HOST": "h", "MYSQL_PORT": "3306", "MYSQL_USER": "crsp", "MYSQL_PASSWORD": pw, "MYSQL_DATABASE": "crsp",
		"MYSQL_URL": "mysql://crsp:" + pw + "@h:3306/crsp"} {
		if mysql[k] != want {
			t.Errorf("%s = %q, want %q", k, mysql[k], want)
		}
	}
	if got := envMap(t, Access{Spec: Spec{Name: Redis}.Resolved(), Host: "h", Password: pw})["REDIS_URL"]; got != "redis://:"+pw+"@h:6379/0" {
		t.Errorf("REDIS_URL = %q", got)
	}
	if got := envMap(t, Access{Spec: Spec{Name: MongoDB}.Resolved(), Host: "h", Password: pw})["MONGODB_URI"]; got != "mongodb://crsp:"+pw+"@h:27017/crsp?authSource=admin" {
		t.Errorf("MONGODB_URI = %q", got)
	}
	if kv, _ := (Access{Spec: Spec{Name: Postgres}.Resolved()}).Env(); kv != nil {
		t.Errorf("postgres variables belong to db.env, got %v", kv)
	}
}

func TestEnvGenericPassesHostAndPort(t *testing.T) {
	a := Access{Spec: Spec{Name: "queue", Image: "rabbitmq:3", Port: 5672, HostEnv: "QUEUE_HOST", PortEnv: "QUEUE_PORT"}, Host: "crsp-svc-j-queue"}
	m := envMap(t, a)
	if m["QUEUE_HOST"] != "crsp-svc-j-queue" || m["QUEUE_PORT"] != "5672" || len(m) != 2 {
		t.Fatalf("got %v", m)
	}
	one := Access{Spec: Spec{Name: "q", Image: "x:1", Port: 1, HostEnv: "Q_ADDR"}, Host: "h"}
	if m := envMap(t, one); len(m) != 1 || m["Q_ADDR"] != "h" {
		t.Fatalf("got %v", m)
	}
}

func TestEnvFileOrderAndSecretKeys(t *testing.T) {
	txt, err := EnvFile([]Access{
		{Spec: Spec{Name: Redis}.Resolved(), Host: "r", Password: "p1"},
		{Spec: Spec{Name: "q", Image: "x:1", Port: 9, PortEnv: "Q_PORT"}, Host: "q"},
	})
	if err != nil {
		t.Fatal(err)
	}
	if txt != "REDIS_URL=redis://:p1@r:6379/0\nQ_PORT=9\n" {
		t.Fatalf("got %q", txt)
	}
	if !IsSecretKey("REDIS_URL") || !IsSecretKey("MYSQL_PASSWORD") || IsSecretKey("MYSQL_HOST") {
		t.Fatal("secret keys wrong")
	}
}

func TestPasswordsDifferPerCall(t *testing.T) {
	a, _ := NewPassword(nil)
	b, _ := NewPassword(nil)
	if len(a) != 32 || a == b {
		t.Fatalf("passwords %q %q", a, b)
	}
}

func TestValidate(t *testing.T) {
	bad := []Spec{
		{Name: "Bad"}, {Name: "redis", Image: "x"}, {Name: "q"}, {Name: "q", Image: "x:1"},
		{Name: "q", Image: "x:1", Port: 70000, HostEnv: "A"}, {Name: "q", Image: "x:1", Port: 1},
		{Name: "q", Image: "x:1", Port: 1, HostEnv: "lower"},
	}
	for _, s := range bad {
		if err := s.Validate(); !errors.Is(err, ErrBadService) {
			t.Errorf("%+v: err %v", s, err)
		}
	}
	good := []Spec{{Name: "postgres"}, {Name: "mysql"}, {Name: "redis"}, {Name: "mongodb"},
		{Name: "q", Image: "rabbitmq:3", Port: 5672, HostEnv: "Q_HOST"}}
	if err := ValidateAll(good); err != nil {
		t.Fatal(err)
	}
	if err := ValidateAll([]Spec{{Name: "redis"}, {Name: "redis"}}); !errors.Is(err, ErrBadService) {
		t.Fatalf("duplicate: %v", err)
	}
	if r := (Spec{Name: "mongodb"}).Resolved(); r.Image != "mongo:7" || r.Port != 27017 {
		t.Fatalf("%+v", r)
	}
	if (Spec{Name: "mysql"}).Resolved().Image != "mysql:8" || (Spec{Name: "redis"}).Resolved().Image != "redis:7" {
		t.Fatal("images")
	}
}

func TestStartRunsServicesOnJobNetworkWithoutPublishedPort(t *testing.T) {
	f := newFake()
	r := rt(f)
	got, err := r.Start(context.Background(), "Runner_7", []Spec{{Name: Postgres}, {Name: Redis}, {Name: "q", Image: "rabbitmq:3", Port: 5672, HostEnv: "Q_HOST"}})
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].Host != "crsp-svc-runner-7-redis" || got[1].Host != "crsp-svc-runner-7-q" {
		t.Fatalf("got %+v", got)
	}
	if got[0].Password == "" || got[1].Password != "" {
		t.Fatal("built-ins get a generated password, generic ones none")
	}
	for _, c := range f.calls {
		for _, a := range c {
			if a == "-p" || a == "-P" || a == "--publish" || a == "--publish-all" {
				t.Fatalf("a port is published: %v", c)
			}
			if strings.Contains(a, got[0].Password) {
				t.Fatalf("password in an argument: %v", c)
			}
		}
	}
	if f.nets["crsp-svcnet-runner-7"][LabelService] != "1" || len(f.ctrs) != 2 {
		t.Fatalf("nets %v ctrs %v", f.nets, f.ctrs)
	}
	for n, l := range f.ctrs {
		if l[LabelService] != "1" || l[LabelJob] != "runner-7" {
			t.Errorf("%s labels %v", n, l)
		}
	}
	// the network and the pool join come before the first container
	if v := f.verbs(); v[0] != "network" || v[1] != "network" || v[2] != "run" {
		t.Fatalf("order %v", v)
	}
}

func TestStartWaitsForHealth(t *testing.T) {
	f := newFake()
	f.healthy = 2
	waits := 0
	r := rt(f)
	r.Tries = 5
	r.Wait = func(context.Context, time.Duration) error { waits++; return nil }
	if _, err := r.Start(context.Background(), "j", []Spec{{Name: MySQL}}); err != nil {
		t.Fatal(err)
	}
	if f.probes != 3 || waits != 2 {
		t.Fatalf("probes %d waits %d", f.probes, waits)
	}
}

func TestStartTimeoutGivesClearErrorAndCleansUp(t *testing.T) {
	f := newFake()
	f.healthy = -1
	r := rt(f)
	_, err := r.Start(context.Background(), "j", []Spec{{Name: MongoDB}})
	if !errors.Is(err, ErrNotHealthy) {
		t.Fatalf("err %v", err)
	}
	if !strings.Contains(err.Error(), "mongodb did not answer after 3 tries") || !strings.Contains(err.Error(), "not yet") {
		t.Fatalf("message %q", err)
	}
	if len(f.ctrs) != 0 || len(f.nets) != 0 {
		t.Fatalf("left behind: %v %v", f.ctrs, f.nets)
	}
}

func TestStartFailureHidesPasswordAndCleansUp(t *testing.T) {
	f := newFake()
	f.failRun = "run"
	r := rt(f)
	var learned string
	r.Learn = func(s string) { learned = s }
	_, err := r.Start(context.Background(), "j", []Spec{{Name: MySQL}})
	if err == nil || learned == "" {
		t.Fatalf("err %v learned %q", err, learned)
	}
	if strings.Contains(err.Error(), learned) {
		t.Fatalf("password in the error: %v", err)
	}
	if len(f.nets) != 0 {
		t.Fatal("network left behind")
	}
}

func TestGenericServiceIsProbedFromThePool(t *testing.T) {
	f := newFake()
	r := rt(f)
	if _, err := r.Start(context.Background(), "j", []Spec{{Name: "q", Image: "x:1", Port: 99, PortEnv: "Q_PORT"}}); err != nil {
		t.Fatal(err)
	}
	last := f.calls[len(f.calls)-1]
	if last[0] != "exec" || last[1] != "crsp-pool-x" || last[len(last)-1] != "99" {
		t.Fatalf("probe %v", last)
	}
}

func TestStopRemovesContainersAndNetwork(t *testing.T) {
	f := newFake()
	r := rt(f)
	if _, err := r.Start(context.Background(), "j", []Spec{{Name: Redis}, {Name: MySQL}}); err != nil {
		t.Fatal(err)
	}
	if err := r.Stop(context.Background(), "j"); err != nil {
		t.Fatal(err)
	}
	if len(f.ctrs) != 0 || len(f.nets) != 0 {
		t.Fatalf("left: %v %v", f.ctrs, f.nets)
	}
}

func TestSweepRemovesLeftoversOfDeadJobsOnly(t *testing.T) {
	f := newFake()
	r := rt(f)
	for _, j := range []string{"dead", "alive"} {
		if _, err := r.Start(context.Background(), j, []Spec{{Name: Redis}}); err != nil {
			t.Fatal(err)
		}
	}
	if err := r.Sweep(context.Background(), func(k string) bool { return k == "alive" }); err != nil {
		t.Fatal(err)
	}
	if len(f.ctrs) != 1 || len(f.nets) != 1 {
		t.Fatalf("left: %v %v", f.ctrs, f.nets)
	}
	for _, l := range f.ctrs {
		if l[LabelJob] != "alive" {
			t.Fatalf("wrong survivor %v", l)
		}
	}
}

func TestJobKey(t *testing.T) {
	if JobKey("Crsp Runner_01!") != "crsp-runner-01" {
		t.Fatal(JobKey("Crsp Runner_01!"))
	}
	if k := JobKey(strings.Repeat("a", 90)); len(k) != 40 {
		t.Fatal(len(k))
	}
}

// disconnects counts the network disconnect calls of the engine.
func (f *fakeEngine) disconnects() (n int) {
	for _, c := range f.calls {
		if len(c) > 1 && c[0] == "network" && c[1] == "disconnect" {
			n++
		}
	}
	return n
}

// CRSP846: the rollback of a failed start never asks the engine to disconnect a
// container that is not on the network.
func TestStopDoesNotDisconnectWhenNotConnected(t *testing.T) {
	f := newFake()
	r := rt(f)
	f.nets[netName("j")] = map[string]string{LabelJob: "j"}
	if err := r.Stop(context.Background(), "j"); err != nil {
		t.Fatal(err)
	}
	if f.disconnects() != 0 {
		t.Fatalf("disconnect asked for a container that is not connected: %v", f.calls)
	}
	if len(f.nets) != 0 {
		t.Fatal("network left behind")
	}
}

func TestStopDisconnectsAConnectedPool(t *testing.T) {
	f := newFake()
	r := rt(f)
	f.nets[netName("j")] = map[string]string{LabelJob: "j"}
	f.members[netName("j")] = []string{"crsp-pool-x"}
	if err := r.Stop(context.Background(), "j"); err != nil {
		t.Fatal(err)
	}
	if f.disconnects() != 1 || len(f.nets) != 0 {
		t.Fatalf("disconnects %d nets %v", f.disconnects(), f.nets)
	}
}

func TestStopOfAGoneNetworkIsQuiet(t *testing.T) {
	f := newFake()
	if err := rt(f).Stop(context.Background(), "j"); err != nil || f.disconnects() != 0 {
		t.Fatalf("err %v calls %v", err, f.calls)
	}
}

func TestFailedStartRollbackNeverDisconnectsAnUnconnectedPool(t *testing.T) {
	f := newFake()
	f.failRun = "run"
	r := rt(f)
	if _, err := r.Start(context.Background(), "j", []Spec{{Name: MySQL}}); err == nil {
		t.Fatal("want the start error")
	}
	// The pool joined the network before the service failed, so one disconnect is right; none is repeated.
	if f.disconnects() > 1 {
		t.Fatalf("too many disconnects: %v", f.calls)
	}
	f.calls = nil
	_ = r.Stop(context.Background(), "j")
	if f.disconnects() != 0 {
		t.Fatalf("second stop disconnected again: %v", f.calls)
	}
}
