package container

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// fakeDocker is a fake engine with a small model of containers, images and the
// files inside a pool container. It is both the Engine and the command runner
// the backend gets, so every call is recorded in one list. Nothing real runs.
type fakeDocker struct {
	pairFake
	mu         sync.Mutex
	calls      []string          // "docker <args>" of every call
	stdins     []string          // stdin of every call, same index
	containers map[string]*fakeC // by name
	images     map[string]fakeImg
	workers    int // Runner.Worker processes, in whatever pool is asked
	// The work areas (CRSP966, CRSP967): `du` answers homeKB for a home and jobKB per runner
	// folder, dfKB is what `df` says inside a container.
	homeKB      map[string]int64 // container -> size of its home
	jobKB       map[string]int64 // container:runner -> size of its folder
	dfKB        int64
	wipes       []string        // containers whose home was emptied
	wipeFail    bool            // the wipe leaves something behind
	rmFail      bool            // removing a runner folder fails
	deadRunners map[string]bool // container:runner with no process
	stops       []string        // container:runner crsp stopped, with the message
	// onBusyCheck runs at every pgrep, so a test can change the world.
	onBusyCheck func(n int)
	busyChecks  int
	failBuild   string
	failRunTag  string // `run` of this image fails
	hostDNS     string // stdout of the host DNS-server read
	// dnsBroken: the engine's resolver fails for these names; a probe through --dns servers in
	// dnsWorks (any one of them) answers for every name. probes records each probe's servers.
	dnsBroken   []string
	dnsWorks    map[string]bool
	probes      [][]string
	failStart   string
	updates     []string // `docker update` calls
	runnerLog   string   // the runner dies at once: its runner.log holds this, ./run.sh exits runnerExit
	runnerExit  int
	psFail      string // `docker ps -a` fails with this (OPS104)
	failNetwork string
	wineLine    string // `wine --version` prints wine-<line>; empty: wine is not there
	wineBoots   int
	inspectFail string
	dataOwned   []string          // the uid:uid of each pair data volume owner run
	chowned     []string          // owner given to the volumes by a one-shot chown
	chownScope  [][]string        // the runner names each one-shot owner step was given (none: every runner folder)
	chownScript []string          // the script each one-shot owner step got on standard input
	failOwn     map[string]string // runner folder -> reason: the owner step reports FAILED for it
	damaged     map[string]bool   // runner -> its files are damaged (check-runner.sh sets them aside)
	checked     []string          // runners check-runner.sh was run for
	engineDown  bool              // `docker version` fails: the engine does not answer
	now         time.Time
	// registry
	pullFail      int      // the next n pulls fail
	pullBadSum    string   // the digest a pull really gets, when not the asked one
	pushFail      int      // the next n pushes fail
	pullLines     []string // output lines of a pull, given to a streaming caller
	repoDigests   map[string]string
	pulledSize    int64
	builderPrunes int
}

type fakeC struct {
	args     []string
	running  bool
	label    string
	key      string
	config   string // the crsp.config label (CRSP852)
	image    string
	files    map[string]string // path -> content ("" for a dir)
	started  []string          // JIT configs the start script read from stdin
	owners   map[string]string // path -> uid:gid of the exec that wrote it
	restarts int               // docker restart calls
	volOwner string            // uid:gid that owns the volumes; empty means the container's user
	folders  map[string]string // runner folder name -> uid that owns it; absent: no such folder
	busy     map[string]bool   // runner -> has a job (check-runner.sh leaves it)
	// OPS104: what the engine's counters say, and how the container ended.
	cpuPct   float64   // `docker stats` CPU, percent of one core
	memUsed  int64     // `docker stats` memory used
	exitCode int       // State.ExitCode
	finished time.Time // State.FinishedAt; zero: never ran
	startErr string    // `docker start` fails with this
	starts   int       // `docker start` calls that worked
	pair     string    // the crsp.docker-job label: the key of a Docker pair
}

// remove deletes a path and what is under it.
func (c *fakeC) remove(p string) {
	delete(c.files, p)
	for k := range c.files {
		if strings.HasPrefix(k, p+"/") {
			delete(c.files, k)
		}
	}
}

// user is the Config.User of the container: the --user of its run arguments.
func (c *fakeC) user() string {
	for i, x := range c.args {
		if x == "--user" {
			return c.args[i+1]
		}
	}
	return ""
}

type fakeImg struct {
	size    int64
	layers  string
	extras  string
	arch    string
	at      time.Time
	version string
}

// Fields of the Docker pair tests (CRSP874).
type pairFake struct {
	removed       []string
	volumes       []string
	liveVolumes   map[string]bool
	failVolume    string
	volLabels     map[string]string // volume -> "label=value" it was made with
	volRemoved    []string          // volumes removed
	noUpdate      bool              // `docker update` fails: a pool cannot be lowered
	noListener    map[string]bool   // container -> no Runner.Listener in it
	daemonLog     string
	cgroupVersion string
	infoOut       string
	// daemonDown makes `docker version` inside a pair's job container fail.
	daemonDown bool
}

func newFake() *fakeDocker {
	return &fakeDocker{containers: map[string]*fakeC{}, images: map[string]fakeImg{}, liveVolumes: map[string]bool{}, now: time.Date(2026, 11, 15, 10, 0, 0, 0, time.UTC)}
}

func (f *fakeDocker) Detect(context.Context) (Status, error) {
	return Status{Present: true, Usable: true, Route: RouteNative, Version: "27.3.1"}, nil
}
func (f *fakeDocker) Command(args ...string) (sys.Command, error) {
	return sys.Command{Name: "docker", Args: args}, nil
}
func (f *fakeDocker) Run(ctx context.Context, args ...string) (sys.Result, error) {
	return f.handle(sys.Command{Name: "docker", Args: args}), nil
}

// Cmd side: the backend's command runner.
func (f *fakeDocker) Runner() sys.Commands { return cmdAdapter{f} }

type cmdAdapter struct{ f *fakeDocker }

func (c cmdAdapter) Run(_ context.Context, cmd sys.Command) (sys.Result, error) {
	return c.f.handle(cmd), nil
}

// RunStream is Run that also hands the pull's output lines to onLine.
func (c cmdAdapter) RunStream(_ context.Context, cmd sys.Command, onLine func(string)) (sys.Result, error) {
	res := c.f.handle(cmd)
	for _, a := range cmd.Args {
		if a == "pull" && res.ExitCode == 0 {
			for _, l := range c.f.pullLines {
				onLine(l)
			}
		}
	}
	return res, nil
}

func ok0() sys.Result              { return sys.Result{} }
func fail1(m string) sys.Result    { return sys.Result{ExitCode: 1, Stderr: m} }
func (f *fakeDocker) text() string { return strings.Join(f.calls, "\n") }

func (f *fakeDocker) count(prefix string) int {
	n := 0
	for _, c := range f.calls {
		if strings.HasPrefix(c, "docker "+prefix) && !strings.HasPrefix(c, "docker builder") {
			n++
		}
	}
	return n
}

func (f *fakeDocker) handle(cmd sys.Command) sys.Result {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.calls = append(f.calls, "docker "+strings.Join(cmd.Args, " "))
	f.stdins = append(f.stdins, cmd.Stdin)
	if cmd.Name == "powershell.exe" { // the host's DNS servers (dns.go)
		return sys.Result{Stdout: f.hostDNS}
	}
	a := cmd.Args
	if a[0] == "--config" { // the token folder of a registry call
		a = a[2:]
	}
	switch a[0] {
	case "version":
		if f.engineDown {
			return fail1("error during connect: the engine does not answer")
		}
		return sys.Result{Stdout: "27.3.1\n"}
	case "inspect":
		name := a[len(a)-1]
		if f.inspectFail != "" {
			return fail1(f.inspectFail)
		}
		c, ok := f.containers[name]
		if !ok {
			return fail1("Error: No such object: " + name)
		}
		if strings.Contains(a[2], "HostConfig.Dns") {
			var dns []string
			for i, x := range c.args {
				if x == "--dns" {
					dns = append(dns, c.args[i+1])
				}
			}
			b, _ := json.Marshal(dns)
			return sys.Result{Stdout: string(b) + "\n"}
		}
		if strings.Contains(a[2], "Config.Image") && strings.Contains(a[2], LabelPool) {
			return sys.Result{Stdout: c.image + " " + c.label + "\n"}
		}
		if strings.Contains(a[2], "HostConfig.CpusetCpus") {
			set := ""
			for i, x := range c.args {
				if x == "--cpuset-cpus" {
					set = c.args[i+1]
				}
			}
			return sys.Result{Stdout: set + "\n"}
		}
		if strings.Contains(a[2], "HostConfig.NanoCpus") {
			var cpus float64
			var mem int
			for i, x := range c.args {
				switch x {
				case "--cpus":
					cpus, _ = strconv.ParseFloat(c.args[i+1], 64)
				case "--memory":
					mem, _ = strconv.Atoi(strings.TrimSuffix(c.args[i+1], "m"))
				}
			}
			return sys.Result{Stdout: fmt.Sprintf("%d %d\n", int64(cpus*1e9), int64(mem)*1024*1024)}
		}
		if strings.Contains(a[2], "State.ExitCode") {
			at := "0001-01-01T00:00:00Z"
			if !c.finished.IsZero() {
				at = c.finished.UTC().Format(time.RFC3339Nano)
			}
			return sys.Result{Stdout: fmt.Sprintf("%d %s\n", c.exitCode, at)}
		}
		if strings.Contains(a[2], LabelConfig) {
			return sys.Result{Stdout: c.config + "\n"}
		}
		if strings.Contains(a[2], "Config.User") {
			return sys.Result{Stdout: c.user() + " " + c.image + "\n"}
		}
		return sys.Result{Stdout: fmt.Sprintf("%t %s\n", c.running, c.key)}
	case "update": // docker update --memory M --memory-swap M --cpus C name
		if f.noUpdate {
			return fail1("Error response from daemon: cannot update")
		}
		c, ok := f.containers[a[len(a)-1]]
		if !ok {
			return fail1("Error: No such container: " + a[len(a)-1])
		}
		f.updates = append(f.updates, strings.Join(a, " "))
		for i := 1; i+1 < len(a)-1; i += 2 {
			switch a[i] {
			case "--memory", "--cpus":
				c.args = setArg(c.args, a[i], a[i+1])
			}
		}
		return ok0()
	case "network":
		if f.failNetwork != "" {
			return fail1(f.failNetwork)
		}
		return ok0()
	case "run":
		return f.run(a, cmd.Stdin)
	case "start":
		if c, ok := f.containers[a[1]]; ok {
			if c.startErr != "" {
				return fail1(c.startErr)
			}
			c.running = true
			c.starts++
			return ok0()
		}
		return fail1("Error: No such container: " + a[1])
	case "restart":
		if c, ok := f.containers[a[len(a)-1]]; ok {
			c.running = true
			c.restarts++
			c.files[SupervisorSumFile] = "1 1" // the new supervisor writes its checksum
			return ok0()
		}
		return fail1("Error: No such container")
	case "stop":
		if c, ok := f.containers[a[len(a)-1]]; ok {
			c.running = false
			return ok0()
		}
		return fail1("Error: No such container")
	case "rm":
		name := a[len(a)-1] // docker rm [-f] [-v] name
		f.removed = append(f.removed, name)
		delete(f.containers, name)
		return ok0()
	case "volume": // docker volume create ... name | rm -f name
		name := a[len(a)-1]
		if a[1] == "create" {
			if f.failVolume != "" {
				return fail1(f.failVolume)
			}
			f.volumes = append(f.volumes, strings.Join(a[2:], " "))
			f.liveVolumes[name] = true
			for i, x := range a {
				if x == "--label" && i+1 < len(a) {
					if f.volLabels == nil {
						f.volLabels = map[string]string{}
					}
					f.volLabels[name] = a[i+1]
				}
			}
			return sys.Result{Stdout: name + "\n"}
		}
		if a[1] == "ls" { // docker volume ls -q --filter dangling=true --filter label=L
			var out []string
			label := ""
			for i, x := range a {
				if x == "--filter" && i+1 < len(a) {
					if v, ok := strings.CutPrefix(a[i+1], "label="); ok {
						label = v
					}
				}
			}
			for v := range f.liveVolumes {
				if strings.HasPrefix(f.volLabels[v], label+"=") && !f.volumeInUse(v) {
					out = append(out, v)
				}
			}
			slices.Sort(out)
			return sys.Result{Stdout: strings.Join(out, "\n") + "\n"}
		}
		if a[1] == "rm" {
			if !slices.Contains(a, "-f") && f.volumeInUse(name) {
				return fail1("Error response from daemon: remove " + name + ": volume is in use")
			}
			delete(f.liveVolumes, name)
			f.volRemoved = append(f.volRemoved, name)
		}
		return ok0()
	case "logs":
		return sys.Result{Stdout: f.daemonLog}
	case "info":
		if slices.Contains(a, "{{.CgroupVersion}}") {
			if f.cgroupVersion == "" {
				return sys.Result{Stdout: "2\n"}
			}
			return sys.Result{Stdout: f.cgroupVersion + "\n"}
		}
		return sys.Result{Stdout: f.infoOut}
	case "exec":
		return f.exec(a, cmd.Stdin)
	case "build":
		if f.failBuild != "" {
			return fail1(f.failBuild)
		}
		tag, layers, extras, arch, version := "", "", "", "", ""
		for i, x := range a {
			if x == "-t" {
				tag = a[i+1]
			}
			if v, ok := strings.CutPrefix(x, "crsp.extras="); ok {
				extras = v
			}
			if v, ok := strings.CutPrefix(x, "crsp.arch="); ok {
				arch = v
			}
			if v, ok := strings.CutPrefix(x, "crsp.version="); ok {
				version = v
			}
			if strings.HasPrefix(x, "crsp.layers=") {
				layers = strings.TrimPrefix(x, "crsp.layers=")
			}
		}
		f.now = f.now.Add(time.Minute)
		f.images[tag] = fakeImg{size: 900 << 20, layers: layers, extras: extras, arch: arch, at: f.now, version: version}
		return ok0()
	case "image":
		return f.image(a)
	case "stats": // OPS104: name, CPU percent, memory used / allowed
		var names []string
		for n, c := range f.containers {
			if c.running {
				names = append(names, n)
			}
		}
		slices.Sort(names)
		var out []string
		for _, n := range names {
			c := f.containers[n]
			out = append(out, fmt.Sprintf("%s\t%.2f%%\t%dMiB / 8GiB", n, c.cpuPct, c.memUsed/(1<<20)))
		}
		return sys.Result{Stdout: strings.Join(out, "\n")}
	case "ps":
		if slices.Equal(a[1:], []string{"-a", "--no-trunc", "--format", "{{.Image}}"}) { // every container's image
			if f.psFail != "" {
				return fail1(f.psFail)
			}
			var used []string
			for _, c := range f.containers {
				used = append(used, c.image)
			}
			return sys.Result{Stdout: strings.Join(used, "\n")}
		}
		if slices.Contains(a, "label="+LabelDockerJob) { // the containers of Docker pairs
			var names []string
			for n, c := range f.containers {
				if c.pair != "" {
					names = append(names, n)
				}
			}
			slices.Sort(names)
			var out []string
			for _, n := range names {
				if slices.Contains(a, "{{.Names}}\t{{.State}}") {
					state := "exited"
					if f.containers[n].running {
						state = "running"
					}
					out = append(out, n+"\t"+state)
				} else {
					out = append(out, n)
				}
			}
			return sys.Result{Stdout: strings.Join(out, "\n")}
		}
		if slices.Contains(a, "label="+LabelImage) { // OPS104: every pool container with its state
			if f.psFail != "" {
				return fail1(f.psFail)
			}
			var names []string
			for n, c := range f.containers {
				if c.key != "" || c.label != "" {
					names = append(names, n)
				}
			}
			slices.Sort(names)
			var out []string
			for _, n := range names {
				state := "exited"
				if f.containers[n].running {
					state = "running"
				}
				out = append(out, n+"\t"+state)
			}
			return sys.Result{Stdout: strings.Join(out, "\n")}
		}
		if slices.Contains(a, "{{.Names}}") {
			var names []string
			for n, c := range f.containers {
				if c.label != "" {
					names = append(names, n)
				}
			}
			slices.Sort(names)
			return sys.Result{Stdout: strings.Join(names, "\n")}
		}
		var out []string
		for _, c := range f.containers {
			out = append(out, c.image)
		}
		return sys.Result{Stdout: strings.Join(out, "\n")}
	case "builder":
		f.builderPrunes++
		return ok0()
	case "rmi":
		delete(f.images, a[1])
		return ok0()
	case "pull":
		if f.pullFail > 0 {
			f.pullFail--
			return fail1("error pulling image: connection reset")
		}
		ref := a[1]
		_, digest, _ := strings.Cut(ref, "@")
		if f.pullBadSum != "" {
			digest = f.pullBadSum
		}
		size := f.pulledSize
		if size == 0 {
			size = 3400 << 20
		}
		f.images[ref] = fakeImg{size: size, layers: "", at: f.now}
		if f.repoDigests == nil {
			f.repoDigests = map[string]string{}
		}
		f.repoDigests[ref] = strings.SplitN(ref, "@", 2)[0] + "@" + digest
		return sys.Result{Stdout: "Digest: " + digest + "\n"}
	case "tag":
		im, ok := f.images[a[1]]
		if !ok {
			return fail1("Error: No such image: " + a[1])
		}
		f.images[a[2]] = im
		return ok0()
	case "push":
		if f.pushFail > 0 {
			f.pushFail--
			return fail1("denied: requested access to the resource is denied")
		}
		return sys.Result{Stdout: "k: digest: sha256:" + strings.Repeat("c", 64) + " size: 1234\n"}
	}
	return fail1("unknown call " + a[0])
}

func (f *fakeDocker) run(a []string, stdin string) sys.Result {
	if i := slices.Index(a, "--entrypoint"); i >= 0 && i+1 < len(a) && a[i+1] == "getent" {
		var servers []string
		for j, x := range a {
			if x == "--dns" && j+1 < len(a) {
				servers = append(servers, a[j+1])
			}
		}
		name := a[len(a)-1]
		if len(servers) > 0 && name == DNSProbeNames[0] {
			f.probes = append(f.probes, servers)
		}
		works := len(servers) == 0
		for _, sv := range servers {
			if f.dnsWorks[sv] {
				works = true
			}
		}
		if slices.Contains(f.dnsBroken, name) && (len(servers) == 0 || !works) {
			return sys.Result{ExitCode: 2}
		}
		return sys.Result{Stdout: "93.184.216.34 STREAM " + name + "\n"}
	}
	for _, x := range a { // the engine refuses an empty image like this
		if x == "" {
			return fail1("docker: invalid reference format\nRun 'docker run --help' for more information")
		}
	}
	if slices.Contains(a, "--entrypoint") && slices.Contains(a, "chown") && len(a) > 0 && a[0] == "run" { // the data owner of a pair (DataOwnArgs)
		f.dataOwned = append(f.dataOwned, a[len(a)-2])
		return sys.Result{}
	}
	if i := slices.Index(a, "--cap-add"); i > 0 && i+1 < len(a) && a[i+1] == "CHOWN" { // the one-shot volume owner
		j := slices.Index(a, "--")
		if j < 0 || j+1 >= len(a) {
			return fail1("own-volumes: no uid")
		}
		own := a[j+1] + ":" + a[j+1]
		names := slices.Clone(a[j+2:])
		f.chowned = append(f.chowned, own)
		f.chownScope = append(f.chownScope, names)
		f.chownScript = append(f.chownScript, stdin)
		c := f.containers[PersistentPool]
		if c != nil {
			c.volOwner = own
		}
		var out []string
		if c != nil {
			if len(names) == 0 {
				for n := range c.folders {
					names = append(names, n)
				}
				slices.Sort(names)
			}
			for _, n := range names {
				if why, bad := f.failOwn[n]; bad {
					out = append(out, "FAILED|"+n+"|"+why)
				} else if _, there := c.folders[n]; there {
					c.folders[n] = a[j+1]
				}
			}
		}
		return sys.Result{Stdout: strings.Join(out, "\n") + "\n"}
	}
	c := &fakeC{args: a, running: true, files: map[string]string{}}
	name := ""
	for i, x := range a {
		switch x {
		case "--name":
			name = a[i+1]
		case "--label":
			if v, ok := strings.CutPrefix(a[i+1], LabelImage+"="); ok {
				c.key = v
			}
			if v, ok := strings.CutPrefix(a[i+1], LabelPool+"="); ok {
				c.label = v
			}
			if v, ok := strings.CutPrefix(a[i+1], LabelConfig+"="); ok {
				c.config = v
			}
			if v, ok := strings.CutPrefix(a[i+1], LabelDockerJob+"="); ok {
				c.pair = v
			}
		}
	}
	for i, x := range a {
		if x == "sleep" && i > 0 {
			c.image = a[i-1]
		}
		if x == "sh" && i > 0 && i+1 < len(a) && a[i+1] == "-c" && c.image == "" {
			c.image = a[i-1]
		}
	}
	if f.failRunTag != "" && c.image == f.failRunTag {
		return fail1("Error response from daemon: cannot start")
	}
	if _, dup := f.containers[name]; dup {
		return fail1("Conflict. The container name is already in use")
	}
	f.containers[name] = c
	return sys.Result{Stdout: "abc123\n"}
}

func (f *fakeDocker) exec(a []string, stdin string) sys.Result {
	if len(a) >= 5 && a[2] == "getent" { // the resolver inside the container
		c, ok := f.containers[a[1]]
		if !ok {
			return fail1("Error: No such container: " + a[1])
		}
		name := a[len(a)-1]
		works := true
		if slices.Contains(f.dnsBroken, name) {
			works = false
			for i, x := range c.args {
				if x == "--dns" && f.dnsWorks[c.args[i+1]] {
					works = true
				}
			}
		}
		if !works {
			return sys.Result{ExitCode: 2}
		}
		return sys.Result{Stdout: "93.184.216.34 STREAM " + name + "\n"}
	}
	// docker exec [-i] [-d] [-u U] [-w W] pool cmd...
	i := 1
	user := ""
	workdir := ""
	for i < len(a) {
		switch a[i] {
		case "-i":
			i++
		case "-d":
			i++
		case "-u":
			user = a[i+1]
			i += 2
		case "-w":
			workdir = a[i+1]
			i += 2
		case "-e":
			i += 2
		default:
			goto found
		}
	}
found:
	c, ok := f.containers[a[i]]
	if !ok {
		return fail1("Error response from daemon: No such container: " + a[i])
	}
	if !c.running {
		return fail1("Error response from daemon: container is not running")
	}
	rest := a[i+1:]
	if user == "" {
		user = c.user() // the engine's default: the container's Config.User
	}
	// A user that is not the container's cannot write what the container owns.
	if user != c.user() && rest[0] == "sh" && strings.Contains(rest[2], "mkdir -p") {
		return fail1("mkdir: cannot create directory '" + rest[4] + "': Permission denied")
	}
	if c.owners == nil {
		c.owners = map[string]string{}
	}
	switch rest[0] {
	case "docker": // the daemon of a pair answers `docker version`
		if f.daemonDown {
			return fail1("Cannot connect to the Docker daemon at unix:///run/crsp-engine/engine.sock")
		}
		return sys.Result{Stdout: "29.10.2\n"}
	case "pgrep":
		if len(rest) > 2 && rest[2] == "Runner.Listener" {
			if f.noListener[a[i]] {
				return sys.Result{ExitCode: 1}
			}
			return sys.Result{Stdout: "99\n"}
		}
		if strings.HasPrefix(rest[len(rest)-1], JobsDir+"/") { // has this runner a job
			if f.workers > 0 {
				return sys.Result{Stdout: "1234\n"}
			}
			return sys.Result{ExitCode: 1}
		}
		f.busyChecks++
		if f.onBusyCheck != nil {
			f.mu.Unlock()
			f.onBusyCheck(f.busyChecks)
			f.mu.Lock()
		}
		if f.workers > 0 {
			return sys.Result{Stdout: "1234\n"}
		}
		return sys.Result{ExitCode: 1}
	case "df":
		return sys.Result{Stdout: fmt.Sprintf("Filesystem 1024-blocks Used Available Capacity Mounted on\noverlay 100000000 1 %d 1%% /home/runner\n", f.dfKB)}
	case "pkill":
		return sys.Result{ExitCode: 1}
	case "stat": // stat -c %u <dir>...: the uid of each volume
		if len(rest) > 3 && strings.HasPrefix(rest[3], StateDir+"/") { // a runner's own two folders
			n := strings.TrimPrefix(rest[3], StateDir+"/")
			if uid, there := c.folders[n]; there {
				return sys.Result{Stdout: uid + "\n"}
			}
			return sys.Result{ExitCode: 1, Stderr: "stat: cannot statx: No such file or directory"}
		}
		owner := c.volOwner
		if owner == "" {
			owner = c.user()
		}
		uid, _, _ := strings.Cut(owner, ":")
		var out []string
		for range rest[3:] {
			out = append(out, uid)
		}
		return sys.Result{Stdout: strings.Join(out, "\n") + "\n"}
	case "ls": // ls -1 /home/runner/jobs: the runner folders of a Docker job's check
		if len(rest) > 2 && rest[2] == JobsDir {
			seen := map[string]bool{}
			var out []string
			for k := range c.files {
				if n, ok := strings.CutPrefix(k, JobsDir+"/"); ok {
					n, _, _ = strings.Cut(n, "/")
					if !seen[n] {
						seen[n] = true
						out = append(out, n)
					}
				}
			}
			slices.Sort(out)
			return sys.Result{Stdout: strings.Join(out, "\n")}
		}
		// ls -A /state: the runner folders
		var out []string
		for n := range c.folders {
			out = append(out, n)
		}
		slices.Sort(out)
		return sys.Result{Stdout: strings.Join(append([]string{"bin", "runners.d", "busy", ".damaged"}, out...), "\n") + "\n"}
	case "cat":
		return sys.Result{Stdout: c.files[rest[1]]}
	case "tail": // tail -n N file
		body, there := c.files[rest[3]]
		if !there {
			return fail1("tail: cannot open '" + rest[3] + "' for reading: No such file or directory")
		}
		lines := strings.Split(strings.TrimRight(body, "\n"), "\n")
		if n, err := strconv.Atoi(rest[2]); err == nil && len(lines) > n {
			lines = lines[len(lines)-n:]
		}
		return sys.Result{Stdout: strings.Join(lines, "\n") + "\n"}
	case "test":
		if _, there := c.files[rest[2]]; there {
			return ok0()
		}
		return sys.Result{ExitCode: 1}
	case "mkdir":
		c.files[rest[2]] = ""
		return ok0()
	case "rm":
		delete(c.files, rest[3])
		return ok0()
	case "env":
		// env -u TMPDIR <tool> ...
		switch {
		case len(rest) > 4 && rest[3] == "wine" && rest[4] == "--version":
			if f.wineLine == "" {
				return fail1("wine: not found")
			}
			return sys.Result{Stdout: "wine-" + f.wineLine + " (Ubuntu)\n"}
		case len(rest) > 5 && rest[5] == "wineboot":
			f.wineBoots++
			c.files["/wine/system.reg"] = ""
		}
		return ok0()
	case "sh":
		if len(rest) == 3 && rest[1] == StateDir+"/bin/check-runner.sh" {
			n := rest[2]
			f.checked = append(f.checked, n)
			if !f.damaged[n] {
				return sys.Result{Stdout: "OK|" + n + "\n"}
			}
			if c.busy[n] {
				return sys.Result{Stdout: "DAMAGED|" + n + "|" + n + "/_work: Bad message|\n"}
			}
			delete(c.folders, n)
			delete(f.damaged, n)
			return sys.Result{Stdout: "DAMAGED|" + n + "|" + n + "/_work: Bad message|" + StateDir + "/.damaged/" + n + ".20261205T100000Z\n"}
		}
		if len(rest) == 2 && rest[1] == StateDir+"/bin/manifest.sh" { // the names crsp lists (CRSP802)
			c.files[StateDir+"/runners.manifest"] = stdin
			return ok0()
		}
		if len(rest) == 3 && rest[1] == StateDir+"/bin/remove-runner.sh" { // a removal (CRSP802)
			delete(c.folders, rest[2])
			return ok0()
		}
		if len(rest) == 2 && rest[1] == StateDir+"/bin/list.sh" {
			return sys.Result{Stdout: c.files[StateDir+"/list.out"]}
		}
		if slices.Contains(poolLayerScripts, strings.TrimPrefix(rest[1], StateDir+"/bin/")) {
			c.files[StateDir+"/layer.call"] = strings.Join(rest[1:], " ") + "\n" + stdin
			return sys.Result{Stdout: c.files[StateDir+"/layer.out"], ExitCode: len(c.files[StateDir+"/layer.fail"])}
		}
		script := rest[2]
		switch script {
		case removeJobScript:
			if f.rmFail {
				return fail1("rm: cannot remove '" + rest[4] + "': Permission denied")
			}
			c.remove(rest[4])
			return ok0()
		case wipeHomeScript:
			if f.wipeFail {
				return fail1("left: /home/runner/.cache")
			}
			f.wipes = append(f.wipes, a[i])
			for _, d := range []string{RunnerHome, WorkTmpfsTmp, WorkTmpfsVarTmp} {
				c.remove(d)
			}
			delete(f.homeKB, a[i])
			return ok0()
		case measureScript:
			if rest[4] != RunnerHome {
				return ok0()
			}
			out := fmt.Sprintf("%d\t%s\n", f.homeKB[a[i]], RunnerHome)
			for k, kb := range f.jobKB {
				if pool, name, _ := strings.Cut(k, ":"); pool == a[i] {
					out += fmt.Sprintf("%d\t%s\n", kb, jobDir(name))
				}
			}
			return sys.Result{Stdout: out}
		case aliveScript:
			if f.deadRunners[a[i]+":"+strings.TrimPrefix(rest[4], JobsDir+"/")] {
				return sys.Result{ExitCode: 1}
			}
			return ok0()
		case stopJobScript:
			f.stops = append(f.stops, a[i]+":"+strings.TrimPrefix(rest[4], JobsDir+"/")+" "+rest[5])
			return ok0()
		}
		switch {
		case strings.HasPrefix(script, "cd \"$1/bin\"") && strings.Contains(script, "sha256sum"):
			var out []string
			for k, v := range c.files {
				if strings.HasPrefix(k, StateDir+"/bin/") && strings.HasSuffix(k, ".sh") {
					out = append(out, fmt.Sprintf("%x  %s", sha256.Sum256([]byte(v)), strings.TrimPrefix(k, StateDir+"/bin/")))
				}
			}
			return sys.Result{Stdout: strings.Join(out, "\n") + "\n"}
		case strings.HasPrefix(script, "ls -A"):
			var out []string
			for k := range c.files {
				if strings.HasPrefix(k, StateDir+"/busy/") {
					out = append(out, strings.TrimPrefix(k, StateDir+"/busy/"))
				}
			}
			return sys.Result{Stdout: strings.Join(out, "\n")}
		case strings.HasPrefix(script, "mkdir -p") && strings.Contains(script, `cat >"$1.new"`):
			c.files[rest[4]] = stdin
			c.owners[rest[4]] = user
		case strings.HasPrefix(script, "mkdir -p"):
			c.files[rest[4]] = ""
		case strings.HasPrefix(script, "umask 077 && cat >"), strings.HasPrefix(script, "cat >"):
			c.files[rest[4]] = stdin
			c.owners[rest[4]] = user
		case strings.HasPrefix(script, "rm -rf"):
			for _, p := range rest[4:] {
				c.remove(p)
			}
		case strings.HasPrefix(script, "IFS= read -r c"):
			// The start script reads the config from stdin only.
			if f.failStart != "" {
				return fail1(f.failStart)
			}
			if strings.TrimSpace(stdin) == "" {
				return fail1("no config on stdin")
			}
			if f.runnerLog != "" { // ./run.sh died within its first seconds
				c.files[workdir+"/runner.log"] = f.runnerLog
				return sys.Result{ExitCode: 97, Stderr: "crsp-runner-exit=" + strconv.Itoa(f.runnerExit) + "\n"}
			}
			c.started = append(c.started, strings.TrimSpace(stdin))
		}
	}
	return ok0()
}

func (f *fakeDocker) image(a []string) sys.Result {
	switch a[1] {
	case "inspect":
		tag := a[len(a)-1]
		im, ok := f.images[tag]
		if !ok {
			return fail1("Error: No such image: " + tag)
		}
		format := a[3]
		if strings.Contains(format, "RepoDigests") {
			return sys.Result{Stdout: f.repoDigests[tag] + " "}
		}
		if strings.Contains(format, "crsp.extras") {
			return sys.Result{Stdout: im.layers + "|" + im.extras + "|" + im.arch + "\n"}
		}
		if strings.Contains(format, "crsp.layers") && !strings.Contains(format, "|") {
			return sys.Result{Stdout: im.layers + "\n"}
		}
		if strings.Contains(format, "|") {
			if im.version != "" {
				return sys.Result{Stdout: fmt.Sprintf("%d|%s|%s|%s\n", im.size, im.at.Format(time.RFC3339Nano), im.layers, im.version)}
			}
			return sys.Result{Stdout: fmt.Sprintf("%d|%s|%s|<no value>\n", im.size, im.at.Format(time.RFC3339Nano), im.layers)}
		}
		return sys.Result{Stdout: fmt.Sprintf("%d\n", im.size)}
	case "ls":
		if strings.Contains(strings.Join(a, " "), "{{.Repository}}|{{.Tag}}|{{.ID}}") {
			var rows []string
			for t, im := range f.images {
				i := strings.LastIndex(t, ":")
				rows = append(rows, fmt.Sprintf("%s|%s|sha256:%x|%s", t[:i], t[i+1:], sha256.Sum256([]byte(t)), im.at.Format("2006-01-02 15:04:05 -0700 MST")))
			}
			return sys.Result{Stdout: strings.Join(rows, "\n")}
		}
		var tags []string
		for t := range f.images {
			tags = append(tags, t)
		}
		return sys.Result{Stdout: strings.Join(tags, "\n")}
	}
	return fail1("unknown image call")
}

// setArg sets the value of a flag in a `docker run` argument list, adding it when absent.
func setArg(args []string, flag, val string) []string {
	for i := 0; i+1 < len(args); i++ {
		if args[i] == flag {
			out := append([]string(nil), args...)
			out[i+1] = val
			return out
		}
	}
	return append(append([]string(nil), args...), flag, val)
}

// volumeInUse says whether a container that exists mounts the volume.
func (f *fakeDocker) volumeInUse(name string) bool {
	for _, c := range f.containers {
		for _, x := range c.args {
			if strings.HasPrefix(x, name+":") || strings.Contains(x, "src="+name+",") {
				return true
			}
		}
	}
	return false
}
