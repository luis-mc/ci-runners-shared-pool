package sys

import (
	"os"
	"path/filepath"
	"testing"
)

func TestOSFSCopyStreamsAFile(t *testing.T) {
	dir := t.TempDir()
	src, dst := filepath.Join(dir, "a"), filepath.Join(dir, "b")
	if err := os.WriteFile(src, []byte("package"), 0o600); err != nil {
		t.Fatal(err)
	}
	var c Copier = OSFS{}
	if err := c.Copy(src, dst); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(dst); string(b) != "package" { //nolint:gosec // test temp file
		t.Fatalf("%q", b)
	}
	if err := c.Copy(filepath.Join(dir, "none"), dst); err == nil {
		t.Fatal("a missing source copied")
	}
}
