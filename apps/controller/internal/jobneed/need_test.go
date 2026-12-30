package jobneed

import (
	"context"
	"errors"
	"reflect"
	"testing"
)

const wf = `
name: ci
jobs:
  api:
    name: API tests
    runs-on: x
    services:
      db:
        image: postgres:16
      cache: redis:7
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
      - run: echo
      - uses: ./local-action
  matrix:
    name: build ${{ matrix.os }}
    strategy:
      matrix:
        os: [a, b]
    runs-on: x
    services:
      m:
        image: ${{ matrix.img }}
    steps:
      - uses: actions/cache@v4
  call:
    uses: ./.github/workflows/reuse.yml
  plain:
    runs-on: x
    steps:
      - run: make
`

const reuse = `
jobs:
  inner:
    name: inner job
    services:
      q:
        image: mysql:8
    steps:
      - uses: dtolnay/rust-toolchain@stable
  other:
    steps:
      - uses: actions/setup-go@v5
`

func load(repo, path, ref string) ([]byte, error) {
	if path == ".github/workflows/reuse.yml" {
		return []byte(reuse), nil
	}
	return nil, errors.New("not found")
}

const svc = "it has a services: block"

func TestForMapsJobsToNeeds(t *testing.T) {
	cases := []struct {
		name string
		job  string
		want Need
		ok   bool
	}{
		{"by name", "API tests", Need{Images: []string{"postgres:16", "redis:7"}, Uses: []string{"actions/checkout@v4", "actions/setup-node@v4"}, Docker: true, DockerWhy: svc}, true},
		{"by id, case blind", "plain", Need{}, true},
		{"matrix job", "build a (x, y)", Need{Uses: []string{"actions/cache@v4"}, Docker: true, DockerWhy: svc}, true},
		{"matrix expression in the name", "build windows", Need{Uses: []string{"actions/cache@v4"}, Docker: true, DockerWhy: svc}, true},
		{"reusable callee", "call / inner job", Need{Images: []string{"mysql:8"}, Uses: []string{"dtolnay/rust-toolchain@stable"}, Docker: true, DockerWhy: svc}, true},
		{"reusable callee unknown is the union of its jobs", "call / nope", Need{Images: []string{"mysql:8"}, Uses: []string{"actions/setup-go@v5", "dtolnay/rust-toolchain@stable"}, Docker: true, DockerWhy: svc}, true},
		{"reusable caller alone is the union", "call", Need{Images: []string{"mysql:8"}, Uses: []string{"actions/setup-go@v5", "dtolnay/rust-toolchain@stable"}, Docker: true, DockerWhy: svc}, true},
		{"no such job", "ghost", Need{}, false},
	}
	for _, c := range cases {
		got, ok := For([]byte(wf), c.job, load)
		if ok != c.ok || !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: For(%q) = %+v, %v; want %+v, %v", c.name, c.job, got, ok, c.want, c.ok)
		}
	}
}

func TestForReusableWithoutLoaderHasNoNeed(t *testing.T) {
	got, ok := For([]byte(wf), "call / inner job", nil)
	if !ok || !got.Empty() {
		t.Fatalf("got %+v, %v", got, ok)
	}
}

func TestForBadYAML(t *testing.T) {
	if _, ok := For([]byte("jobs: [1"), "x", nil); ok {
		t.Fatal("bad file found a job")
	}
}

type fakeSource struct {
	runs, files int
	path, sha   string
	body        string
	err         error
}

func (f *fakeSource) RunWorkflow(context.Context, string, int64) (string, string, error) {
	f.runs++
	return f.path, f.sha, f.err
}

func (f *fakeSource) File(_ context.Context, _, path, sha string) ([]byte, error) {
	f.files++
	if f.sha != "" && sha != f.sha {
		return nil, errors.New("wrong commit " + sha)
	}
	if path == ".github/workflows/reuse.yml" {
		return []byte(reuse), nil
	}
	return []byte(f.body), f.err
}

func TestResolverReadsTheFileAtTheHeadCommitOnce(t *testing.T) {
	src := &fakeSource{path: ".github/workflows/ci.yml", sha: "abc", body: wf}
	r := &Resolver{Source: src}
	for i := 0; i < 3; i++ {
		n, err := r.NeedOf(context.Background(), Job{Repository: "o/r", RunID: 7, Name: "build a (1)"})
		if err != nil || !reflect.DeepEqual(n, Need{Uses: []string{"actions/cache@v4"}, Docker: true, DockerWhy: svc}) {
			t.Fatalf("need = %+v, %v", n, err)
		}
	}
	if src.runs != 1 || src.files != 1 {
		t.Fatalf("reads: run %d, file %d; want 1 and 1", src.runs, src.files)
	}
	// A reusable workflow is read at the same commit.
	n, err := r.NeedOf(context.Background(), Job{Repository: "o/r", RunID: 7, Name: "call / inner job"})
	if err != nil || len(n.Images) != 1 {
		t.Fatalf("reusable need = %+v, %v", n, err)
	}
}

func TestResolverUsesTheHintsWithoutReadingTheRun(t *testing.T) {
	src := &fakeSource{sha: "abc", body: wf}
	r := &Resolver{Source: src}
	_, err := r.NeedOf(context.Background(), Job{Repository: "o/r", RunID: 7, Name: "plain", WorkflowPath: ".github/workflows/ci.yml", HeadSHA: "abc"})
	if err != nil || src.runs != 0 {
		t.Fatalf("err %v, run reads %d", err, src.runs)
	}
}

func TestResolverErrors(t *testing.T) {
	src := &fakeSource{path: "p.yml", sha: "abc", body: wf}
	r := &Resolver{Source: src}
	if _, err := r.NeedOf(context.Background(), Job{Repository: "o/r", RunID: 1, Name: "ghost"}); !errors.Is(err, ErrNotFound) {
		t.Fatalf("err = %v", err)
	}
	bad := &Resolver{Source: &fakeSource{err: errors.New("boom")}}
	if _, err := bad.NeedOf(context.Background(), Job{Repository: "o/r", RunID: 1, Name: "x"}); err == nil {
		t.Fatal("a failed read gave a need")
	}
	var none *Resolver
	if _, err := none.NeedOf(context.Background(), Job{}); err == nil {
		t.Fatal("nil resolver gave a need")
	}
}

// TestDockerNeed covers each thing that asks for Docker inside the job
// (runners R5.66): services (also with a matrix image), container:, docker://
// and a run: step that calls docker; and what must not.
func TestDockerNeed(t *testing.T) {
	cases := []struct {
		name, job string
		want      bool
		why       string
	}{
		{"services", "    services:\n      db:\n        image: postgres:17\n    steps:\n      - run: make", true, "it has a services: block"},
		{"services with a matrix image", "    services:\n      db:\n        image: ${{ matrix.img }}\n    steps:\n      - run: make", true, "it has a services: block"},
		{"container string", "    container: node:22\n    steps:\n      - run: make", true, "it has a container: key"},
		{"container map", "    container:\n      image: node:22\n    steps:\n      - run: make", true, "it has a container: key"},
		{"docker image step", "    steps:\n      - uses: docker://alpine:3\n", true, "a step uses a docker:// image"},
		{"run docker", "    steps:\n      - run: docker build -t x .\n", true, "a run: step calls docker"},
		{"run docker after &&", "    steps:\n      - run: make && docker push x\n", true, "a run: step calls docker"},
		{"run docker on a later line", "    steps:\n      - run: |\n          set -e\n          sudo docker ps\n", true, "a run: step calls docker"},
		{"run docker compose", "    steps:\n      - run: docker compose up -d\n", true, "a run: step calls docker"},
		{"run docker-compose", "    steps:\n      - run: docker-compose up -d\n", true, "a run: step calls docker"},
		{"echo docker is not a call", "    steps:\n      - run: echo docker is nice\n", false, ""},
		{"a docker path is not a call", "    steps:\n      - run: ls ./docker/build\n      - run: cat dockerfile\n", false, ""},
		{"a plain job", "    steps:\n      - uses: actions/checkout@v4\n      - run: make test\n", false, ""},
		{"an empty services block", "    services: {}\n    steps:\n      - run: make\n", false, ""},
	}
	for _, c := range cases {
		wfText := "jobs:\n  j:\n    runs-on: x\n" + c.job
		got, ok := For([]byte(wfText), "j", nil)
		if !ok || got.Docker != c.want || got.DockerWhy != c.why {
			t.Errorf("%s: Docker = %v (%q), found %v; want %v (%q)", c.name, got.Docker, got.DockerWhy, ok, c.want, c.why)
		}
	}
}

func TestDockerNeedThroughAReusableWorkflow(t *testing.T) {
	caller := "jobs:\n  call:\n    uses: ./.github/workflows/reuse.yml\n"
	got, ok := For([]byte(caller), "call / inner job", load)
	if !ok || !got.Docker {
		t.Fatalf("the callee's services must reach the caller's need: %+v, %v", got, ok)
	}
	if got, _ := For([]byte(caller), "call / inner job", nil); got.Docker {
		t.Fatalf("a callee that cannot be read counts as no need: %+v", got)
	}
}
