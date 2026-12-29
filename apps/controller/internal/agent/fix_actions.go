package agent

import (
	"context"
	"errors"
	"fmt"
	"io/fs"
	"net"
	"path"
	"regexp"
	"strconv"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/load"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnercache"
)

// Doctor fix actions (CRSP609, owner D185, D186). Each action is fixed
// behaviour: the controller sends no command line, path or free text, only an
// id and, for CleanDisk, fixed enums. The agent runs as the service account of
// the agent (root, LocalSystem or the service user) and answers with one
// FixResult.

// Outcomes of a FixResult.
const (
	FixDone         = "done"
	FixNotSupported = "not_supported"
	FixFailed       = "failed"
)

// FixNet is the network access of PeerReconnect; nil uses the real one. Tests
// give a fake: no packet is sent in a test.
type FixNet interface {
	// Wake sends one Wake-on-LAN magic packet for mac.
	Wake(mac string) error
	// Answers reports whether ip answers (a TCP connect or refusal on a common
	// port counts as an answer) within wait.
	Answers(ctx context.Context, ip string, wait time.Duration) bool
}

// PeerRestart is the OS service-manager command that restarts the agent service
// of one machine, approved by an admin on THIS machine (never sent by the
// controller). Machine id to argv; empty means no machine may be restarted.
type PeerRestart map[string][]string

func (c Config) fixNet() FixNet {
	if c.FixNet != nil {
		return c.FixNet
	}
	return osFixNet{}
}

func (c Config) fixSleep(d time.Duration) {
	if c.FixSleep != nil {
		c.FixSleep(d)
		return
	}
	time.Sleep(d)
}

// FixLimit is how long one command of a fix may run; a probe has load.ProbeLimit (10 s). Both stop the
// whole process tree, so a silent engine never leaves a stuck docker.exe behind (CRSP829).
const FixLimit = 60 * time.Second

// engineFixLimit is how long a fix that starts the engine or cleans its disk may take in all, before it is
// answered as failed with the reason. It is below the controller's own limit for a fix.
const engineFixLimit = 150 * time.Second

// fixRun runs one command of a fix with FixLimit.
func fixRun(sys Sys, argv []string) (load.Result, bool) { return load.RunLimit(sys, argv, FixLimit) }

// silentFixReason is the reason of a fix command that was stopped at its limit.
func silentFixReason(sys Sys, what string) string { return silentReasonWithin(sys, what, FixLimit) }

// silentReasonWithin is silentFixReason for a limit of the caller's.
func silentReasonWithin(sys Sys, what string, limit time.Duration) string {
	hint := "restart Docker Desktop"
	if sys.GOOS() == "linux" {
		hint = "restart the docker service"
	}
	return fmt.Sprintf("%s did not answer in %d s: %s", what, int(limit.Seconds()), hint)
}

// fixWithin runs one fix and makes sure it ends with an answer: when f has not answered in limit, the
// fix is answered as failed with the reason, and a later answer of f is dropped (CRSP829).
func (l *link) fixWithin(commandID string, limit time.Duration, reason string, f func()) {
	done := make(chan struct{})
	go func() { defer close(done); f() }()
	t := time.NewTimer(limit)
	defer t.Stop()
	select {
	case <-done:
	case <-t.C:
		l.answerFix(&agentv1.FixResult{CommandId: commandID, Outcome: FixFailed, Reason: reason})
	}
}

// answerFix sends one FixResult. A command is answered once: the first answer wins.
func (l *link) answerFix(r *agentv1.FixResult) {
	if id := r.GetCommandId(); id != "" {
		if _, dup := l.fixAnswered.LoadOrStore(id, struct{}{}); dup {
			return
		}
	}
	r.Reason = l.redactor().Redact(r.Reason)
	r.Ok = r.Outcome == FixDone
	_ = l.send(&agentv1.SessionRequest{Message: &agentv1.SessionRequest_FixResult{FixResult: r}})
}

// ---------------------------------------------------------------- StartEngine

// engineStart is one fixed start command of an OS, with the reason a missing
// service gives.
type engineStart struct {
	argv []string
	what string
	// then are fixed commands run in order after argv, each with FixLimit; the first that fails ends the start.
	then [][]string
	// finally is a fixed cleanup command run last; its result is ignored.
	finally []string
}

// Docker Desktop on Windows is a program of the signed-in person, so the agent service (session 0) cannot start
// it itself. It makes a one-shot task that runs as the person who is signed in, "only when that person is
// signed in" (/IT): Windows asks for no password, and the program opens on that person's desktop.
const (
	dockerDesktopTask  = "crsp-start-docker-desktop"
	signedInUserScript = `(Get-CimInstance Win32_ComputerSystem).UserName`
)

// signedInUserRe is a Windows account as DOMAIN\name. A name with anything else is not used.
var signedInUserRe = regexp.MustCompile(`^[\p{L}\p{N}._ -]{1,64}\\[\p{L}\p{N}._ $@-]{1,64}$`)

// signedInUser reads who is signed in at the PC's screen. It returns "" and a plain reason when nobody is (a
// remote desktop session does not count), or when the account name is not one crsp can use.
func signedInUser(sys Sys) (string, string) {
	r, ok := sys.Run([]string{"powershell", "-NoProfile", "-NonInteractive", "-Command", signedInUserScript})
	if !ok || r.Code != 0 {
		return "", "crsp could not read who is signed in on this PC"
	}
	u := strings.TrimSpace(strings.ReplaceAll(r.Out, "\r", ""))
	if u == "" {
		return "", "nobody is at the screen of this PC (a remote desktop session does not count), and Docker Desktop opens only on a person's desktop: sign in at the PC, then try again"
	}
	if !signedInUserRe.MatchString(u) {
		return "", "the account that is signed in on this PC has a name crsp cannot use here: start Docker Desktop by hand"
	}
	return u, ""
}

// desktopStart is the start of Docker Desktop in the session of the person signed in, or why it cannot be done.
func desktopStart(sys Sys) (engineStart, string) {
	if !sys.Exists(dockerDesktopExe) {
		return engineStart{}, "Docker Desktop is not installed on this PC, so there is nothing to start"
	}
	user, why := signedInUser(sys)
	if why != "" {
		return engineStart{}, why
	}
	return engineStart{
		argv: []string{"schtasks", "/Create", "/F", "/TN", dockerDesktopTask, "/TR", `"` + dockerDesktopExe + `"`,
			"/SC", "ONCE", "/ST", "00:00", "/RU", user, "/IT", "/RL", "LIMITED"},
		what:    "Docker Desktop",
		then:    [][]string{{"schtasks", "/Run", "/TN", dockerDesktopTask}},
		finally: []string{"schtasks", "/Delete", "/F", "/TN", dockerDesktopTask},
	}, ""
}

// chooseEngineStart picks the fixed start command for this machine, or says why
// there is none (not_supported).
func chooseEngineStart(sys Sys) (engineStart, string) {
	has := func(argv ...string) bool { r, ok := sys.Run(argv); return ok && r.Code == 0 }
	switch sys.GOOS() {
	case "linux":
		switch {
		case has("systemctl", "cat", "docker.service"):
			return engineStart{argv: []string{"systemctl", "start", "docker"}, what: "Docker"}, ""
		case has("systemctl", "cat", "podman.socket"):
			return engineStart{argv: []string{"systemctl", "start", "podman.socket"}, what: "Podman"}, ""
		}
		return engineStart{}, "this Linux machine has no docker or podman service to start"
	case "darwin":
		switch {
		case has("colima", "version"):
			return engineStart{argv: []string{"colima", "start"}, what: "Colima"}, ""
		case sys.Exists("/Applications/Docker.app"):
			return engineStart{argv: []string{"open", "-a", "Docker"}, what: "Docker Desktop"}, ""
		}
		return engineStart{}, "this Mac has neither Colima nor Docker Desktop"
	case "windows":
		if has("sc", "query", "docker") {
			return engineStart{argv: []string{"sc", "start", "docker"}, what: "the Docker service"}, ""
		}
		return desktopStart(sys)
	}
	return engineStart{}, "this operating system is not supported"
}

// startEngine runs the fixed start command, waits for the engine to answer and
// sends a fresh MachineReport so the Doctor sees it.
func (l *link) startEngine(ctx context.Context, m *agentv1.StartEngine) {
	res := &agentv1.FixResult{CommandId: m.GetCommandId()}
	sys := l.cfg.sys()
	if DetectEngine(sys).Usable {
		res.Outcome = FixDone
		res.Reason = "the engine already answers"
		l.answerFix(res)
		return
	}
	st, why := chooseEngineStart(sys)
	if why != "" {
		res.Outcome, res.Reason = FixNotSupported, why
		l.answerFix(res)
		return
	}
	r, ok := fixRun(sys, st.argv)
	for _, next := range st.then {
		if !ok || r.TimedOut || r.Code != 0 {
			break
		}
		r, ok = fixRun(sys, next)
	}
	if len(st.finally) > 0 {
		defer func() {
			if r, ok := fixRun(sys, st.finally); (!ok || r.Code != 0) && l.cfg.Logger != nil {
				l.cfg.Logger.Warn("the one-shot task of Start Docker could not be removed", "task", dockerDesktopTask, "code", r.Code)
			}
		}()
	}
	switch {
	case r.TimedOut:
		res.Outcome, res.Reason = FixFailed, silentFixReason(sys, st.what)
	case !ok:
		res.Outcome, res.Reason = FixFailed, "the command to start "+st.what+" could not run"
	case r.Code != 0 && !alreadyRunning(sys.GOOS(), r):
		res.Outcome, res.Reason = FixFailed, fmt.Sprintf("starting %s failed (code %d): %s", st.what, r.Code, lastLine(r.Out))
	default:
		res.Outcome = FixDone
		for i := 0; i < 12; i++ { // up to about a minute
			if DetectEngine(sys).Usable {
				break
			}
			l.cfg.fixSleep(5 * time.Second)
			if ctx.Err() != nil {
				break
			}
		}
		if e := DetectEngine(sys); !e.Usable {
			res.Outcome, res.Reason = FixFailed, st.what+" was started but the engine does not answer yet"
			if e.Silent {
				res.Reason = e.Reason
			}
		}
	}
	// The new report goes out BEFORE the answer: the controller checks again the moment it has the answer, and a
	// check that read the old report would call a start that worked a failure (CRSP842). Bounded, so the answer
	// still comes inside the controller's wait for this fix.
	rctx, cancel := context.WithTimeout(ctx, startEngineReportLimit)
	l.reportMachine(rctx, "")
	cancel()
	l.answerFix(res)
}

// startEngineReportLimit bounds the report sent before the answer of Start Docker.
const startEngineReportLimit = 30 * time.Second

// alreadyRunning is `sc start` answering 1056 (already running).
func alreadyRunning(goos string, r load.Result) bool {
	return goos == "windows" && r.Code == 1056
}

func lastLine(s string) string {
	s = strings.TrimSpace(s)
	if i := strings.LastIndexByte(s, '\n'); i >= 0 {
		s = s[i+1:]
	}
	if len(s) > 200 {
		s = s[:200]
	}
	return s
}

// ---------------------------------------------------------------- CleanDisk

var reclaimedRe = regexp.MustCompile(`(?i)total reclaimed space:\s*([0-9.]+)\s*([kmgt]?i?b)`)

// parseReclaimed reads the "Total reclaimed space: 1.5GB" line of docker prune.
func parseReclaimed(out string) int64 {
	m := reclaimedRe.FindStringSubmatch(out)
	if m == nil {
		return 0
	}
	v, err := strconv.ParseFloat(m[1], 64)
	if err != nil {
		return 0
	}
	mult := map[string]float64{"b": 1, "kb": 1e3, "mb": 1e6, "gb": 1e9, "tb": 1e12, "kib": 1 << 10, "mib": 1 << 20, "gib": 1 << 30, "tib": 1 << 40}
	return int64(v * mult[strings.ToLower(m[2])])
}

// cleanDisk prunes unused images and the build cache with fixed docker commands
// (never volumes, never an image a container uses) and removes the work folders
// of runners that run no job. It never touches user data.
func (l *link) cleanDisk(ctx context.Context, m *agentv1.CleanDisk) {
	res := &agentv1.FixResult{CommandId: m.GetCommandId(), Outcome: FixDone}
	want := map[agentv1.CleanTarget]bool{}
	for _, t := range m.GetTargets() {
		want[t] = true
	}
	if len(want) == 0 {
		want[agentv1.CleanTarget_CLEAN_TARGET_IMAGES], want[agentv1.CleanTarget_CLEAN_TARGET_BUILD_CACHE], want[agentv1.CleanTarget_CLEAN_TARGET_RUNNER_WORK] = true, true, true
	}
	sys := l.cfg.sys()
	var failed []string
	docker := func(what string, argv ...string) {
		r, ok := fixRun(sys, append([]string{"docker"}, argv...))
		if r.TimedOut {
			failed = append(failed, what+" ("+silentFixReason(sys, "Docker")+")")
			return
		}
		if !ok || r.Code != 0 {
			failed = append(failed, what)
			return
		}
		res.BytesFreed += parseReclaimed(r.Out)
	}
	var engineUp bool
	var engineWhy string
	if want[agentv1.CleanTarget_CLEAN_TARGET_IMAGES] || want[agentv1.CleanTarget_CLEAN_TARGET_BUILD_CACHE] {
		e := DetectEngine(sys)
		engineUp = e.Usable
		if e.Silent {
			engineWhy = e.Reason
		}
	}
	if want[agentv1.CleanTarget_CLEAN_TARGET_IMAGES] && engineUp {
		docker("unused images", imagePruneArgs(l.cfg.ImagePruneAge)...)
	}
	if want[agentv1.CleanTarget_CLEAN_TARGET_BUILD_CACHE] && engineUp {
		docker("build cache", "builder", "prune", "--all", "--force")
	}
	if want[agentv1.CleanTarget_CLEAN_TARGET_RUNNER_WORK] {
		freed, err := l.cleanRunnerWork(ctx)
		res.BytesFreed += freed
		if err != nil {
			failed = append(failed, "runner work folders")
		}
	}
	if (want[agentv1.CleanTarget_CLEAN_TARGET_IMAGES] || want[agentv1.CleanTarget_CLEAN_TARGET_BUILD_CACHE]) && !engineUp &&
		!want[agentv1.CleanTarget_CLEAN_TARGET_RUNNER_WORK] {
		res.Outcome, res.Reason = FixFailed, "the container engine does not answer, so images and build cache cannot be cleaned"
		if engineWhy != "" {
			res.Reason = engineWhy
		}
	}
	if len(failed) > 0 {
		res.Outcome, res.Reason = FixFailed, "could not clean: "+strings.Join(failed, ", ")
	}
	l.spawn(func() { l.reportMachine(ctx, "") })
	l.answerFix(res)
}

// DefaultImagePruneAge is how old an unused crsp image is before Clean up removes it.
const DefaultImagePruneAge = 7 * 24 * time.Hour

// minImagePruneAge keeps a misconfigured age from removing images that were just built.
const minImagePruneAge = time.Hour

// imagePruneArgs is the one image prune: unused images that carry the crsp image label and are older
// than the age. An image of anyone else, or a younger one, stays.
func imagePruneArgs(age time.Duration) []string {
	if age <= 0 {
		age = DefaultImagePruneAge
	}
	if age < minImagePruneAge {
		age = minImagePruneAge
	}
	return []string{"image", "prune", "--all", "--force",
		"--filter", "label=" + container.LabelImage,
		"--filter", fmt.Sprintf("until=%dh", int(age.Hours()))}
}

// workDirName is the work folder under a runner folder; only its contents go.
const workDirName = "_work"

// linkFS is what the work-folder clean needs beyond runnercache.FS: it never follows a link.
// A file system without it cannot be cleaned (fail closed).
type linkFS interface {
	Lstat(path string) (fs.FileInfo, error)
	EvalSymlinks(path string) (string, error)
}

// plain says an entry is a regular file or a real directory: not a symbolic link, a junction or any
// other kind of reparse point (Go reports a junction as irregular).
func plain(fi fs.FileInfo) bool {
	return fi.Mode()&(fs.ModeSymlink|fs.ModeIrregular|fs.ModeDevice|fs.ModeNamedPipe|fs.ModeSocket) == 0
}

// treeIsPlain says nothing under p (p included) is a link or a reparse point; it never follows one.
func treeIsPlain(fsys runnercache.FS, lf linkFS, p string) bool {
	fi, err := lf.Lstat(p)
	if err != nil || !plain(fi) {
		return false
	}
	if !fi.IsDir() {
		return true
	}
	ents, err := fsys.ReadDir(p)
	if err != nil {
		return false
	}
	for _, e := range ents {
		if !treeIsPlain(fsys, lf, p+"/"+e.Name()) {
			return false
		}
	}
	return true
}

// inside says target is strictly under root (both already resolved and cleaned).
func inside(root, target string) bool {
	root, target = path.Clean(strings.ReplaceAll(root, `\`, "/")), path.Clean(strings.ReplaceAll(target, `\`, "/"))
	return target != root && strings.HasPrefix(target, strings.TrimRight(root, "/")+"/")
}

// cleanRunnerWork empties the work folder of every runner that runs no job now.
// It holds the gate's check per runner, so a runner that starts a job is skipped.
// It never follows a symbolic link or junction and never leaves the runner's own folder
// (CRSP619, guard 3): a work folder or an entry that is a link, or that holds one, is left alone.
func (l *link) cleanRunnerWork(ctx context.Context) (int64, error) {
	if l.cfg.Caches == nil {
		return 0, nil
	}
	rs, err := l.cfg.Caches.Runners(ctx)
	if err != nil {
		return 0, err
	}
	fsys := l.cfg.cacheFS()
	lf, ok := fsys.(linkFS)
	if !ok {
		return 0, errors.New("the file system cannot tell links apart")
	}
	var freed int64
	var firstErr error
	fail := func(err error) {
		if firstErr == nil {
			firstErr = err
		}
	}
	for _, r := range rs {
		if r.Folder == "" || r.Name == "" {
			continue
		}
		// Hold keeps a new job of this runner out while its folder is emptied.
		if idle, _ := l.cfg.Gate.HoldRunner(r.Name); !idle {
			l.cfg.Gate.ReleaseRunner(r.Name)
			continue
		}
		freed += l.cleanOneWork(fsys, lf, r, fail)
		l.cfg.Gate.ReleaseRunner(r.Name)
	}
	return freed, firstErr
}

func (l *link) cleanOneWork(fsys runnercache.FS, lf linkFS, r CacheRunner, fail func(error)) int64 {
	folder := strings.TrimRight(r.Folder, `/\`)
	dir := folder + "/" + workDirName
	// The work folder itself must be a real directory under a real runner folder.
	if fi, err := lf.Lstat(dir); err != nil || !fi.IsDir() || !plain(fi) {
		if err == nil {
			fail(fmt.Errorf("the work folder of %s is a link", r.Name))
		}
		return 0
	}
	realRoot, err1 := lf.EvalSymlinks(folder)
	realDir, err2 := lf.EvalSymlinks(dir)
	if err1 != nil || err2 != nil || !inside(realRoot, realDir) || path.Base(strings.ReplaceAll(realDir, `\`, "/")) != workDirName {
		fail(fmt.Errorf("the work folder of %s leaves its runner folder", r.Name))
		return 0
	}
	ents, err := fsys.ReadDir(dir)
	if err != nil {
		return 0 // no work folder
	}
	var freed int64
	for _, e := range ents {
		name := e.Name()
		if name == "" || name == "." || name == ".." || strings.ContainsAny(name, `/\`) {
			continue
		}
		p := dir + "/" + name
		if !treeIsPlain(fsys, lf, p) {
			fail(fmt.Errorf("%s holds a link, left alone", name))
			continue
		}
		size := dirSize(fsys, p)
		if err := fsys.RemoveAll(p); err != nil {
			fail(err)
			continue
		}
		freed += size
	}
	return freed
}

// dirSize adds the sizes of the files under p (p itself when it is a file).
func dirSize(fsys runnercache.FS, p string) int64 {
	fi, err := fsys.Stat(p)
	if err != nil {
		return 0
	}
	if !fi.IsDir() {
		return fi.Size()
	}
	ents, err := fsys.ReadDir(p)
	if err != nil {
		return 0
	}
	var n int64
	for _, e := range ents {
		n += dirSize(fsys, p+"/"+e.Name())
	}
	return n
}

// ---------------------------------------------------------------- PeerReconnect

// peerReconnect is the peer side of "reconnect via another machine": send
// Wake-on-LAN, wait for the host to answer, then restart the agent service of the
// target only when an admin on this machine pre-approved the path.
func (l *link) peerReconnect(ctx context.Context, m *agentv1.PeerReconnect) {
	res := &agentv1.FixResult{CommandId: m.GetCommandId()}
	mac, okMac := NormalizeMAC(m.GetMac())
	ip, okIP := PrivateIPv4(m.GetIp())
	if !okMac || !okIP {
		res.Outcome, res.Reason = FixFailed, "the stored hardware or IP address of the machine is not usable"
		l.answerFix(res)
		return
	}
	nw := l.cfg.fixNet()
	if err := nw.Wake(mac); err != nil {
		res.Outcome, res.Reason = FixFailed, "could not send Wake-on-LAN: "+err.Error()
		l.answerFix(res)
		return
	}
	res.WakeSent = true
	wait := time.Duration(m.GetWaitSeconds()) * time.Second
	if wait <= 0 {
		wait = 120 * time.Second
	}
	if wait > 10*time.Minute {
		wait = 10 * time.Minute
	}
	res.HostAnswered = nw.Answers(ctx, ip, wait)
	if !res.HostAnswered {
		res.Outcome = FixFailed
		res.Reason = "Wake-on-LAN was sent, but the machine did not answer; turn it on by hand"
		l.answerFix(res)
		return
	}
	argv := l.cfg.PeerRestart[m.GetTargetMachineId()]
	if len(argv) == 0 {
		res.Outcome = FixFailed
		res.Reason = "the machine woke up, but no machine here may restart its agent; the agent starts with the machine, wait a minute or restart it by hand"
		l.answerFix(res)
		return
	}
	r, ok := fixRun(l.cfg.sys(), argv)
	if !ok || r.Code != 0 {
		res.Outcome, res.Reason = FixFailed, "the machine woke up, but restarting its agent service failed"
		l.answerFix(res)
		return
	}
	res.AgentRestarted = true
	res.Outcome = FixDone
	l.answerFix(res)
}

// ---------------------------------------------------------------- real network

type osFixNet struct{}

// Wake implements FixNet: one magic packet to the limited broadcast address.
func (osFixNet) Wake(mac string) error {
	hw, err := net.ParseMAC(mac)
	if err != nil {
		return err
	}
	pkt := make([]byte, 0, 102)
	for i := 0; i < 6; i++ {
		pkt = append(pkt, 0xff)
	}
	for i := 0; i < 16; i++ {
		pkt = append(pkt, hw...)
	}
	c, err := (&net.Dialer{Timeout: 5 * time.Second}).DialContext(context.Background(), "udp4", "255.255.255.255:9")
	if err != nil {
		return err
	}
	defer func() { _ = c.Close() }()
	_, err = c.Write(pkt)
	return err
}

// Answers implements FixNet: it tries the agent link port family and SSH/RDP/SMB
// ports; a connect or a refusal both mean the host is up.
func (osFixNet) Answers(ctx context.Context, ip string, wait time.Duration) bool {
	deadline := time.Now().Add(wait)
	for {
		for _, port := range []string{"22", "445", "3389", "135", "8461"} {
			d := net.Dialer{Timeout: 2 * time.Second}
			c, err := d.DialContext(ctx, "tcp", net.JoinHostPort(ip, port))
			if err == nil {
				_ = c.Close()
				return true
			}
			var op *net.OpError
			if errors.As(err, &op) && strings.Contains(op.Err.Error(), "refused") {
				return true
			}
		}
		if time.Now().After(deadline) || ctx.Err() != nil {
			return false
		}
		select {
		case <-ctx.Done():
			return false
		case <-time.After(5 * time.Second):
		}
	}
}
