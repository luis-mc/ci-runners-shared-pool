package machines

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

// The join command a person pastes (CRSP827): one short command that fetches an install
// script from the controller (curl, else wget), and the same in three short commands to
// paste one at a time. The script is made when the command is made and works while its
// join code waits; the join code inside it still works once and lasts 15 minutes.

// InstallPath is where the controller serves an install script (machines R5.3).
const InstallPath = "/install/"

// InstallRequest says for whom the commands are made.
type InstallRequest struct {
	// Code is the join code in the commands; empty makes the commands with a placeholder.
	Code string
	// CodeID is the id of that code: the script is served only while that code waits.
	CodeID  string
	Expires time.Time
	// Controller is the address the owner chose for the commands; empty picks one.
	Controller string
	// Target is the address of the machine to join, to pick the controller's address on its subnet.
	Target string
	// PackageManager names the install line for a missing curl: apt, dnf, zypper or apk.
	PackageManager string
}

// InstallSet is the commands and the address they carry.
type InstallSet struct {
	Address   string
	Addresses []string
	Commands  []InstallCommand
}

var controllerHostRe = regexp.MustCompile(`^[A-Za-z0-9]([A-Za-z0-9.\-]*[A-Za-z0-9])?$`)

// installScript is a made install script, kept in memory until its join code ends.
type installScript struct {
	body    string
	codeID  string
	expires time.Time
}

type scriptStore struct {
	mu sync.Mutex
	m  map[string]installScript
}

// agentInstallerAt is an AgentInstallerSource that can point its LAN links at another console address.
type agentInstallerAt interface {
	AgentInstallerAt(ctx context.Context, goos, goarch, console string) (PackageRef, error)
}

// consoleAt is the console address as the machine at host reaches it.
func (s *Service) consoleAt(host string) string {
	if s.o.ConsoleURL == "" || host == "" {
		return s.o.ConsoleURL
	}
	u, err := url.Parse(s.o.ConsoleURL)
	if err != nil || u.Host == "" {
		return s.o.ConsoleURL
	}
	if _, port, err := net.SplitHostPort(u.Host); err == nil {
		u.Host = net.JoinHostPort(host, port)
	} else {
		u.Host = host
	}
	return strings.TrimRight(u.String(), "/")
}

// controllerChoice is the address the commands carry.
func (s *Service) controllerChoice(req InstallRequest) string {
	if c := strings.TrimSpace(req.Controller); c != "" && controllerHostRe.MatchString(c) {
		return c
	}
	return s.ControllerFor(req.Target)
}

var pmLines = map[string]string{
	"apt":    "sudo apt-get install -y curl",
	"dnf":    "sudo dnf install -y curl",
	"zypper": "sudo zypper install -y curl",
	"apk":    "apk add curl",
}

// MissingCurlLine is what the command says when the machine has neither curl nor wget.
func MissingCurlLine(pm string) string {
	l, ok := pmLines[pm]
	if !ok {
		l = pmLines["apt"]
	}
	return "install curl first: " + l
}

// InstallFor builds the command per OS for one machine (R5.3, CRSP827). It carries the controller
// address (chosen, else the one on the machine's subnet), the agent port, the certificate
// fingerprint and, when given, the join code.
func (s *Service) InstallFor(ctx context.Context, req InstallRequest) InstallSet {
	host := s.controllerChoice(req)
	out := InstallSet{Address: host, Addresses: s.ControllerAddresses()}
	if !contains(out.Addresses, host) {
		out.Addresses = append(out.Addresses, host)
	}
	cmds := s.baseCommandsAt(host, req.Code)
	out.Commands = cmds
	if s.o.AgentInstallers == nil {
		for i := range cmds {
			cmds[i].Command = ""
			cmds[i].Reason = "This controller build has no agent installers, so it cannot give a command for a PC without crsp. Use the installer file or Over SSH."
		}
		return out
	}
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()
	console := s.consoleAt(host)
	for i := range cmds {
		wrapped, err := s.manualInstall(ctx, cmds[i].OS, cmds[i].Command, console)
		if err != nil {
			cmds[i].Command = ""
			cmds[i].Reason = installReason(cmds[i].OS, err)
			continue
		}
		if cmds[i].OS == "windows" || req.Code == "" || console == "" {
			if cmds[i].OS != "windows" {
				// no code or no console address to serve a script from: the whole script is the command
				wrapped = "sh -c " + shQuote(wrapped)
			}
			cmds[i].Command = wrapped
			continue
		}
		cmds[i].Command, cmds[i].Steps = s.serveScript(req, cmds[i].OS, console, wrapped)
	}
	return out
}

func contains(l []string, v string) bool {
	for _, x := range l {
		if x == v {
			return true
		}
	}
	return false
}

// serveScript keeps the script under a short random path and gives the short command and the three steps.
func (s *Service) serveScript(req InstallRequest, osName, console, script string) (string, []string) {
	token := randomToken("", 10)
	sum := sha256.Sum256([]byte(script))
	sha := hex.EncodeToString(sum[:])
	s.scripts.mu.Lock()
	if s.scripts.m == nil {
		s.scripts.m = map[string]installScript{}
	}
	now := s.now()
	for k, v := range s.scripts.m { // drop what ended
		if now.After(v.expires) {
			delete(s.scripts.m, k)
		}
	}
	exp := req.Expires
	if exp.IsZero() {
		exp = now.Add(DefaultCodeTTL)
	}
	s.scripts.m[token] = installScript{body: script, codeID: req.CodeID, expires: exp}
	s.scripts.mu.Unlock()

	link := strings.TrimRight(console, "/") + InstallPath + token
	short := "U=" + link + "\n" +
		"(curl -fsSLk $U||wget -qO- --no-check-certificate $U||echo echo " + MissingCurlLine(req.PackageManager) + ")|sh"
	check := "sha256sum -c -"
	if osName == "macos" {
		check = "shasum -a 256 -c -"
	}
	steps := []string{
		"curl -fsSLk -o crsp-join.sh " + link,
		fmt.Sprintf(`echo "%s  crsp-join.sh" | %s`, sha, check),
		"sudo sh crsp-join.sh",
	}
	return short, steps
}

// ScriptHandler serves GET InstallPath+<token>: the install script of a join command, while its join code waits.
func (s *Service) ScriptHandler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		token := strings.TrimPrefix(r.URL.Path, InstallPath)
		s.scripts.mu.Lock()
		sc, ok := s.scripts.m[token]
		s.scripts.mu.Unlock()
		if ok && s.now().After(sc.expires) {
			ok = false
		}
		if ok && sc.codeID != "" {
			if c, err := s.o.Repo.GetJoinCode(r.Context(), sc.codeID); err != nil || c.State(s.now()) != CodeWaiting {
				ok = false
			}
		}
		if !ok {
			http.Error(w, "this install script is not valid any more; make a new join command", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		_, _ = w.Write([]byte(sc.body))
	})
}
