// Command crsp-seed fills a data directory with a database at the scale the console is measured at (CRSP410):
// 20 000 jobs over 30 days, 7 repositories, 4 machines, 12 slots and dozens of jobs open. It makes no network call.
// It prints the session cookie that signs in as the seeded owner. It is a test tool: the release does not ship it.
//
//	crsp-seed --data-dir DIR [--jobs 20000] [--days 30] [--repos 7] [--machines 4] [--slots 3] [--running 36] [--queued 24]
//	CRSP_DATA_DIR=DIR crsp ...   then run the controller on the seeded data
package main

import (
	"context"
	"flag"
	"fmt"
	"os"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

func main() {
	p := store.DefaultScaleSeed(time.Now().UTC())
	dir := flag.String("data-dir", "", "the data directory to fill (must be new)")
	flag.IntVar(&p.Jobs, "jobs", p.Jobs, "jobs in total, finished and open")
	flag.IntVar(&p.Days, "days", p.Days, "days the finished jobs cover")
	flag.IntVar(&p.Repositories, "repos", p.Repositories, "pool repositories")
	flag.IntVar(&p.Machines, "machines", p.Machines, "machines")
	flag.IntVar(&p.SlotsPerMach, "slots", p.SlotsPerMach, "job slots (and runners) per machine")
	flag.IntVar(&p.Running, "running", p.Running, "jobs running now")
	flag.IntVar(&p.Queued, "queued", p.Queued, "jobs waiting now")
	flag.Parse()
	if *dir == "" {
		fmt.Fprintln(os.Stderr, "crsp-seed: --data-dir is required")
		os.Exit(2)
	}
	ctx := context.Background()
	db, err := store.OpenForTests(ctx, *dir)
	if err != nil {
		fmt.Fprintln(os.Stderr, "crsp-seed:", err)
		os.Exit(1)
	}
	cookie, err := db.SeedScale(ctx, p)
	if cerr := db.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "crsp-seed:", err)
		os.Exit(1)
	}
	fmt.Println(cookie)
}
