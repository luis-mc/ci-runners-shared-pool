package machines_test

import (
	"bytes"
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"encoding/binary"
	"errors"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"testing"

	"golang.org/x/crypto/ssh"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
)

// CRSP823: the password typed once (changes D59). The password is built at run
// time; no secret is written as a literal here.

func marker(t *testing.T) string {
	t.Helper()
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return fmt.Sprintf("pw-%x", b)
}

// authServer is an in-process SSH server that takes a password, keyboard-interactive,
// or both, and records every command with the standard input it was given.
type authServer struct {
	addr   string
	host   string
	port   int
	fp     string
	mu     sync.Mutex
	cmds   []string
	stdins []string
}

func newAuthServer(t *testing.T, pass, kbd bool, want string) *authServer {
	t.Helper()
	_, hostPriv, _ := ed25519.GenerateKey(rand.Reader)
	hostSigner, _ := ssh.NewSignerFromKey(hostPriv)
	cfg := &ssh.ServerConfig{}
	if pass {
		cfg.PasswordCallback = func(_ ssh.ConnMetadata, p []byte) (*ssh.Permissions, error) {
			if string(p) == want {
				return nil, nil
			}
			return nil, errors.New("denied")
		}
	}
	if kbd {
		cfg.KeyboardInteractiveCallback = func(_ ssh.ConnMetadata, c ssh.KeyboardInteractiveChallenge) (*ssh.Permissions, error) {
			ans, err := c("", "", []string{"Password: "}, []bool{false})
			if err != nil || len(ans) != 1 || ans[0] != want {
				return nil, errors.New("denied")
			}
			return nil, nil
		}
	}
	cfg.AddHostKey(hostSigner)
	ln, err := (&net.ListenConfig{}).Listen(t.Context(), "tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { _ = ln.Close() })
	s := &authServer{addr: ln.Addr().String(), fp: ssh.FingerprintSHA256(hostSigner.PublicKey())}
	h, p, _ := net.SplitHostPort(s.addr)
	s.host, s.port = h, func() int { n, _ := strconv.Atoi(p); return n }()
	go func() {
		for conn, err := ln.Accept(); err == nil; conn, err = ln.Accept() {
			go s.serve(conn, cfg)
		}
	}()
	return s
}

func (s *authServer) serve(conn net.Conn, cfg *ssh.ServerConfig) {
	sc, chans, reqs, err := ssh.NewServerConn(conn, cfg)
	if err != nil {
		_ = conn.Close()
		return
	}
	defer func() { _ = sc.Close() }()
	go ssh.DiscardRequests(reqs)
	for nc := range chans {
		ch, creqs, err := nc.Accept()
		if err != nil {
			continue
		}
		for rq := range creqs {
			if rq.Type != "exec" {
				_ = rq.Reply(false, nil)
				continue
			}
			n := binary.BigEndian.Uint32(rq.Payload[:4])
			cmd := string(rq.Payload[4 : 4+n])
			_ = rq.Reply(true, nil)
			var in bytes.Buffer
			buf := make([]byte, 256)
			for {
				k, err := ch.Read(buf)
				in.Write(buf[:k])
				if err != nil || bytes.IndexByte(in.Bytes(), '\n') >= 0 {
					break
				}
			}
			s.mu.Lock()
			s.cmds, s.stdins = append(s.cmds, cmd), append(s.stdins, in.String())
			s.mu.Unlock()
			_, _ = ch.Write([]byte("ok\n"))
			_, _ = ch.SendRequest("exit-status", false, []byte{0, 0, 0, 0})
			_ = ch.Close()
			break
		}
	}
}

func TestRealSSHRunnerSignsInWithAPassword(t *testing.T) { // CRSP823
	pw := marker(t)
	srv := newAuthServer(t, true, false, pw)
	r := machines.NewSSHRunner()
	tg := machines.SSHTarget{Host: srv.host, Port: srv.port, User: "ci", Password: []byte(pw), HostFingerprint: srv.fp}
	if _, err := r.Run(context.Background(), tg, "echo hi"); err != nil {
		t.Fatal(err)
	}
	if len(srv.cmds) != 1 || srv.cmds[0] != "echo hi" {
		t.Fatalf("server saw %v", srv.cmds)
	}
}

func TestRealSSHRunnerSignsInWithKeyboardInteractive(t *testing.T) { // CRSP823
	pw := marker(t)
	srv := newAuthServer(t, false, true, pw) // many servers offer only this for the same password
	r := machines.NewSSHRunner()
	tg := machines.SSHTarget{Host: srv.host, Port: srv.port, User: "ci", Password: []byte(pw), HostFingerprint: srv.fp}
	if _, err := r.Run(context.Background(), tg, "echo hi"); err != nil {
		t.Fatal(err)
	}
}

func TestRealSSHRunnerFeedsStandardInput(t *testing.T) { // CRSP823
	pw := marker(t)
	srv := newAuthServer(t, true, false, pw)
	r := machines.NewSSHRunner()
	tg := machines.SSHTarget{Host: srv.host, Port: srv.port, User: "ci", Password: []byte(pw), HostFingerprint: srv.fp, Stdin: []byte("line\n")}
	if _, err := r.Run(context.Background(), tg, "cat"); err != nil {
		t.Fatal(err)
	}
	if srv.stdins[0] != "line\n" {
		t.Fatalf("stdin = %q", srv.stdins[0])
	}
}

func TestSSHJoinWrongPasswordSaysSoAndWithdrawsTheCode(t *testing.T) { // CRSP823
	pw := marker(t)
	srv := newAuthServer(t, true, true, pw)
	e := newEnv(t, func(o *machines.Options) { o.SSH = machines.NewSSHRunner() })
	in := machines.SSHJoinInput{OS: "linux", SSHTarget: machines.SSHTarget{Host: srv.host, Port: srv.port, User: "ci", Password: []byte(pw + "x"), HostFingerprint: srv.fp}}
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	want := "The user name or password is not right for " + srv.host + "."
	reason, msg, ok := machines.RefusalReason(err)
	if !ok || reason != machines.ReasonWrongPassword || msg != want {
		t.Fatalf("got %v", err)
	}
	if !errors.Is(err, machines.ErrInvalid) {
		t.Fatal("a wrong password is a bad request")
	}
	if len(srv.cmds) != 0 {
		t.Fatalf("nothing runs: %v", srv.cmds)
	}
	noSecret(t, e, err.Error(), pw)
}

func TestSSHJoinPasswordNeedsNoKeyFile(t *testing.T) { // CRSP823: the old "choose an SSH key file" error
	f := &fakeSSH{}
	e := newEnv(t, func(o *machines.Options) { o.SSH = f })
	in := sshIn("linux", "SHA256:abc")
	in.Identity, in.Password = nil, []byte(marker(t))
	if _, err := e.Svc.JoinOverSSH(context.Background(), "owner", in); err != nil {
		t.Fatal(err)
	}
	in.Password = nil
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	if !errors.Is(err, machines.ErrInvalid) || err.Error() == "invalid value: choose an SSH key file" {
		t.Fatalf("neither password nor key: %v", err)
	}
	in.Password = []byte("a\nb")
	if _, err := e.Svc.JoinOverSSH(context.Background(), "owner", in); !errors.Is(err, machines.ErrInvalid) {
		t.Fatalf("a line break in a password: %v", err)
	}
}

// stdinSh runs the command on this machine as `sh -c`, with a fake sudo and a
// fake crsp first in PATH, so the sudo -S feed is tested for real.
type stdinSh struct {
	dir  string
	want string
	got  []string
}

func newStdinSh(t *testing.T, sudoPassword string) *stdinSh {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("needs sh")
	}
	d := t.TempDir()
	log := filepath.Join(d, "log")
	sudo := `#!/bin/sh
# fake sudo: -S reads the password from stdin
[ "$1" = "-n" ] && { echo "sudo: a password is required" >&2; exit 1; }
[ "$1" = "-S" ] || exit 2
shift; [ "$1" = "-p" ] && shift 2
IFS= read -r p
if [ "$p" != "$SUDO_WANT" ]; then echo "Sorry, try again." >&2; echo "sudo: 1 incorrect password attempt" >&2; exit 1; fi
if [ "$1" = "-v" ]; then [ -n "$SUDO_DENY" ] && { echo "ci is not in the sudoers file." >&2; exit 1; }; exit 0; fi
echo "sudo $*" >> "` + log + `"
exec "$@"
`
	crsp := "#!/bin/sh\necho \"crsp $*\" >> \"" + log + "\"\n"
	// The machine type read must not depend on the host that runs the test: a build container would say "docker".
	virt := "#!/bin/sh\necho none\nexit 1\n"
	for n, body := range map[string]string{"sudo": sudo, "crsp": crsp, "systemd-detect-virt": virt} {
		if err := os.WriteFile(filepath.Join(d, n), []byte(body), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	return &stdinSh{dir: d, want: sudoPassword}
}

func (s *stdinSh) HostKey(context.Context, machines.SSHTarget) (string, error) {
	return "SHA256:abc", nil
}

func (s *stdinSh) Run(ctx context.Context, t machines.SSHTarget, command string) (string, error) {
	s.got = append(s.got, command)
	c := exec.CommandContext(ctx, "sh", "-c", command)
	c.Env = []string{"PATH=" + s.dir + ":/usr/bin:/bin", "SUDO_WANT=" + s.want, "SUDO_DENY=" + os.Getenv("CRSP_TEST_DENY")}
	c.Stdin = bytes.NewReader(t.Stdin)
	out, err := c.CombinedOutput()
	return string(out), err
}

func TestSSHJoinFeedsTheTypedPasswordToSudoOnce(t *testing.T) { // CRSP823
	pw := marker(t)
	sh := newStdinSh(t, pw)
	e := newEnv(t, func(o *machines.Options) { o.SSH = sh })
	in := sshIn("linux", "SHA256:abc")
	in.Identity, in.Password = nil, []byte(pw)
	pwBytes := in.Password
	if _, err := e.Svc.JoinOverSSH(context.Background(), "owner", in); err != nil {
		t.Fatal(err)
	}
	cmd := sh.got[len(sh.got)-1] // the first read is the machine type (systemd-detect-virt)
	if strings.Contains(cmd, pw) || strings.Contains(cmd, "sudo -n") {
		t.Fatalf("the password is never in the command, and sudo has no -n: %s", cmd)
	}
	if !strings.Contains(cmd, "sudo -S") {
		t.Fatalf("sudo -S: %s", cmd)
	}
	logged, _ := os.ReadFile(filepath.Join(sh.dir, "log"))
	if !strings.Contains(string(logged), "crsp agent install --controller pool.lan:8461 ") || !strings.Contains(string(logged), " --yes") {
		t.Fatalf("the install did not run under sudo: %q", logged)
	}
	for _, b := range pwBytes {
		if b != 0 {
			t.Fatal("the password must be zeroed after the join")
		}
	}
	noSecret(t, e, string(logged)+cmd, pw)
}

func TestSSHJoinSeparateSudoPassword(t *testing.T) { // CRSP823
	pw, sudoPw := marker(t), marker(t)
	sh := newStdinSh(t, sudoPw)
	e := newEnv(t, func(o *machines.Options) { o.SSH = sh })
	in := sshIn("macos", "SHA256:abc")
	in.Identity, in.Password, in.SudoPassword = nil, []byte(pw), []byte(sudoPw)
	if _, err := e.Svc.JoinOverSSH(context.Background(), "owner", in); err != nil {
		t.Fatal(err)
	}
	in = sshIn("macos", "SHA256:abc")
	in.Identity, in.Password, in.SudoPassword = nil, []byte(pw), []byte(sudoPw+"x")
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	reason, msg, ok := machines.RefusalReason(err)
	if !ok || reason != machines.ReasonWrongPassword || msg != "The sudo password is not right for build1.lan." {
		t.Fatalf("got %v", err)
	}
}

func TestSSHJoinNotAnAdministratorRunsNothing(t *testing.T) { // CRSP823
	pw := marker(t)
	t.Setenv("CRSP_TEST_DENY", "1")
	sh := newStdinSh(t, pw)
	e := newEnv(t, func(o *machines.Options) { o.SSH = sh })
	in := sshIn("linux", "SHA256:abc")
	in.Identity, in.Password = nil, []byte(pw)
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	reason, msg, ok := machines.RefusalReason(err)
	if !ok || reason != machines.ReasonNotAdmin || msg != "ci is not an administrator on build1.lan. Sign in as one." {
		t.Fatalf("got %v", err)
	}
	if _, statErr := os.Stat(filepath.Join(sh.dir, "log")); statErr == nil {
		t.Fatal("nothing runs for a user who is not an administrator")
	}
	noSecret(t, e, err.Error(), pw)
}

func TestSSHJoinWindowsNonAdminIsRefusedWithTheReason(t *testing.T) { // CRSP823
	pw := marker(t)
	f := &winFake{admin: false}
	e := newEnv(t, func(o *machines.Options) { o.SSH = f })
	in := machines.SSHJoinInput{OS: "windows", SSHTarget: machines.SSHTarget{Host: "win1.lan", User: "ci", Password: []byte(pw), HostFingerprint: "SHA256:abc"}}
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	_, msg, ok := machines.RefusalReason(err)
	if !ok || msg != "ci is not an administrator on win1.lan. Sign in as one." {
		t.Fatalf("got %v", err)
	}
	if f.installed {
		t.Fatal("nothing runs")
	}
}

// winFake answers the Windows steps up to the admin check.
type winFake struct {
	admin     bool
	installed bool
	mu        sync.Mutex
}

func (w *winFake) HostKey(context.Context, machines.SSHTarget) (string, error) {
	return "SHA256:abc", nil
}

func (w *winFake) Run(_ context.Context, t machines.SSHTarget, cmd string) (string, error) {
	w.mu.Lock()
	defer w.mu.Unlock()
	if len(t.Stdin) > 0 {
		return "", errors.New("Windows gets no sudo input")
	}
	switch {
	case strings.HasPrefix(cmd, "echo %OS%"):
		return "Windows_NT\r\n", nil
	case strings.Contains(cmd, "-EncodedCommand") && !w.installed:
		if w.admin {
			return "CRSP_ADMIN\r\nCRSP_ARCH=AMD64\r\nCRSP_EXE=C:\\Program Files\\crsp\\crsp.exe\r\n", nil
		}
		return "CRSP_NOT_ADMIN\r\nCRSP_ARCH=AMD64\r\nCRSP_EXE=\r\n", nil
	}
	w.installed = true
	return "", nil
}

// The password never reaches an error text, an audit row or the answer, even
// when the remote side echoes it back.
func TestSSHJoinPasswordNeverReachesTextsOrAuditRows(t *testing.T) { // CRSP823
	pw := marker(t)
	f := &fakeSSH{fail: errors.New("exit status 1"), out: "sudo said: " + pw + " is wrong"}
	e := newEnv(t, func(o *machines.Options) { o.SSH = f })
	in := sshIn("linux", "SHA256:abc")
	in.Identity, in.Password = nil, []byte(pw)
	_, err := e.Svc.JoinOverSSH(context.Background(), "owner", in)
	if err == nil {
		t.Fatal("want a failure")
	}
	noSecret(t, e, err.Error(), pw)
	for _, c := range f.runs {
		if strings.Contains(c, pw) {
			t.Fatal("the password is in a command line")
		}
	}
}

// noSecret fails when the secret is in the text or in any audit row.
func noSecret(t *testing.T, e *env, text, secret string) {
	t.Helper()
	if strings.Contains(text, secret) {
		t.Fatalf("the secret is in a text shown or logged: %q", text)
	}
	for _, a := range e.Repo.AuditLog() {
		if strings.Contains(fmt.Sprintf("%+v", a), secret) {
			t.Fatalf("the secret is in an audit row: %+v", a)
		}
	}
}

func TestSSHJoinPasswordWrapsTheInstallerAfterTheAdminCheck(t *testing.T) { // CRSP823
	pw := marker(t)
	f := &fakeSSH{}
	ai := &fakeAgentInstallers{self: true}
	e := newEnv(t, func(o *machines.Options) { o.SSH = f; o.AgentInstallers = ai })
	in := sshIn("linux", "SHA256:abc")
	in.Identity, in.Password = nil, []byte(pw)
	if _, err := e.Svc.JoinOverSSH(context.Background(), "owner", in); err != nil {
		t.Fatal(err)
	}
	c := f.runs[0]
	check := strings.Index(c, "crsp_sudo -v")
	download := strings.Index(c, "curl")
	if check < 0 || download < 0 || check > download {
		t.Fatalf("sudo is checked before anything is downloaded: %d %d", check, download)
	}
	if strings.Contains(c, "sudo -n") || strings.Contains(c, pw) || !strings.Contains(c, "crsp_sudo sh crsp-agent/install.sh") {
		t.Fatalf("command: %s", c)
	}
}
