//go:build windows

package trayserver

import (
	"fmt"
	"os"
	"runtime"
	"strings"
	"syscall"
	"testing"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The pipe's DACL is read back from the live pipe: the service, administrators
// and the interactive user, and nobody else (tray R5.9, R6.8).
func TestPipeAccessIsServiceAdminsAndInteractiveUser(t *testing.T) {
	name := testPipe("", os.Getpid())
	ln, err := listenPipe(name)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()
	pl := ln.(*pipeListener)
	sd, err := windows.GetSecurityInfo(pl.first, windows.SE_KERNEL_OBJECT, windows.DACL_SECURITY_INFORMATION)
	if err != nil {
		t.Fatal(err)
	}
	dacl, _, err := sd.DACL()
	if err != nil || dacl == nil {
		t.Fatalf("no DACL: %v", err)
	}
	granted := map[string]windows.ACCESS_MASK{}
	for i := uint32(0); i < uint32(dacl.AceCount); i++ {
		var ace *windows.ACCESS_ALLOWED_ACE
		if err := windows.GetAce(dacl, i, &ace); err != nil {
			t.Fatal(err)
		}
		if ace.Header.AceType != windows.ACCESS_ALLOWED_ACE_TYPE {
			t.Fatalf("unexpected ACE type %d", ace.Header.AceType)
		}
		sid := (*windows.SID)(unsafe.Pointer(&ace.SidStart))
		granted[sid.String()] = ace.Mask
	}
	for _, want := range []string{"S-1-5-18", "S-1-5-32-544", "S-1-5-4"} {
		if _, ok := granted[want]; !ok {
			t.Errorf("%s has no access; DACL: %v", want, granted)
		}
	}
	if m := granted["S-1-5-4"]; m&0x4 != 0 { // FILE_CREATE_PIPE_INSTANCE
		t.Errorf("the interactive user may create a pipe instance: mask %#x", uint32(m))
	}
	if len(granted) != 3 {
		t.Errorf("only the service, administrators and the interactive user may have access; DACL: %v", granted)
	}
	for _, sid := range []string{"S-1-5-11", "S-1-1-0", "S-1-5-32-545"} { // Authenticated Users, Everyone, Users
		if _, ok := granted[sid]; ok {
			t.Errorf("%s must not have access", sid)
		}
	}
}

// A caller whose token is neither interactive nor an administrator is refused
// by the system when it opens the pipe; the same caller with those groups
// connects. This is the account that runs jobs.
func TestPipeRefusesACallerThatIsNotInteractive(t *testing.T) {
	name := testPipe("b-", os.Getpid())
	ln, err := listenPipe(name)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()

	var self windows.Token
	if err := windows.OpenProcessToken(windows.CurrentProcess(), windows.TOKEN_DUPLICATE|windows.TOKEN_QUERY, &self); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = self.Close() }()
	if !localToken(self) {
		t.Skip("this test process is neither interactive nor an administrator")
	}

	// With its groups the caller opens the pipe.
	if err := openAs(t, self, name, false); err != nil {
		t.Fatalf("the interactive user is refused: %v", err)
	}
	// With the interactive and administrator groups switched off (a token like a
	// service account's) the system answers access denied.
	err = openAs(t, self, name, true)
	if err == nil {
		t.Fatal("a caller without the interactive and administrator groups was let in")
	}
	if err != windows.ERROR_ACCESS_DENIED {
		t.Fatalf("want access denied, got %v", err)
	}
}

var procCreateRestrictedToken = windows.NewLazySystemDLL("advapi32.dll").NewProc("CreateRestrictedToken")

// openAs opens the pipe on a locked thread that impersonates a copy of tok,
// with the interactive and administrator groups disabled when restrict is set.
func openAs(t *testing.T, tok windows.Token, name string, restrict bool) error {
	t.Helper()
	var imp windows.Token
	if err := windows.DuplicateTokenEx(tok, windows.TOKEN_ALL_ACCESS, nil, windows.SecurityImpersonation, windows.TokenImpersonation, &imp); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = imp.Close() }()
	use := imp
	if restrict {
		var disable []windows.SIDAndAttributes
		for _, w := range []windows.WELL_KNOWN_SID_TYPE{windows.WinInteractiveSid, windows.WinBuiltinAdministratorsSid} {
			sid, err := windows.CreateWellKnownSid(w)
			if err != nil {
				t.Fatal(err)
			}
			disable = append(disable, windows.SIDAndAttributes{Sid: sid})
		}
		var out windows.Token
		r, _, e := procCreateRestrictedToken.Call(uintptr(imp), 0, uintptr(len(disable)), uintptr(unsafe.Pointer(&disable[0])), 0, 0, 0, 0, uintptr(unsafe.Pointer(&out)))
		if r == 0 {
			t.Fatalf("CreateRestrictedToken: %v", e)
		}
		defer func() { _ = out.Close() }()
		use = out
	}
	var openErr error
	done := make(chan struct{})
	go func() {
		defer close(done)
		runtime.LockOSThread()
		defer runtime.UnlockOSThread()
		if err := windows.SetThreadToken(nil, use); err != nil {
			openErr = fmt.Errorf("SetThreadToken: %w", err)
			return
		}
		defer func() { _ = windows.RevertToSelf() }()
		h, err := openPipe(name)
		if err != nil {
			openErr = err
			return
		}
		_ = windows.CloseHandle(h)
	}()
	<-done
	if errno, ok := openErr.(syscall.Errno); ok {
		return errno
	}
	return openErr
}

// The caller's token tells the channel whether it is the person at the machine.
func TestPeerOfNamesTheCallerAndItsGroups(t *testing.T) {
	name := testPipe("c-", os.Getpid())
	ln, err := listenPipe(name)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = ln.Close() }()
	type res struct {
		c   Caller
		err error
	}
	got := make(chan res, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			got <- res{err: err}
			return
		}
		defer func() { _ = conn.Close() }()
		c, err := PeerOf(conn)
		got <- res{c, err}
	}()
	h, err := openPipe(name)
	if err != nil {
		t.Fatal(err)
	}
	defer func() { _ = windows.CloseHandle(h) }()
	r := <-got
	if r.err != nil {
		t.Fatal(r.err)
	}
	if !strings.HasPrefix(r.c.OSUser, "S-1-5-") {
		t.Fatalf("the caller is named by its SID: %q", r.c.OSUser)
	}
	var self windows.Token
	if err := windows.OpenProcessToken(windows.CurrentProcess(), windows.TOKEN_QUERY, &self); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = self.Close() }()
	if r.c.Local != localToken(self) {
		t.Fatalf("Local = %v", r.c.Local)
	}
}

// testPipe is a pipe name of this test process that is not the service's own.
func testPipe(part string, pid int) string {
	return fmt.Sprintf("%s%s%s%d", `\\.\pipe\`, "crsp-tray-test-", part, pid)
}
