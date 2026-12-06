package dbuse_test

import (
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/dbuse"
)

const before = `name: ci
on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Test
        run: |
          set -a; . "$HOME/db.env"; set +a
          go test ./...
  inline:
    runs-on: ubuntu-latest
    steps:
      - run: source "$CRSP_DB_ENV_FILE"
      - run: make
  other:
    runs-on: ubuntu-latest
    steps:
      - run: |
          source $HOME/db.env
          echo "$DATABASE_URL" > out.txt
          cat $HOME/db.env | wc -l
  plain:
    runs-on: ubuntu-latest
    steps:
      - run: make
`

const after = `name: ci
on: push
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Load the pool database settings
        run: crsp services-env
      - name: Test
        run: |
          go test ./...
  inline:
    runs-on: ubuntu-latest
    steps:
      - name: Load the pool database settings
        run: crsp services-env
      - run: true
      - run: make
  other:
    runs-on: ubuntu-latest
    steps:
      - name: Load the pool database settings
        run: crsp services-env
      - run: |
          echo "$DATABASE_URL" > out.txt
          cat $HOME/db.env | wc -l
  plain:
    runs-on: ubuntu-latest
    steps:
      - run: make
`

func TestRewriteMovesDBEnvToServicesEnv(t *testing.T) {
	got, changes, left := dbuse.Rewrite("w.yml", []byte(before))
	if string(got) != after {
		t.Fatalf("rewrite:\n%s", got)
	}
	if len(changes) != 6 {
		t.Fatalf("changes %+v", changes)
	}
	if len(left) != 1 || left[0] != "w.yml: other" {
		t.Fatalf("a job with another use of the file is left to the owner: %v", left)
	}
	// Stable: a second pass has nothing to move.
	again, ch, _ := dbuse.Rewrite("w.yml", got)
	if string(again) != string(got) || len(ch) != 0 {
		t.Fatalf("second pass changed the file: %+v", ch)
	}
}

func TestRewriteLeavesAJobWithServicesAlone(t *testing.T) {
	src := "jobs:\n  t:\n    runs-on: ubuntu-latest\n    services:\n      db:\n        image: postgres:16\n    steps:\n      - run: make\n"
	got, ch, left := dbuse.Rewrite("w.yml", []byte(src))
	if string(got) != src || len(ch) != 0 || len(left) != 0 {
		t.Fatalf("%q %v %v", got, ch, left)
	}
}

func TestScanFindsDBEnvAndServices(t *testing.T) {
	svc := "jobs:\n  a:\n    runs-on: x\n    services:\n      cache:\n        image: redis:7\n      db:\n        image: ghcr.io/postgis/postgis:16\n    steps:\n      - run: make\n  b:\n    runs-on: x\n    services:\n      db:\n        image: mysql:8\n    steps: []\n"
	uses := dbuse.Scan(map[string][]byte{"a.yml": []byte(before), "b.yml": []byte(svc), "c.yml": []byte(": not yaml [")})
	var got []string
	for _, u := range uses {
		got = append(got, u.Path+":"+u.Job+":"+string(u.Kind)+":"+u.Engine)
	}
	want := "a.yml:test:db_env:,a.yml:inline:db_env:,a.yml:other:db_env:,b.yml:a:services:postgres,b.yml:b:services:mysql"
	if strings.Join(got, ",") != want {
		t.Fatalf("got %v", got)
	}
}
