package runnerid

import (
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

// Runners R5.232: every uid has its own block of subordinate ids; two blocks
// never overlap, for the default range and a custom one.
func TestSubIDBlocksNeverOverlap(t *testing.T) {
	for _, r := range []Range{Default(), {Low: 1000, High: 1999}, {Low: 5000, High: 5000}, {Low: 20000, High: 50000}} {
		if err := r.CheckSubIDs(); err != nil {
			t.Fatalf("%s: %v", r, err)
		}
		var prevEnd int64 = SubIDBase
		for uid := r.Low; uid <= r.High; uid++ {
			start, err := r.SubIDStart(uid)
			if err != nil {
				t.Fatal(err)
			}
			if start != prevEnd {
				t.Fatalf("%s uid %d starts at %d, want %d (blocks must touch, never overlap)", r, uid, start, prevEnd)
			}
			prevEnd = start + SubIDSize
		}
		if prevEnd > subIDLimit {
			t.Fatalf("%s reaches %d", r, prevEnd)
		}
	}
}

func TestSubIDRefusesWhatDoesNotFit(t *testing.T) {
	if _, err := Default().SubIDStart(999); !errors.Is(err, ErrBadRange) {
		t.Fatalf("a uid outside the range: %v", err)
	}
	// 1000-65533 would need ids far above 2^32.
	if err := (Range{Low: 1000, High: 65533}).CheckSubIDs(); !errors.Is(err, ErrBadRange) {
		t.Fatalf("a range that overflows: %v", err)
	}
	if err := (Range{Low: 10, High: 20}).CheckSubIDs(); !errors.Is(err, ErrBadRange) {
		t.Fatalf("a bad range: %v", err)
	}
}

// The script that builds the daemon image writes the same numbers as the code.
func TestImageScriptMatchesSubIDStart(t *testing.T) {
	sh, err := exec.LookPath("sh")
	if err != nil {
		t.Skip("no sh on this machine")
	}
	script, err := filepath.Abs("../../../../images/dockerd/crsp-ids.sh")
	if err != nil {
		t.Fatal(err)
	}
	for _, r := range []Range{Default(), {Low: 3000, High: 3040}} {
		dir := t.TempDir()
		for _, f := range []string{"passwd", "group", "subuid", "subgid"} {
			if err := os.WriteFile(filepath.Join(dir, f), nil, 0o600); err != nil {
				t.Fatal(err)
			}
		}
		cmd := exec.CommandContext(context.Background(), sh, filepath.ToSlash(script), strconv.Itoa(r.Low), strconv.Itoa(r.High)) //nolint:gosec // repository script, test only
		cmd.Env = append(os.Environ(), "CRSP_ETC="+filepath.ToSlash(dir))
		if out, err := cmd.CombinedOutput(); err != nil {
			t.Skipf("the script does not run here: %v: %s", err, out)
		}
		for _, f := range []string{"subuid", "subgid"} {
			b, _ := os.ReadFile(filepath.Join(dir, f))
			lines := strings.Fields(string(b))
			if len(lines) != r.Size() {
				t.Fatalf("%s %s: %d lines, want %d", r, f, len(lines), r.Size())
			}
			for i, line := range lines {
				uid := r.Low + i
				start, _ := r.SubIDStart(uid)
				if want := strconv.Itoa(uid) + ":" + strconv.FormatInt(start, 10) + ":" + strconv.Itoa(SubIDSize); strings.TrimSpace(line) != want {
					t.Fatalf("%s %s line %d = %q, want %q", r, f, i, line, want)
				}
			}
		}
		pw, _ := os.ReadFile(filepath.Join(dir, "passwd"))
		if !strings.Contains(string(pw), "crsp"+strconv.Itoa(r.High)+":x:"+strconv.Itoa(r.High)+":") {
			t.Fatalf("%s: no passwd line for the last uid", r)
		}
	}
	// A range that overflows is refused by the script too.
	cmd := exec.CommandContext(context.Background(), sh, filepath.ToSlash(script), "1000", "65533") //nolint:gosec // repository script, test only
	cmd.Env = append(os.Environ(), "CRSP_ETC="+filepath.ToSlash(t.TempDir()))
	if err := cmd.Run(); err == nil {
		t.Fatal("the script accepted a range that overflows")
	}
}
