package runners

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"unicode/utf16"
)

// The runner redirect of actions/cache (CRSP972, decision D2 of the caches
// spec). The runner writes GitHub's results address over whatever a job's
// environment holds. The patch renames the variable the runner writes, so the
// address the pool start sets stays. It is done on the runner copy of one job,
// and only to the exact bytes of a runner version that was checked: any other
// runner is left as it is and uses GitHub's cache. No DNS name and no
// certificate is touched.

const (
	redirectFrom = "ACTIONS_RESULTS_URL"
	redirectTo   = "ACTIONS_RESULTS_ORL"
	workerDLL    = "Runner.Worker.dll"
)

// ErrNoRedirect is returned for a runner that gets no patch.
var ErrNoRedirect = errors.New("this runner version gets no cache patch")

// redirectable lists the SHA-256 of every Runner.Worker.dll the patch is for.
func redirectable() []string {
	var f struct {
		CacheRedirect map[string][]string `json:"cache_redirect"`
	}
	if err := json.Unmarshal(pinsJSON, &f); err != nil {
		return nil
	}
	var out []string
	for _, v := range f.CacheRedirect {
		out = append(out, v...)
	}
	return out
}

func utf16le(s string) []byte {
	var b []byte
	for _, u := range utf16.Encode([]rune(s)) {
		b = append(b, byte(u), byte(u>>8)) //nolint:gosec // the two bytes of one code unit
	}
	return b
}

// PatchRunner patches the runner in dir (the folder that holds bin/).
func PatchRunner(dir string) error { return patchRunner(dir, redirectable()) }

func patchRunner(dir string, known []string) error {
	path := filepath.Join(dir, "bin", workerDLL)
	b, err := os.ReadFile(path)
	if err != nil {
		return fmt.Errorf("read the runner: %w", err)
	}
	sum := sha256.Sum256(b)
	if !slices.Contains(known, hex.EncodeToString(sum[:])) {
		return ErrNoRedirect
	}
	from := utf16le(redirectFrom)
	if bytes.Count(b, from) != 1 {
		return ErrNoRedirect
	}
	st, err := os.Stat(path)
	if err != nil {
		return err
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, bytes.Replace(b, from, utf16le(redirectTo), 1), st.Mode().Perm()); err != nil {
		return fmt.Errorf("write the runner: %w", err)
	}
	if err := os.Rename(tmp, path); err != nil {
		return fmt.Errorf("write the runner: %w", err)
	}
	return nil
}
