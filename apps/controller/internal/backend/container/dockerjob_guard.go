package container

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

var (
	registryMirrorRe = regexp.MustCompile(`^--registry-mirror=https?://[A-Za-z0-9.\-]+(:[0-9]{1,5})?(/[A-Za-z0-9._~/\-]*)?$`)
	seccompPathRe    = regexp.MustCompile(`^(?:[A-Za-z]:)?[A-Za-z0-9_./\\ \-]*crsp-dockerd-[0-9a-f]{12}\.json$`)
	numberRe         = regexp.MustCompile(`^[0-9]+(\.[0-9]+)?m?$`)
	cpusetRe         = regexp.MustCompile(`^[0-9,\-]+$`)
)

// CheckDaemonArgs is the guard of the daemon container (runners R5.232, R6.1). It is an allow list,
// not a deny list: every flag that is not named here is refused, so a new flag never slips in.
//
// It accepts exactly: this pair's name, label, user and network (the job container of the same key,
// never `host`, never another container); the capabilities SETUID and SETGID after `--cap-drop ALL`;
// the three relaxed security options of the plan (crsp's own seccomp file, systempaths, AppArmor);
// the one device /dev/net/tun; a read-only root; the /run tmpfs; limits; this pair's four volumes and
// the cache mounts the caller passes; HOME and XDG_RUNTIME_DIR; and one image with an optional
// registry mirror after it. Never: --privileged, host namespaces, published ports, any other device,
// any engine socket, root.
func CheckDaemonArgs(args []string, key string, uid int, mounts []string) error {
	refuse := func(why string) error { return fmt.Errorf("%w: %s", ErrUnsafeRun, why) }
	if !pairKeyRe.MatchString(key) {
		return refuse("the key of the pair is not valid")
	}
	if uid < 1000 {
		return refuse("the daemon runs as a pool uid, never root")
	}
	uidText := strconv.Itoa(uid)
	vols := DockerJobVolumes(key)
	allowedVol := map[string]string{
		vols.Data: DaemonData, vols.Home: RunnerHome, vols.Tmp: WorkTmpfsTmp, vols.Sock: EngineDirInDaemon,
	}
	allowedMount := map[string]bool{}
	for _, m := range mounts {
		allowedMount[m] = true
	}
	if len(args) == 0 || args[0] != "run" {
		return refuse("the daemon is started with docker run")
	}
	seen := map[string]bool{}
	var capAdd []string
	i := 1
	for ; i < len(args); i++ {
		a := args[i]
		if !strings.HasPrefix(a, "-") {
			break // the image
		}
		flag := a
		val, hasVal := "", false
		if f, v, ok := strings.Cut(a, "="); ok && strings.HasPrefix(a, "--") {
			flag, val, hasVal = f, v, true
		}
		next := func() string {
			if hasVal {
				return val
			}
			if i+1 < len(args) {
				i++
				return args[i]
			}
			return ""
		}
		switch flag {
		case "-d", "--detach", "--init", "--read-only":
			if hasVal && val != "true" {
				return refuse(flag + " is on or not used")
			}
			seen[flag] = true
		case "--restart":
			if next() != "no" {
				return refuse("the daemon is never restarted")
			}
		case "--name":
			if next() != DockerDaemonName(key) {
				return refuse("the daemon has the name of its pair only")
			}
		case "--hostname":
			if next() != DockerJobName(key) {
				return refuse("the daemon has the host name of its job container only")
			}
		case "--label":
			if next() != LabelDockerJob+"="+key {
				return refuse("the daemon carries the label of its pair only")
			}
		case "--user", "-u":
			if next() != uidText+":"+uidText {
				return refuse("the daemon runs as " + uidText + ":" + uidText + " only")
			}
			seen["user"] = true
		case "--network", "--net":
			if next() != "container:"+DockerJobName(key) {
				return refuse("the daemon shares the network of its own job container and nothing else")
			}
			seen["network"] = true
		case "--cap-drop":
			if next() != CapDrop {
				return refuse("every capability is dropped first")
			}
			seen["cap-drop"] = true
		case "--cap-add":
			v := next()
			if v != "SETUID" && v != "SETGID" {
				return refuse("only SETUID and SETGID are added, not " + v)
			}
			capAdd = append(capAdd, v)
		case "--security-opt":
			v := next()
			switch {
			case strings.HasPrefix(v, "seccomp="):
				p := strings.TrimPrefix(v, "seccomp=")
				if !seccompPathRe.MatchString(p) || p != strings.TrimSpace(p) || strings.Contains(p, "..") {
					return refuse("the seccomp profile is crsp's own file only")
				}
				seen["seccomp"] = true
			case v == "systempaths=unconfined":
			case v == "apparmor=unconfined":
			default:
				return refuse("security option " + v + " is not one of the three the daemon needs")
			}
		case "--device":
			if next() != TunDevice {
				return refuse("the only device is " + TunDevice)
			}
		case "--tmpfs":
			if v := next(); v != "/run:uid="+uidText+",gid="+uidText {
				return refuse("the only tmpfs is /run")
			}
		case "--memory", "-m", "--memory-swap":
			if !numberRe.MatchString(next()) {
				return refuse("a memory limit is a number of MB")
			}
		case "--cpus":
			if !numberRe.MatchString(next()) {
				return refuse("--cpus is a number")
			}
		case "--cpuset-cpus":
			if !cpusetRe.MatchString(next()) {
				return refuse("--cpuset-cpus is a CPU list")
			}
		case "--pids-limit":
			if next() != DaemonPids {
				return refuse("the process limit is " + DaemonPids)
			}
		case "-v", "--volume":
			v := next()
			name, target, ok := strings.Cut(v, ":")
			if !ok || allowedVol[name] != target {
				return refuse("volume " + v + " is not one of the four of this pair")
			}
		case "--mount":
			v := next()
			if !allowedMount[v] {
				return refuse("mount " + v + " is not a cache mount of the job container")
			}
			if mentionsSocket(v) {
				return refuse(ErrSocketMount.Error())
			}
		case "-e", "--env":
			v := next()
			if v != "HOME="+DaemonHome && v != "XDG_RUNTIME_DIR=/run/user/"+uidText {
				return refuse("environment " + v + " is not set on the daemon")
			}
		case "--privileged":
			return fmt.Errorf("%w: %w: --privileged is never used", ErrUnsafeRun, ErrPrivileged)
		default:
			return refuse("the flag " + flag + " is not allowed on the daemon")
		}
	}
	if i >= len(args) {
		return refuse("the daemon has no image")
	}
	if err := ValidateImageRef(args[i]); err != nil {
		return refuse(err.Error())
	}
	for _, rest := range args[i+1:] {
		if !registryMirrorRe.MatchString(rest) {
			return refuse("after the image only --registry-mirror=<address> is allowed, not " + rest)
		}
	}
	for _, f := range []string{"-d", "--init", "--read-only", "user", "network", "cap-drop", "seccomp"} {
		if !seen[f] && (f != "-d" || !seen["--detach"]) {
			return refuse("the daemon needs " + f)
		}
	}
	if len(capAdd) != 2 {
		return refuse("the daemon adds SETUID and SETGID, nothing else")
	}
	for _, a := range args {
		if IsSocketPath(a) {
			return refuse(ErrSocketMount.Error())
		}
	}
	return nil
}
