package agent

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// The mark goes into the file the health checks read the last boot from, and is
// taken back when the restart does not start (CRSP943).
func TestExpectRestartMarksTheHealthState(t *testing.T) {
	c := Config{DataDir: t.TempDir()}
	undo := c.expectRestart()
	read := func() string {
		b, err := os.ReadFile(filepath.Join(c.DataDir, "health-state.json"))
		if err != nil {
			t.Fatal(err)
		}
		return strings.TrimSpace(string(b))
	}
	marked := read()
	undo()
	if marked == read() {
		t.Fatalf("the mark was not taken back: %s", marked)
	}
}
