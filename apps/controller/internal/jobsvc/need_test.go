package jobsvc

import (
	"context"
	"reflect"
	"testing"
)

func TestPlanForWorkflowImages(t *testing.T) {
	p := PlanFor(Need{Images: []string{"docker.io/library/postgres:16", "redis", "mariadb:11", "quay.io/acme/queue:2"}}, nil)
	if got := Names(p.Services); !reflect.DeepEqual(got, []string{MySQL, Postgres, Redis}) {
		t.Fatalf("services %v", got)
	}
	if !p.Database {
		t.Fatal("postgres asked, database off")
	}
	if !reflect.DeepEqual(p.Unmet, []string{"quay.io/acme/queue:2"}) {
		t.Fatalf("unmet %v", p.Unmet)
	}
}

func TestPlanForNothingNeededGivesNothing(t *testing.T) {
	p := PlanFor(Need{}, nil)
	if len(p.Services) != 0 || p.Database || len(p.Unmet) != 0 {
		t.Fatalf("plan %+v", p)
	}
}

func TestPlanForProfileAndGenericMatch(t *testing.T) {
	gen := Spec{Name: "queue", Image: "acme/queue:2", Port: 5672, HostEnv: "QUEUE_HOST"}
	p := PlanFor(Need{Images: []string{"ghcr.io/acme/queue:2", "postgres"}}, []Spec{gen, {Name: Postgres}})
	if got := Names(p.Services); !reflect.DeepEqual(got, []string{Postgres, "queue"}) {
		t.Fatalf("services %v (each once)", got)
	}
	if len(p.Unmet) != 0 || !p.Database {
		t.Fatalf("plan %+v", p)
	}
	if err := ValidateAll(p.Services); err != nil {
		t.Fatal(err)
	}
}

func TestProvisionStartsOnlyWhatIsNeeded(t *testing.T) {
	f := newFake()
	rt := &Runtime{Engine: f, Pool: "pool1", Tries: 2}
	p, acc, err := rt.Provision(context.Background(), "runner-1", Need{}, nil)
	if err != nil || len(acc) != 0 || len(p.Services) != 0 || len(f.calls) != 0 {
		t.Fatalf("idle job touched the engine: %v %v calls=%d", err, acc, len(f.calls))
	}
	p, acc, err = rt.Provision(context.Background(), "runner-1", Need{Images: []string{"redis:7"}}, nil)
	if err != nil || len(acc) != 1 || acc[0].Spec.Name != Redis || p.Database {
		t.Fatalf("redis: %v %+v", err, acc)
	}
	if len(f.ctrs) != 1 {
		t.Fatalf("containers %v", f.ctrs)
	}
}
