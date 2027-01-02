package main

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"path/filepath"
	"strconv"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/lancache"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// defaultCacheGiB is the cap of the cache service; the lanes have their own.
const defaultCacheGiB = 12

// newCacheService opens the store and the key under dir.
func newCacheService(dir string, capBytes int64) (*lancache.JobService, error) {
	st, err := lancache.Open(filepath.Join(dir, "store"), capBytes, nil)
	if err != nil {
		return nil, err
	}
	key, err := lancache.LoadSecret(filepath.Join(dir, lancache.KeyFile))
	if err != nil {
		return nil, err
	}
	s := &lancache.JobService{Dir: dir, Store: st, Key: key}
	s.Packages = &lancache.Proxy{Store: st, Secret: key, Authorize: s.AuthorizePackage}
	return s, nil
}

// runCacheCmd is `crsp cache serve`, `ping` and `patch-runner`.
func runCacheCmd(ctx context.Context, args []string, stderr io.Writer) int {
	if args[0] == "patch-runner" {
		if len(args) != 2 {
			_, _ = fmt.Fprintln(stderr, "usage: crsp cache patch-runner <runner folder>")
			return 2
		}
		if err := runners.PatchRunner(args[1]); err != nil {
			_, _ = fmt.Fprintln(stderr, "crsp cache:", err)
			return 1
		}
		return 0
	}
	fs := flag.NewFlagSet("cache "+args[0], flag.ContinueOnError)
	fs.SetOutput(stderr)
	data := fs.String("data", "/data", "the data folder")
	listen := fs.String("listen", ":"+strconv.Itoa(container.CachePort), "the address to listen on")
	capGiB := fs.Int("cap-gib", defaultCacheGiB, "the most the cache keeps, in GiB")
	if err := fs.Parse(args[1:]); err != nil {
		return 2
	}
	var err error
	if args[0] == "ping" {
		err = pingCache(ctx, (&url.URL{Scheme: "http", Host: net.JoinHostPort("127.0.0.1", strconv.Itoa(container.CachePort))}).String())
	} else {
		err = serveCache(ctx, *data, *listen, int64(*capGiB)<<30)
	}
	if err != nil {
		_, _ = fmt.Fprintln(stderr, "crsp cache:", err)
		return 1
	}
	return 0
}

func pingCache(ctx context.Context, base string) error {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"/healthz", nil)
	if err != nil {
		return err
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	_ = resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("the cache service answered %s", resp.Status)
	}
	return nil
}

func serveCache(ctx context.Context, dir, listen string, capBytes int64) error {
	s, err := newCacheService(dir, capBytes)
	if err != nil {
		return err
	}
	s.Store.UsePolicy(lancache.DiskRule{Floor: lancache.DefaultDiskFloor, Free: func() (int64, error) { return cacheDiskFree(dir) }})
	go maintainCache(ctx, s, dir, 30*time.Second)
	srv := &http.Server{Addr: listen, Handler: s.Handler(), ReadHeaderTimeout: 30 * time.Second}
	go func() {
		<-ctx.Done()
		c, cancel := context.WithTimeout(context.Background(), 10*time.Second)
		defer cancel()
		_ = srv.Shutdown(c)
	}()
	if err := srv.ListenAndServe(); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

// maintainCache writes the index, applies the eviction rules and clears half
// uploads until ctx ends.
func maintainCache(ctx context.Context, s *lancache.JobService, dir string, every time.Duration) {
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		lancache.SweepStages(dir, time.Hour, time.Now())
		_ = s.Store.Maintain() // a failed write is tried again at the next tick
		select {
		case <-ctx.Done():
			_ = s.Store.Maintain()
			return
		case <-t.C:
		}
	}
}
