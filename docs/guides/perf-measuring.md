# Measuring the console at scale

How to find out how long every console page takes to show its data, and what its API calls cost, on a controller that holds a month of use. The requirement is web-console R6.15.

## 1. Make the data

`crsp-seed` fills an empty data directory with 20 000 jobs over 30 days, 7 repositories, 4 machines with 12 slots, dozens of jobs running and waiting, an audit trail, notices, slot events, test results, findings and Doctor runs. It makes no network call and takes about 10 s. It prints the cookie of a session that is signed in as the seeded owner.

```
go build -o /tmp/crsp-seed ./apps/controller/cmd/crsp-seed
/tmp/crsp-seed --data-dir /tmp/perfdata > /tmp/cookie.txt
```

`--jobs`, `--days`, `--repos`, `--machines`, `--slots`, `--running` and `--queued` change the size. The same seed (`store.SeedScale`, `apps/controller/internal/store/perfseed.go`) feeds the Go tests and benchmarks.

## 2. Run the controller on it

```
go tool task build
CRSP_DATA_DIR=/tmp/perfdata CRSP_LISTEN_ADDR=127.0.0.1:18090 CRSP_AGENT_ADDR=127.0.0.1:18091 ./bin/crsp controller
```

The seeded GitHub App has no key, so the controller does no GitHub work and the Overview says so. Pages that need GitHub live show their stored rows.

## 3. Measure every route

```
node scripts/perf/measure-console.mjs --base http://127.0.0.1:18090 --cookie "$(cat /tmp/cookie.txt)" --opens 5 --json out.json
```

The line of a route also gives "api first" and "api last": when its first and its last API call started, in ms after the navigation began (CRSP416). For each route of `apps/controller-console/src/App.tsx` the script opens the page `--opens` times in headless Chromium. Open 1 is cold, open 2 is the warm number, and the warm opens feed the call table. "Data shown" is the first moment the main region has content, no "Loading" text is left and no API call is in flight (the live stream is left out). A call is listed as slow when its p95 is over 200 ms or its body over 50 KB on the wire.

## 4. Go benchmarks

```
go test ./apps/controller/cmd/crsp -run xxx -bench ScaleReads -benchtime 20x
```

`CRSP_PERF_JOBS` changes the size (default 20 000). Each read that depends on an optional reader of the store is also run with the readers hidden, which is how the controller read before CRSP410.
