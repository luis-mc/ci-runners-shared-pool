package hooks

import (
	"fmt"
	"path/filepath"
	"strings"
	"time"
)

// Releasing the handles of a job's leftovers (runners R5.240, OPS145).
//
// A job can leave a program running that holds a file of its _work folder open
// (a dev server, a build daemon, a browser the test started). The program is
// not always one endProcesses finds: its account, its program file and its
// working folder can all lie outside the job's folder, and on Windows its
// parent, the step that started it, has ended, so it hangs from no Runner.Worker.
// The Restart Manager (Cleaner.Locker) names the programs that hold the files
// that stayed. Between two tries, releaseHandles ends the ones the job started
// and leaves the others, which it names in the reason.

// systemProcessNames are programs of the machine that hold a file for a moment
// (a scan, an index, the container engine's mount). They are never ended; the
// next try finds them gone, or the reason names them (compared in lower case,
// without a .exe suffix).
var systemProcessNames = map[string]bool{
	"system": true, "registry": true, "smss": true, "csrss": true, "wininit": true, "winlogon": true,
	"services": true, "lsass": true, "svchost": true, "explorer": true, "dwm": true, "fontdrvhost": true,
	"msmpeng": true, "nissrv": true, "mpdefendercoreservice": true, "securityhealthservice": true,
	"searchindexer": true, "searchprotocolhost": true, "searchfilterhost": true, "tiworker": true, "trustedinstaller": true,
	"com.docker.backend": true, "docker desktop": true, "dockerd": true, "vmmem": true, "vmmemwsl": true,
	"wslhost": true, "wslservice": true, "vmwp": true, "vmcompute": true,
}

// wellKnownSystemSIDs are the accounts of the operating system's own services.
var wellKnownSystemSIDs = map[string]bool{"S-1-5-18": true, "S-1-5-19": true, "S-1-5-20": true}

func baseProgramName(name string) string {
	return strings.TrimSuffix(strings.ToLower(name), ".exe")
}

// startedByTheJob says whether p is a program the job started. It is when the
// regular rule of holders says so (the runner's account, a program or a working
// folder in the job's folder, a descendant of the Runner.Worker), or when it is
// an orphan: its parent has ended, so the step that started it is gone and it
// belongs to nobody now. A program of the machine (systemProcessNames, the
// service accounts) is never one.
func (c *Cleaner) startedByTheJob(p ProcInfo, work string, listed map[int64]ProcInfo, tree map[int64]bool) bool {
	name := baseProgramName(p.Name)
	if p.PID <= 4 || runnerProcessNames[name] || systemProcessNames[name] {
		return false
	}
	if c.ownerMatches(p.Owner) || underFolder(p.Path, work) || underFolder(p.Cwd, work) || tree[p.PID] {
		return true
	}
	if wellKnownSystemSIDs[p.Owner] {
		return false
	}
	_, parentLives := listed[p.PPID]
	return p.PPID <= 0 || !parentLives
}

// releaseHandles ends the programs that hold a file that stayed and that the
// job started, so the next try can remove it. Each program that holds a file
// and is not the job's is put in res.foreign, for the reason. With end false it
// only finds them (the last try, after which nothing is tried again). It does nothing
// without a Locker, a process list and a way to end one, or as root.
func (c *Cleaner) releaseHandles(work string, end bool, res *CleanResult) {
	if c.Locker == nil || c.Procs == nil || c.End == nil || c.rootOrUnknown() || len(res.locked) == 0 {
		return
	}
	all, err := c.Procs()
	if err != nil {
		c.logf("the process list cannot be read (%v)", err)
		return
	}
	listed := map[int64]ProcInfo{}
	for _, p := range all {
		listed[p.PID] = p
	}
	mine := map[int64]bool{c.Pid: true}
	for pid, hops := c.Pid, 0; hops < 64; hops++ {
		p, ok := listed[pid]
		if !ok || p.PPID <= 0 || mine[p.PPID] {
			break
		}
		mine[p.PPID] = true
		pid = p.PPID
	}
	tree := map[int64]bool{}
	if c.ByAgent {
		tree = workerDescendants(filepath.Dir(work), all)
	}
	seen := map[int64]bool{}
	for _, path := range res.locked {
		for _, h := range c.Locker(path) {
			if seen[h.PID] {
				continue
			}
			seen[h.PID] = true
			p, ok := listed[h.PID]
			if !ok || mine[h.PID] {
				continue // already gone, or the hook itself
			}
			if !c.startedByTheJob(p, work, listed, tree) {
				res.foreign = append(res.foreign, fmt.Sprintf("%s (pid %d)", h.Name, h.PID))
				continue
			}
			if !end {
				continue // the last try: only say who holds it
			}
			if err := c.End(p.PID); err != nil && processAlive(c, p.PID) {
				c.logf("the process %s (%d) holds %s and will not end (%v)", p.Name, p.PID, path, err)
				continue
			}
			for i := 0; i < 20 && processAlive(c, p.PID); i++ {
				c.sleep(100 * time.Millisecond)
			}
			res.Removed = append(res.Removed, fmt.Sprintf("process %s (%d)", p.Name, p.PID))
			c.logf("ended %s (%d): it held %s", p.Name, p.PID, path)
		}
	}
}
