//go:build windows

package windows

import (
	"os/exec"
	"os/user"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

func icaclsOut(t *testing.T, c sys.Command) string {
	t.Helper()
	out, err := exec.CommandContext(t.Context(), c.Name, c.Args...).CombinedOutput()
	if err != nil {
		t.Fatalf("%s: %v: %s", c.String(), err, out)
	}
	return string(out)
}

// R5.183: the grant, read back from a real folder ACL: the SID has an entry
// with list folder and traverse, and none after the revoke.
func TestAccountListRightReadBackFromTheACL(t *testing.T) {
	u, err := user.Current()
	if err != nil {
		t.Fatal(err)
	}
	dir := t.TempDir()
	// No inherited entry for the user, so the read-back sees only our own.
	icaclsOut(t, sys.Command{Name: "icacls", Args: []string{dir, "/inheritance:r"}})
	icaclsOut(t, accountGrantCmd(dir, u.Uid))
	shown := icaclsOut(t, sys.Command{Name: "icacls", Args: []string{dir}})
	if !strings.Contains(shown, "(RD,X)") && !strings.Contains(shown, "(RX)") {
		t.Errorf("no list entry after the grant: %s", shown)
	}
	if strings.Contains(icaclsOut(t, accountFindCmd(dir, u.Uid)), "No files with a matching SID") {
		t.Error("the SID has no entry after the grant")
	}
	icaclsOut(t, accountRevokeCmd(dir, u.Uid))
	if !strings.Contains(icaclsOut(t, accountFindCmd(dir, u.Uid)), "No files with a matching SID") {
		t.Error("the SID still has an entry after the revoke")
	}
}
