package machines

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"net"
	"regexp"
	"strings"
	"time"
)

// Join over SSH (machines R5.3a, RES3, owner decision D59). It is the optional
// path beside copy-and-wait: the controller opens one SSH session to a Linux
// or macOS machine, runs the install command there and closes it. The key file
// or the password is read for that one session; it is not written to the
// database, to disk, to a log or to an audit row, and its bytes are zeroed
// afterwards. The password is typed once (CRSP823, owner decisions 25 and 27 Dec
// 2026, which change D59): the controller signs in with it (password and
// keyboard-interactive) and feeds it to `sudo -S` on Linux and macOS.

// SSHTarget is where and as whom the controller connects.
type SSHTarget struct {
	Host string
	Port int
	User string
	// Identity is the private key file's content, used once.
	Identity []byte
	// Password is the password typed once. It signs in (password and
	// keyboard-interactive) and, on Linux and macOS, goes to sudo.
	Password []byte
	// SudoPassword is used for sudo only when it differs from Password.
	SudoPassword []byte
	// Stdin is fed to the command's standard input: one line, the sudo password.
	// JoinOverSSH makes it for one run and zeroes it after.
	Stdin []byte
	// HostFingerprint is the SHA256 fingerprint of the host key the owner
	// confirmed ("SHA256:..."); empty on the first call.
	HostFingerprint string
}

// SSHRunner runs one command on a remote host over SSH. The real one is in
// sshexec.go; tests give a fake.
type SSHRunner interface {
	// HostKey returns the host key fingerprint the host presents.
	HostKey(ctx context.Context, t SSHTarget) (string, error)
	// Run connects, checks the host key against t.HostFingerprint, runs the
	// command and returns its combined output.
	Run(ctx context.Context, t SSHTarget, command string) (string, error)
}

// SSHJoinInput is a join over SSH request. OS is the remote system ("linux",
// "macos" or "windows").
type SSHJoinInput struct {
	OS string
	SSHTarget
}

var (
	hostRe = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9.\-:]*[A-Za-z0-9])?$`)
	userRe = regexp.MustCompile(`^[a-z_][a-z0-9_\-.]{0,31}$`)
)

// JoinOverSSH makes a join code and runs the install command on the machine.
// The first call (no confirmed host fingerprint) only reads the host key and
// answers NeedsConfirmationError carrying the fingerprint; nothing is made and
// nothing is run. The second call carries the fingerprint the owner confirmed.
func (s *Service) JoinOverSSH(ctx context.Context, actor string, in SSHJoinInput) (CreatedCode, error) {
	defer func() {
		zero(in.Identity)
		zero(in.Password)
		zero(in.SudoPassword)
		zero(in.Stdin)
	}()
	if s.o.SSH == nil {
		return CreatedCode{}, fmt.Errorf("%w: joining over SSH is not available here", ErrNotSupported)
	}
	if in.OS != "linux" && in.OS != "macos" && in.OS != "windows" {
		return CreatedCode{}, fmt.Errorf("%w: SSH join is for Linux, macOS and Windows", ErrInvalid)
	}
	in.Host, in.User = strings.TrimSpace(in.Host), strings.TrimSpace(in.User)
	if in.Host == "" || !hostRe.MatchString(in.Host) {
		return CreatedCode{}, fmt.Errorf("%w: the host is not a name or an address", ErrInvalid)
	}
	if !userRe.MatchString(in.User) {
		return CreatedCode{}, fmt.Errorf("%w: the user name is not valid", ErrInvalid)
	}
	if len(in.Identity) == 0 && len(in.Password) == 0 {
		return CreatedCode{}, fmt.Errorf("%w: type the password or choose an SSH key file", ErrInvalid)
	}
	if bytes.ContainsAny(in.Password, "\r\n") || bytes.ContainsAny(in.SudoPassword, "\r\n") {
		return CreatedCode{}, fmt.Errorf("%w: a password cannot hold a line break", ErrInvalid)
	}
	fed := in.OS != "windows" && len(in.Password) > 0 // sudo gets the typed password (no -n)
	if in.Port == 0 {
		in.Port = 22
	}
	if in.Port < 1 || in.Port > 65535 {
		return CreatedCode{}, fmt.Errorf("%w: the port is not valid", ErrInvalid)
	}
	ctx, cancel := context.WithTimeout(ctx, 2*time.Minute)
	defer cancel()
	if in.HostFingerprint == "" {
		fp, err := s.o.SSH.HostKey(ctx, in.SSHTarget)
		if err != nil {
			return CreatedCode{}, fmt.Errorf("%w: could not reach %s: %s", ErrInvalid, net.JoinHostPort(in.Host, fmt.Sprint(in.Port)), err)
		}
		return CreatedCode{}, &NeedsConfirmationError{
			Message: "Confirm the host key of " + in.Host + " before crsp signs in.",
			Names:   []string{fp},
		}
	}
	// The machine type is read after sign-in and before anything is made or installed: a container is not a machine.
	if in.OS == "linux" {
		out, err := s.o.SSH.Run(ctx, in.SSHTarget, "systemd-detect-virt --container")
		if refused := rootRefused(in.User, err); refused != nil && out == "" {
			return CreatedCode{}, refused
		}
		if containerType(out) != "" {
			return CreatedCode{}, containerStop(in.Host)
		}
	}
	created, err := s.CreateJoinCode(ctx, actor, DefaultCodeTTL)
	if err != nil {
		return CreatedCode{}, err
	}
	var cmd string
	host := s.ControllerFor(in.Host)
	for _, c := range s.baseCommandsAt(host, created.Code) {
		if c.OS == in.OS {
			cmd = strings.Replace(c.Command, "sudo ", "sudo -n ", 1) // key only: sudo must not ask
			if fed {
				cmd = strings.Replace(c.Command, "sudo ", sudoFed+" ", 1)
			}
		}
	}
	cmd += " --yes" // nobody can type the yes over SSH
	if fed {
		pw := in.Password
		if len(in.SudoPassword) > 0 {
			pw = in.SudoPassword
		}
		in.Stdin = append(append(in.Stdin[:0], pw...), '\n')
	}
	if in.OS != "windows" && s.o.AgentInstallers != nil {
		wrapped, perr := s.unixInstallCommand(ctx, in.OS, cmd, s.consoleAt(host), fed)
		if perr != nil {
			_ = s.o.Repo.Audit(ctx, actor, "join_code.ssh_failed", created.JoinCode.ID, in.User+"@"+in.Host)
			_, _ = s.o.Repo.RevokeJoinCode(ctx, created.JoinCode.ID, s.now())
			return CreatedCode{}, fmt.Errorf("%w: %s", ErrInvalid, perr)
		}
		cmd = wrapped
		_ = s.o.Repo.Audit(ctx, actor, "join_code.ssh_step", created.JoinCode.ID, "installing the agent if crsp is missing")
	} else if fed {
		cmd = "sh -c " + shQuote(sudoPrelude+cmd+"\n")
	}
	var out string
	if in.OS == "windows" {
		out, err = s.joinWindows(ctx, in, strings.TrimPrefix(cmd, "crsp.exe "), func(step string) {
			_ = s.o.Repo.Audit(ctx, actor, "join_code.ssh_step", created.JoinCode.ID, step)
		})
	} else {
		out, err = s.o.SSH.Run(ctx, in.SSHTarget, cmd)
	}
	if err != nil {
		_ = s.o.Repo.Audit(ctx, actor, "join_code.ssh_failed", created.JoinCode.ID, in.User+"@"+in.Host)
		_, _ = s.o.Repo.RevokeJoinCode(ctx, created.JoinCode.ID, s.now())
		if refused := rootRefused(in.User, err); refused != nil {
			return CreatedCode{}, refused
		}
		if errors.Is(err, ErrNotAdmin) || (fed && strings.Contains(out, sudoNotAdminMark)) {
			return CreatedCode{}, &joinErr{reason: ReasonNotAdmin, msg: in.User + " is not an administrator on " + in.Host + ". Sign in as one."}
		}
		if errors.Is(err, ErrSSHAuth) || (fed && strings.Contains(out, sudoBadPasswordMark)) {
			msg := "The user name or password is not right for " + in.Host + "."
			switch {
			case len(in.Password) == 0:
				msg = "The key file is not accepted by " + in.Host + " for " + in.User + "."
			case len(in.SudoPassword) > 0 && !errors.Is(err, ErrSSHAuth):
				msg = "The sudo password is not right for " + in.Host + "."
			}
			return CreatedCode{}, &joinErr{reason: ReasonWrongPassword, msg: msg}
		}
		shown := scrub(tail(err.Error()+" "+out), created.Code, in.Password, in.SudoPassword)
		return CreatedCode{}, fmt.Errorf("%w: the install command did not finish on %s: %s", ErrInvalid, in.Host, shown)
	}
	_ = s.o.Repo.Audit(ctx, actor, "join_code.ssh", created.JoinCode.ID, in.User+"@"+in.Host)
	s.trackCode(created.JoinCode.ID, "ssh") // the join goes on in the background (LOOK431, D807)
	created.Code = ""                       // the code stays on the machine; the caller needs only its record
	return created, nil
}

func tail(s string) string {
	s = strings.TrimSpace(s)
	if len(s) > 400 {
		return s[len(s)-400:]
	}
	return s
}

// zero overwrites a secret in place.
func zero(b []byte) {
	for i := range b {
		b[i] = 0
	}
}

// scrub hides the join code and every secret of the join in a text that is
// shown to the owner, so a remote error that echoes one cannot leak it.
func scrub(text, code string, secrets ...[]byte) string {
	text = strings.ReplaceAll(text, code, "<join code>")
	for _, sec := range secrets {
		if len(sec) > 0 {
			text = strings.ReplaceAll(text, string(sec), "<password>")
		}
	}
	return text
}

// ErrSSHAuth is returned by a runner when the machine refused the sign-in.
var ErrSSHAuth = errors.New("the machine refused the sign-in")

// Reasons the console can act on, next to ReasonRootPasswordRefused.
const (
	ReasonWrongPassword = "wrong_password"
	ReasonNotAdmin      = "not_admin"
)
