package container

import (
	"crypto/sha256"
	_ "embed" // the seccomp profile of the daemon container
	"encoding/hex"
	"errors"
	"fmt"
	"regexp"
	"strconv"
	"strings"
)

// A job that needs Docker gets its own pair of containers (runners R5.230 to
// R5.235, owner decision 30 Dec 2026): the job container, the hardened
// container of every job, and a rootless Docker daemon beside it that shares its
// network. Both are deleted when the job ends. The machine's own Docker socket
// is never given to the pair, and nothing in it is privileged.

// Names and labels of a pair. <key> is jobsvc.JobKey(runner name).
const (
	// LabelDockerJob is on every container and volume of a pair; it holds the key. A pair has no
	// LabelPool, so the pool watch never restarts it.
	LabelDockerJob = "crsp.docker-job"
	// DockerJobPrefix starts the name of a job container of a pair; DockerDaemonPrefix that of its daemon.
	DockerJobPrefix    = "crsp-job-"
	DockerDaemonPrefix = "crsp-jobd-"
	// EngineSocketName is the socket of the job's own daemon. It is not called docker.sock, so the
	// ban on socket mounts (runners R6.1) keeps its meaning.
	EngineSocketName = "engine.sock"
	// EngineDirInJob and EngineDirInDaemon are where the socket folder is mounted in each container.
	EngineDirInJob    = "/run/crsp-engine"
	EngineDirInDaemon = "/crsp-engine"
	// DockerHostInJob is the DOCKER_HOST of the runner's process.
	DockerHostInJob = "unix://" + EngineDirInJob + "/" + EngineSocketName
	// DaemonHome is the home folder of the daemon's user and DaemonData its image store.
	DaemonHome = "/home/rootless"
	DaemonData = DaemonHome + "/.local/share/docker"
	// DaemonPids is the process limit of the daemon container.
	DaemonPids = "2048"
	// TunDevice is the one device of the daemon container; slirp4netns needs it.
	TunDevice = "/dev/net/tun"
)

// Memory rules of a pair (runners R5.233): the daemon gets a third of the pair's part, at least
// 1024 MB; the job keeps at least 2048 MB, so a part under 3072 MB gives no pair.
const (
	DaemonMinMB = 1024
	JobMinMB    = 2048
)

// ErrPairTooSmall is returned when the pair's part of the machine's share cannot hold a daemon and a
// job. The machine then reports no support for Docker jobs.
var ErrPairTooSmall = errors.New("the pool share of this machine is too small for a Docker job (it needs at least 3 GB)")

// SeccompProfile is the seccomp profile of the daemon container: Docker's default minus the two
// rules that refuse clone and clone3 without SYS_ADMIN, plus the calls a rootless daemon needs
// (clone, unshare, setns, mount and the like), and "not implemented" for the keyring calls.
//
//go:embed crsp-dockerd.json
var SeccompProfile []byte

// SeccompFileName is the name of the profile file; it holds the hash of the profile.
func SeccompFileName() string {
	sum := sha256.Sum256(SeccompProfile)
	return "crsp-dockerd-" + hex.EncodeToString(sum[:])[:12] + ".json"
}

// PairKeyRe is what a key may be.
var pairKeyRe = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,39}$`)

// DockerJobName is the name of the job container of a pair.
func DockerJobName(key string) string { return DockerJobPrefix + key }

// DockerDaemonName is the name of the daemon container of a pair.
func DockerDaemonName(key string) string { return DockerDaemonPrefix + key }

// IsDockerJobContainer says whether a container name is the job container of a pair.
func IsDockerJobContainer(name string) bool { return strings.HasPrefix(name, DockerJobPrefix) }

// PairVolumes are the volumes of a pair.
type PairVolumes struct{ Home, Tmp, Data, Sock string }

// DockerJobVolumes names the volumes of a pair.
func DockerJobVolumes(key string) PairVolumes {
	return PairVolumes{Home: "crsp-jobhome-" + key, Tmp: "crsp-jobtmp-" + key, Data: "crsp-jobdata-" + key, Sock: "crsp-jobsock-" + key}
}

// All lists the volumes.
func (v PairVolumes) All() []string { return []string{v.Home, v.Tmp, v.Data, v.Sock} }

// PairSpec turns a PoolSpec into the job container of a pair: another name and labels, the home and
// /tmp folders as volumes the daemon shares, the socket folder, and no restart.
type PairSpec struct {
	Key string
	// HomeMB and TmpMB are the sizes of the two tmpfs volumes, in MB; 0 takes 8 GB and 2 GB.
	HomeMB, TmpMB int
}

// SplitPairMemory divides the pair's part of the machine's share between the daemon and the job. The
// daemon gets max(1024, part/3), the job the rest, at least 2048. A part of 0 (no limit) gives 0 and 0.
func SplitPairMemory(partMB int) (jobMB, daemonMB int, err error) {
	if partMB <= 0 {
		return 0, 0, nil
	}
	daemonMB = max(DaemonMinMB, partMB/3)
	jobMB = partMB - daemonMB
	if jobMB < JobMinMB {
		return 0, 0, fmt.Errorf("%w: part %d MB", ErrPairTooSmall, partMB)
	}
	return jobMB, daemonMB, nil
}

// pairWorkArgs are the writable work dirs of the job container of a pair. The home folder and /tmp
// are tmpfs volumes, so the daemon mounts the very same folders and a bind mount of a job path
// (`-v $PWD:/x`) reaches the same files. /var/tmp and the tool cache stay private tmpfs.
func pairWorkArgs(p PoolSpec, uid int) []string {
	v := DockerJobVolumes(p.Pair.Key)
	own := fmt.Sprintf("uid=%d,gid=%d,mode=0755", uid, uid)
	a := []string{
		"-v", v.Home + ":" + RunnerHome,
		"-v", v.Tmp + ":" + WorkTmpfsTmp,
		"-v", v.Sock + ":" + EngineDirInJob,
		"--tmpfs", WorkTmpfsVarTmp + ":rw,exec,nosuid,nodev,size=1g,mode=1777",
	}
	if p.Lane == nil {
		a = append(a, "--tmpfs", WorkTmpfsToolCache+":rw,exec,nosuid,nodev,size=4g,"+own)
	}
	return a
}

// tmpfsVolumeOptions are the `-o` options of a tmpfs volume owned by uid.
func tmpfsVolumeOptions(sizeMB, uid int, mode string) []string {
	o := "size=" + strconv.Itoa(sizeMB) + "m,uid=" + strconv.Itoa(uid) + ",gid=" + strconv.Itoa(uid) + ",mode=" + mode + ",exec,nosuid,nodev"
	return []string{"-o", "type=tmpfs", "-o", "device=tmpfs", "-o", "o=" + o}
}

// VolumeArgs are the `docker volume create` calls of a pair, in order: home, tmp and the socket
// folder are tmpfs volumes owned by the pair's uid; the daemon's data is a plain local volume.
func VolumeArgs(key string, uid, memoryMB int) [][]string {
	v := DockerJobVolumes(key)
	homeMB, tmpMB := 8192, 2048
	if memoryMB > 0 { // tmpfs is RAM: the sizes stay inside the job's memory (CRSP845)
		homeMB = max(256, min(homeMB, memoryMB*6/10))
		tmpMB = max(64, min(tmpMB, memoryMB*15/100))
	}
	mk := func(name string, opts ...string) []string {
		a := []string{"volume", "create", "--label", LabelDockerJob + "=" + key, "--driver", "local"}
		a = append(a, opts...)
		return append(a, name)
	}
	return [][]string{
		mk(v.Home, tmpfsVolumeOptions(homeMB, uid, "0755")...),
		mk(v.Tmp, tmpfsVolumeOptions(tmpMB, uid, "1777")...),
		mk(v.Sock, tmpfsVolumeOptions(1, uid, "0700")...),
		mk(v.Data),
	}
}

// DataMount is the daemon's data volume. It is mounted without copy-up: a new empty volume would
// otherwise take the owner of the image's folder (uid 1000) at every mount and dockerd could not change
// the mode of its own data folder.
func DataMount(key string) string {
	return "type=volume,src=" + DockerJobVolumes(key).Data + ",dst=" + DaemonData + ",volume-nocopy"
}

// DataOwnArgs is the one short container that gives the pair's uid the daemon data volume: dockerd changes
// the mode of its data folder and a folder of another owner refuses that. It runs as root with no
// network and one capability (CHOWN), reads nothing else and is removed when it ends.
func DataOwnArgs(key string, uid int, image string) []string {
	id := strconv.Itoa(uid)
	return []string{"run", "--rm", "--label", LabelDockerJob + "=" + key, "--network", "none", "--user", "0:0",
		"--cap-drop", CapDrop, "--cap-add", "CHOWN", "--read-only", "--pids-limit", "16", "--memory", "64m",
		"-v", DockerJobVolumes(key).Data + ":" + DaemonData, "--entrypoint", "chown", image, id + ":" + id, DaemonData}
}

// DaemonSpec is the daemon container of a pair.
type DaemonSpec struct {
	Key string
	UID int
	// Image is the daemon image (images/dockerd).
	Image string
	// SeccompPath is the profile file as the engine's CLI reads it (a WSL path on the wsl route).
	SeccompPath string
	// AppArmor is true when the engine lists AppArmor: the daemon then runs without the profile.
	AppArmor bool
	// MemoryMB, CPUs and CPUSet are the daemon's caps; the job container carries the same CPUs and set.
	MemoryMB int
	CPUs     float64
	CPUSet   string
	// Mounts are the cache and tool cache mounts of the job container, in `--mount` form, repeated here
	// so a job path under them means the same in both.
	Mounts []string
	// Mirror is the registry mirror of the machine, "" for none.
	Mirror string
}

// DaemonArgs builds the `docker run` arguments of the daemon container and checks them with
// CheckDaemonArgs. Nothing else starts a daemon.
func DaemonArgs(d DaemonSpec) ([]string, error) {
	if !pairKeyRe.MatchString(d.Key) {
		return nil, fmt.Errorf("%w: %q cannot name a daemon", ErrUnsafeRun, d.Key)
	}
	if d.UID < 1000 {
		return nil, fmt.Errorf("%w: the daemon's user is a pool uid, not %d", ErrUnsafeRun, d.UID)
	}
	if err := ValidateImageRef(d.Image); err != nil {
		return nil, err
	}
	uid := strconv.Itoa(d.UID)
	v := DockerJobVolumes(d.Key)
	a := []string{"run", "-d", "--init", "--restart", "no",
		"--name", DockerDaemonName(d.Key),
		"--label", LabelDockerJob + "=" + d.Key,
		"--user", uid + ":" + uid,
		"--network", "container:" + DockerJobName(d.Key),
		"--cap-drop", CapDrop, "--cap-add", "SETUID", "--cap-add", "SETGID",
		"--security-opt", "seccomp=" + d.SeccompPath,
		"--security-opt", "systempaths=unconfined",
	}
	if d.AppArmor {
		a = append(a, "--security-opt", "apparmor=unconfined")
	}
	a = append(a, "--device", TunDevice, "--read-only", "--tmpfs", "/run:uid="+uid+",gid="+uid)
	a = append(a, ResourceArgs(d.MemoryMB, d.CPUSet)...)
	if d.CPUs > 0 {
		a = append(a, "--cpus", strconv.FormatFloat(d.CPUs, 'f', -1, 64))
	}
	a = append(a, "--pids-limit", DaemonPids,
		"--mount", DataMount(d.Key),
		"-v", v.Home+":"+RunnerHome,
		"-v", v.Tmp+":"+WorkTmpfsTmp,
		"-v", v.Sock+":"+EngineDirInDaemon)
	for _, m := range d.Mounts {
		a = append(a, "--mount", m)
	}
	a = append(a, "-e", "HOME="+DaemonHome, "-e", "XDG_RUNTIME_DIR=/run/user/"+uid)
	a = append(a, d.Image)
	if d.Mirror != "" {
		a = append(a, "--registry-mirror="+d.Mirror)
	}
	if err := CheckDaemonArgs(a, d.Key, d.UID, d.Mounts); err != nil {
		return nil, err
	}
	return a, nil
}
