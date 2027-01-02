package container

import (
	"context"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/dockercompact"
)

// diskFilesAge is how long the list of Docker disk files is kept; finding it reads the registry.
const diskFilesAge = 10 * time.Minute

// windowsDiskFree is the smallest of the drives crsp writes to: its own folders and the drive of
// each Docker disk file (CRSP968).
func windowsDiskFree(dirs ...string) func(context.Context) (int64, error) {
	var mu sync.Mutex
	var files []string
	var at time.Time
	return SmallestDiskFree(func(ctx context.Context) []string {
		mu.Lock()
		defer mu.Unlock()
		if at.IsZero() || time.Since(at) >= diskFilesAge {
			files, at = dockercompact.DiskFiles(ctx, dockercompact.OSHost{}), time.Now()
		}
		return diskPaths(dirs, files)
	}, dirFreeMB)
}

// diskPaths are the folders to read: those given and the folder of each disk file.
func diskPaths(dirs, files []string) []string {
	var out []string
	for _, d := range dirs {
		if strings.TrimSpace(d) != "" {
			out = append(out, d)
		}
	}
	for _, f := range files {
		out = append(out, filepath.Dir(f))
	}
	return out
}
