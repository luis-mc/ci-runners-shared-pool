package machines

import (
	"context"
	"crypto/rand"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/joinfile"
)

// Join links, the no-sign-in join page and the join plan (LOOK431, port T5;
// D708, D780, D807). A link is a short code on the console's address; behind it
// is a one-time join code. The machine that joins with it is tracked, so its
// join goes on in the background (joinLoop) with no page open.

// Join link states and progress (API JoinLink.state and progress).
const (
	LinkWaiting    = "waiting"
	LinkOpened     = "opened"
	LinkInstalling = "installing"
	LinkJoined     = "joined"

	ProgressWaiting   = "waiting"
	ProgressConnected = "connected"
	ProgressReady     = "ready"
)

// JoinLink is a join link as the API shows it.
type JoinLink struct {
	ID, Code, URL, Name, OS string
	ExpiresAt               time.Time
	Fingerprint             string
	State, Progress         string
	MachineID               string
}

type joinLink struct {
	JoinLink
	codeID string
	opened bool
}

// JoinPageInstaller is one installer the join page offers.
type JoinPageInstaller struct {
	OS, Arch, System, File, Size string
}

// JoinPage is what the public join page shows.
type JoinPage struct {
	Name, Controller, Fingerprint string
	Expired                       bool
	Installers                    []JoinPageInstaller
}

// JoinPlan is what a join installs and does (D780).
type JoinPlan struct {
	System, Arch, Version, File string
	Actions                     []string
	RunnerTypes                 []string
	Controller                  JoinController
}

// JoinController is the controller the agent will trust.
type JoinController struct {
	Name, Address, Fingerprint string
}

// linkAlphabet has no 0, O, 1 or I, so a code read aloud is not misread.
const linkAlphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

func newLinkCode() string {
	var b [6]byte
	_, _ = rand.Read(b[:])
	out := make([]byte, 0, 7)
	for i, x := range b {
		if i == 3 {
			out = append(out, '-')
		}
		out = append(out, linkAlphabet[int(x)%len(linkAlphabet)])
	}
	return string(out)
}

var systemWords = map[string]string{"linux": "Linux", "macos": "macOS", "windows": "Windows"}

func (s *Service) joinController() JoinController {
	s.thisPC.mu.Lock()
	name := s.thisPC.host
	s.thisPC.mu.Unlock()
	if name == "" {
		name = s.o.ControllerAddress
	}
	return JoinController{Name: name, Address: fmt.Sprintf("%s:%d", s.o.ControllerAddress, s.o.AgentPort), Fingerprint: s.o.Fingerprint}
}

// CreateJoinLink makes a join link for a machine named name (D708, D807).
func (s *Service) CreateJoinLink(ctx context.Context, actor, name, osName string) (JoinLink, error) {
	name = strings.TrimSpace(name)
	if name == "" || len(name) > 64 {
		return JoinLink{}, fmt.Errorf("%w: a machine name is 1 to 64 characters", ErrInvalid)
	}
	if _, ok := systemWords[osName]; !ok {
		return JoinLink{}, fmt.Errorf("%w: os must be windows, linux or macos", ErrInvalid)
	}
	created, err := s.CreateJoinCode(ctx, actor, DefaultCodeTTL)
	if err != nil {
		return JoinLink{}, err
	}
	base := strings.TrimRight(s.o.ConsoleURL, "/")
	if base == "" {
		base = "https://" + s.o.ControllerAddress
	}
	l := &joinLink{codeID: created.JoinCode.ID, JoinLink: JoinLink{
		ID: newID("jl_"), Name: name, OS: osName, ExpiresAt: created.JoinCode.ExpiresAt, Fingerprint: s.o.Fingerprint,
		State: LinkWaiting, Progress: ProgressWaiting,
	}}
	s.port.mu.Lock()
	if s.port.links == nil {
		s.port.links = map[string]*joinLink{}
	}
	for {
		l.Code = newLinkCode()
		if s.linkByCodeLocked(l.Code) == nil {
			break
		}
	}
	l.URL = base + "/add/" + l.Code
	s.port.links[l.ID] = l
	s.port.mu.Unlock()
	s.trackCode(created.JoinCode.ID, "link")
	_ = s.o.Repo.Audit(ctx, actor, "join_code.create", created.JoinCode.ID, "join link for "+name+" ("+osName+")")
	return s.linkNow(ctx, l), nil
}

func (s *Service) linkByCodeLocked(code string) *joinLink {
	for _, l := range s.port.links {
		if strings.EqualFold(l.Code, code) {
			return l
		}
	}
	return nil
}

// GetJoinLink reads a join link with how far its join got.
func (s *Service) GetJoinLink(ctx context.Context, id string) (JoinLink, error) {
	s.port.mu.Lock()
	l, ok := s.port.links[id]
	s.port.mu.Unlock()
	if !ok {
		return JoinLink{}, ErrNotFound
	}
	return s.linkNow(ctx, l), nil
}

func (s *Service) linkNow(ctx context.Context, l *joinLink) JoinLink {
	s.port.mu.Lock()
	out := l.JoinLink
	opened := l.opened
	s.port.mu.Unlock()
	if opened {
		out.State = LinkOpened
	}
	c, err := s.o.Repo.GetJoinCode(ctx, l.codeID)
	if err != nil || c.MachineID == "" {
		return out
	}
	out.State, out.Progress, out.MachineID = LinkJoined, ProgressConnected, c.MachineID
	if m, err := s.o.Repo.GetMachine(ctx, c.MachineID); err == nil && s.JoinStatusOf(ctx, m).State == JoinReady {
		out.Progress = ProgressReady
	}
	return out
}

// JoinPage answers the public page of a link code; ErrNotFound for an unknown code.
func (s *Service) JoinPage(ctx context.Context, code string) (JoinPage, error) {
	s.port.mu.Lock()
	l := s.linkByCodeLocked(strings.TrimSpace(code))
	if l != nil {
		l.opened = true
	}
	var link JoinLink
	var codeID string
	if l != nil {
		link, codeID = l.JoinLink, l.codeID
	}
	s.port.mu.Unlock()
	if l == nil {
		return JoinPage{}, ErrNotFound
	}
	expired := !s.now().Before(link.ExpiresAt)
	if c, err := s.o.Repo.GetJoinCode(ctx, codeID); err == nil && c.State(s.now()) != CodeWaiting && c.MachineID == "" {
		expired = true
	}
	p := JoinPage{Name: link.Name, Controller: s.joinController().Name, Fingerprint: link.Fingerprint, Expired: expired}
	for _, osName := range []string{"windows", "macos", "linux"} {
		file, err := joinfile.Name(osName, link.ExpiresAt)
		if err != nil {
			continue
		}
		p.Installers = append(p.Installers, JoinPageInstaller{OS: osName, Arch: "x64", System: systemWords[osName], File: file})
	}
	return p, nil
}

// JoinPlanFor answers what the join of an os installs and does (D780).
func (s *Service) JoinPlanFor(ctx context.Context, osName, arch string) (JoinPlan, error) {
	if osName == "" {
		osName = "linux"
	}
	if _, ok := systemWords[osName]; !ok {
		return JoinPlan{}, fmt.Errorf("%w: os must be windows, linux or macos", ErrInvalid)
	}
	if arch != "arm64" {
		arch = "x64"
	}
	version := ""
	if s.o.Packages != nil {
		if _, v, err := s.o.Packages.Sums(ctx); err == nil {
			version = v
		}
	}
	file, _ := joinfile.Name(osName, s.now().Add(DefaultCodeTTL))
	p := JoinPlan{System: systemWords[osName], Arch: arch, Version: version, File: file, Controller: s.joinController()}
	switch osName {
	case "windows":
		p.Actions = []string{
			"Install the crsp agent as a Windows service (administrator).",
			"Add a firewall rule for the agent to reach the controller. No port is opened inward.",
			"Create a local user the runners work as.",
		}
		p.RunnerTypes = []string{"Windows native", "Linux containers (WSL 2)"}
	case "macos":
		p.Actions = []string{
			"Install the crsp agent as a launch daemon (sudo).",
			"Create a standard user the runners work as.",
			"Install Tart for macOS jobs, if it is not there.",
		}
		p.RunnerTypes = []string{"macOS in Tart"}
	default:
		p.Actions = []string{
			"Install the crsp agent as a systemd service (sudo).",
			"Create a user the runners work as, without a login.",
			"Add that user to the docker group, if Docker is there.",
		}
		p.RunnerTypes = []string{"Linux containers"}
	}
	return p, nil
}
