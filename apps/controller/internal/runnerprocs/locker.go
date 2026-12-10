package runnerprocs

import (
	"path/filepath"
	"strconv"
)

// Holder is a process that keeps a file open (CRSP798).
type Holder struct {
	PID  int64
	Name string
}

// String is the plain words for a holder: "com.docker.backend (pid 26100)".
func (h Holder) String() string {
	return h.Name + " (pid " + strconv.FormatInt(h.PID, 10) + ")"
}

// baseName is the program name of a path or a service name, without a folder.
func baseName(p string) string {
	for i := len(p) - 1; i >= 0; i-- {
		if p[i] == '\\' || p[i] == '/' {
			return p[i+1:]
		}
	}
	return filepath.Base(p)
}
