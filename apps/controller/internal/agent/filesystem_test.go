package agent

import (
	"path/filepath"
	"testing"
)

// CRSP945: two folders of one filesystem get one name, and a folder that is not there gets none.
func TestFilesystemOf(t *testing.T) {
	dir := t.TempDir()
	if a, b := filesystemOf(dir), filesystemOf(filepath.Dir(dir)); a == "" || a != b {
		t.Fatalf("%q and %q", a, b)
	}
	if got := filesystemOf(filepath.Join(dir, "missing", "folder")); got != "" && filepath.Separator == '/' {
		t.Fatalf("a missing folder is on %q", got)
	}
}
