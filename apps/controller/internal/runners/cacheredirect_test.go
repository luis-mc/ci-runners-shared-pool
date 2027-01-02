package runners

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestPatchRunner(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "bin", workerDLL)
	if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
		t.Fatal(err)
	}
	body := append(append([]byte("head"), utf16le(redirectFrom)...), "tail"...)
	if err := os.WriteFile(path, body, 0o600); err != nil {
		t.Fatal(err)
	}
	// An unknown runner gets no patch and stays as it is.
	if err := PatchRunner(dir); !errors.Is(err, ErrNoRedirect) {
		t.Fatalf("unknown runner: %v", err)
	}
	if got, _ := os.ReadFile(path); !bytes.Equal(got, body) {
		t.Fatal("an unknown runner was changed")
	}
	sum := sha256.Sum256(body)
	if err := patchRunner(dir, []string{hex.EncodeToString(sum[:])}); err != nil {
		t.Fatal(err)
	}
	got, _ := os.ReadFile(path)
	if len(got) != len(body) || !bytes.Contains(got, utf16le(redirectTo)) || bytes.Contains(got, utf16le(redirectFrom)) {
		t.Fatalf("patched = %q", got)
	}
}

// The pinned runner of each Linux arch has a checked patch: a new pin without
// one would silently send every job back to GitHub's cache.
func TestPinnedLinuxRunnerHasACheckedRedirect(t *testing.T) {
	if n := len(redirectable()); n != 2 {
		t.Fatalf("%d checked runners", n)
	}
}
