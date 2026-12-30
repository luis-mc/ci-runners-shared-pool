package machines

import (
	"context"
	"errors"
	"fmt"
	"net/url"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joinfile"
)

// Agent push to Linux and macOS over SSH, and the manual command (CRSP304,
// operations R5.130 and R5.131). When the machine has no `crsp`, the install
// command first downloads the agent installer of the machine's CPU from the
// controller's own LAN link (or the release), checks its SHA-256 before it opens
// the archive and runs the installer's install.sh. Over SSH the owner never sees
// an installer; the audit log holds the step, never a secret.

var (
	errBadInstaller  = errors.New("the installer source gave an address or a checksum that is not valid")
	errNoFingerprint = errors.New("this controller has no certificate fingerprint to pin the installer download to")
)

// baseOf is scheme and host of an address: https://pool.lan:8460.
func baseOf(raw string) string {
	u, err := url.Parse(raw)
	if err != nil {
		return ""
	}
	return u.Scheme + "://" + u.Host
}

func shQuote(s string) string { return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'" }

// agentRefs asks the source for the installer of each CPU of an OS and checks
// what it answers; both are needed because the CPU of the machine is read there.
func (s *Service) agentRefs(ctx context.Context, osName, console string) ([2]PackageRef, error) {
	var picks [2]PackageRef
	for i, arch := range []string{"amd64", "arm64"} {
		var ref PackageRef
		var err error
		if at, ok := s.o.AgentInstallers.(agentInstallerAt); ok && console != "" {
			ref, err = at.AgentInstallerAt(ctx, osName, arch, console)
		} else {
			ref, err = s.o.AgentInstallers.AgentInstaller(ctx, osName, arch)
		}
		if err != nil {
			return picks, fmt.Errorf("crsp may not be on the machine and its installer could not be found: %w", err)
		}
		if !shaRe.MatchString(ref.SHA256) || !winRoot.MatchString(ref.Name) || !strings.HasPrefix(ref.URL, "https://") || strings.ContainsAny(ref.URL, "\r\n") {
			return picks, errBadInstaller
		}
		picks[i] = ref
	}
	return picks, nil
}

// sudoFed is the shell function that runs sudo with the password typed once
// (CRSP823). The password is the first line of the script's standard input; the
// script reads it into a shell variable (never the environment, never the
// command line) and gives it to `sudo -S` on a pipe. A first `sudo -v` checks the
// user is an administrator before anything is downloaded or run.
const (
	sudoFed             = "crsp_sudo"
	sudoNotAdminMark    = "CRSP_NOT_ADMIN"
	sudoBadPasswordMark = "CRSP_BAD_PASSWORD"
	sudoPrelude         = `IFS= read -r CRSP_PW || { echo CRSP_BAD_PASSWORD >&2; exit 1; }
crsp_sudo() { printf '%s\n' "$CRSP_PW" | sudo -S -p '' "$@"; }
CRSP_E="$(crsp_sudo -v 2>&1 >/dev/null)" || {
  case "$CRSP_E" in
    *"not in the sudoers"*|*"may not run sudo"*|*"not allowed"*) echo CRSP_NOT_ADMIN >&2 ;;
    *) echo CRSP_BAD_PASSWORD >&2 ;;
  esac
  exit 1
}
unset CRSP_E
`
)

// unixScript is the shell text that installs crsp when it is missing and then
// runs cmd. sudo is "sudo -n" over SSH (nobody can type a password) and "sudo" in
// a command a person pastes. It says each step it takes, and plainly what is
// missing on the machine (CRSP827).
func unixScript(picks [2]PackageRef, sudo, fingerprint, cmd string) string {
	pinned := picks[0].SelfSigned || picks[1].SelfSigned
	lines := []string{}
	if sudo == sudoFed {
		lines = append(lines, strings.TrimRight(sudoPrelude, "\n"))
	}
	lines = append(lines, `die() { echo "crsp: $1" >&2; exit 1; }`, `say() { echo "crsp: $1"; }`)
	if pinned {
		// The controller's own address is reached only with its pinned certificate (CRSP133 rules,
		// as the join file): the chain must hold the certificate with the fingerprint and the
		// server certificate must be signed by it; curl then keeps to that server key.
		lines = append(lines, "FINGERPRINT="+shQuote(fingerprint), `BASE=`+shQuote(baseOf(picks[0].URL)), strings.TrimRight(joinfile.ShellPin, "\n"))
	}
	// get: curl when there is one; else wget, after the same check of the controller certificate. The
	// archive is checked against its SHA-256 whichever tool fetched it.
	lines = append(lines, strings.TrimRight(getFunc(pinned), "\n"))
	lines = append(lines,
		"if ! command -v crsp >/dev/null 2>&1; then",
		`  case "$(uname -m)" in`,
	)
	for i, pat := range []string{"x86_64|amd64", "aarch64|arm64"} {
		p := picks[i]
		k := ""
		if p.SelfSigned {
			k = "1" // fetch with the pinned certificate; the SHA-256 is still checked
		}
		lines = append(lines, fmt.Sprintf("    %s) N=%s; U=%s; S=%s; P=%s ;;", pat, shQuote(p.Name), shQuote(p.URL), shQuote(p.SHA256), shQuote(k)))
	}
	lines = append(lines,
		"    *) die 'this CPU is not supported by the agent installer' ;;",
		"  esac",
		`  command -v tar >/dev/null 2>&1 || die 'tar is missing. Install it first, for example: sudo apt-get install -y tar'`,
		`  command -v sha256sum >/dev/null 2>&1 || command -v shasum >/dev/null 2>&1 || die 'sha256sum is missing. Install it first, for example: sudo apt-get install -y coreutils'`,
		`  d="$(mktemp -d)" || exit 1; TMP="$d"`,
		`  trap 'rm -rf "$d"' EXIT`,
		`  say 'step 1 of 3: downloading the agent installer'`,
		`  ( cd "$d" && get "$U" "$N" "$P" ) || die 'the agent installer did not download'`,
		`  say 'step 2 of 3: checking its sha256'`,
		`  ( cd "$d" && if command -v sha256sum >/dev/null 2>&1; then echo "$S  $N" | sha256sum -c - >/dev/null; else echo "$S  $N" | shasum -a 256 -c - >/dev/null; fi ) || die 'the sha256 of the agent installer is not the expected one; nothing was installed'`,
		`  say 'step 3 of 3: installing'`,
		`  ( cd "$d" && tar xzf "$N" && `+sudo+` sh crsp-agent/install.sh ) || die 'the agent installer did not finish'`,
		"fi",
		`say 'joining the controller'`,
		cmd,
	)
	return strings.Join(lines, "\n") + "\n"
}

// unixInstallCommand wraps the install command cmd of an SSH join. The whole is
// one `sh -c` argument, because the login shell of the machine can be any shell.
func (s *Service) unixInstallCommand(ctx context.Context, osName, cmd, console string, fed bool) (string, error) {
	picks, err := s.agentRefs(ctx, osName, console)
	if err != nil {
		return "", err
	}
	sudo := "sudo -n"
	if fed {
		sudo = sudoFed
	}
	return "sh -c " + shQuote(unixScript(picks, sudo, s.o.Fingerprint, cmd)), nil
}

// manualInstall is the command a person pastes: the same download and check,
// then the install command. Linux and macOS get one `sh -c` line, Windows a
// PowerShell block that picks the installer of its CPU.
func (s *Service) manualInstall(ctx context.Context, osName, cmd, console string) (string, error) {
	picks, err := s.agentRefs(ctx, osName, console)
	if err != nil {
		return "", err
	}
	if osName != "windows" {
		if (picks[0].SelfSigned || picks[1].SelfSigned) && !shaRe.MatchString(strings.ToLower(strings.ReplaceAll(s.o.Fingerprint, ":", ""))) {
			return "", errNoFingerprint
		}
		return unixScript(picks, "sudo", s.o.Fingerprint, cmd), nil
	}
	pin := strings.ToLower(strings.ReplaceAll(s.o.Fingerprint, ":", ""))
	var b strings.Builder
	b.WriteString("$crsp = Join-Path $env:ProgramFiles 'crsp\\crsp.exe'\n")
	b.WriteString("if (-not (Test-Path $crsp)) {\n")
	for i, arch := range []string{"AMD64", "ARM64"} {
		ref := picks[i]
		if ref.SelfSigned {
			if !shaRe.MatchString(pin) {
				return "", errNoFingerprint
			}
			ref.PinSHA256 = pin
		}
		kw := "if"
		if i == 1 {
			kw = "elseif"
		}
		fmt.Fprintf(&b, "%s ($env:PROCESSOR_ARCHITECTURE -eq '%s') {\n%s}\n", kw, arch, winDownloadScript(ref))
	}
	b.WriteString("}\n")
	b.WriteString("& $crsp " + strings.TrimPrefix(cmd, "crsp.exe ") + "\n")
	return b.String(), nil
}

// getFunc is the shell function get URL FILE PIN of the install script (CRSP827): curl, else wget.
func getFunc(pinned bool) string {
	pin := `    if [ -n "$3" ]; then fetch "$1" "$2"; else curl -fsSL -o "$2" "$1"; fi`
	wpin := `    if [ -n "$3" ]; then pin_controller; fi`
	if !pinned {
		pin = `    curl -fsSL -o "$2" "$1"`
		wpin = ""
	}
	lines := []string{
		"get() {",
		`  if command -v curl >/dev/null 2>&1; then`,
		pin,
		`  elif command -v wget >/dev/null 2>&1; then`,
	}
	if wpin != "" {
		lines = append(lines, wpin)
	}
	lines = append(lines,
		`    wget -q --no-check-certificate -O "$2" "$1"`,
		`  else`,
		`    die 'curl and wget are both missing. Install curl first: sudo apt-get install -y curl'`,
		`  fi`,
		"}",
	)
	return strings.Join(lines, "\n") + "\n"
}
