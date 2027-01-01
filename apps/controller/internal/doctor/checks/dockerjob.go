package checks

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// DockerJobsProbe is what the test daemon of one machine showed (runners R5.236).
type DockerJobsProbe struct {
	MachineID, MachineName string
	// Able is true when the test daemon answered.
	Able bool
	// Cause is the stable word of the cause ("user-namespaces", "apparmor-userns", "no-tun", "cgroup-v1",
	// "no-image", "small-share", "other", "checking"); empty when Able.
	Cause string
	// Reason is the machine's own sentence.
	Reason string
}

// DockerJobsSource lists the Docker backends of the machines that have a usable engine, or
// doctor.ErrUnreachable when they cannot be read.
type DockerJobsSource interface {
	DockerJobs(ctx context.Context) ([]DockerJobsProbe, error)
}

// dockerJobsFixes is the step by hand for each cause. crsp changes none of these settings by itself.
var dockerJobsFixes = map[string]string{
	"user-namespaces": "Turn user namespaces on: set the sysctl user.max_user_namespaces to a value above 0 (for example 15000), then run the doctor again.",
	"apparmor-userns": "Allow user namespaces for containers: set the sysctl kernel.apparmor_restrict_unprivileged_userns to 0, then run the doctor again. crsp does not change this by itself.",
	"no-tun":          "Make the tun device exist: run modprobe tun and check that /dev/net/tun is there, then run the doctor again.",
	"cgroup-v1":       "Switch the machine to cgroup v2 (kernel option systemd.unified_cgroup_hierarchy=1) and restart it, then run the doctor again.",
	"no-image":        "Check the network and the free disk. crsp builds the image of the Docker daemon by itself; run the doctor again after that.",
	"small-share":     "Raise the pool memory of this machine to at least 6 GB, so one Docker job gets 3 GB and a second fits beside it.",
	"other":           "Read the last line of the daemon's log above, fix what it names, then run the doctor again.",
}

// RegisterDockerJobs adds `backend.dockerjobs`: each machine with a usable engine can give a Docker job its
// own daemon. A machine that cannot gets a warning with the cause: it still takes jobs that need no Docker.
func RegisterDockerJobs(reg *doctor.Registry, src DockerJobsSource) {
	reg.Register(DockerJobsCheck(src))
}

// DockerJobsCheck is the check of RegisterDockerJobs, for a list of extra checks.
func DockerJobsCheck(src DockerJobsSource) doctor.Check {
	return doctor.NewCheck("backend.dockerjobs", doctor.GroupBackend, M2, false, func(ctx context.Context, env doctor.Env) []doctor.Finding {
		const id = "backend.dockerjobs"
		ps, err := src.DockerJobs(ctx)
		if err != nil {
			return []doctor.Finding{skipFor(id, controllerSubject, "The Docker for jobs probes", err)}
		}
		var out []doctor.Finding
		for _, p := range ps {
			if !env.Scope.MatchMachine(p.MachineID, p.MachineName) {
				continue
			}
			s := doctor.Subject{Kind: "machine", ID: p.MachineID, Name: p.MachineName}
			switch {
			case p.Able:
				out = append(out, doctor.Finding{Check: id, Subject: s, Severity: doctor.OK,
					Title: p.MachineName + " can give a job its own Docker daemon", Detail: "A test daemon started and answered."})
			case p.Cause == "checking":
				out = append(out, skip(id, s, "crsp is still checking Docker for jobs on "+p.MachineName, "The test daemon has not answered yet."))
			default:
				fix := dockerJobsFixes[p.Cause]
				if fix == "" {
					fix = dockerJobsFixes["other"]
				}
				out = append(out, doctor.Finding{Check: id, Subject: s, Severity: doctor.Warn,
					Title:  p.MachineName + " cannot give a job its own Docker daemon",
					Saw:    p.Reason,
					Detail: "Jobs that need Docker (a services: block, a container: key or a docker command) wait for another machine. Other jobs run here as before.",
					Fix:    doctor.Fix{Text: fix, Link: machineLink(doctor.Machine{ID: p.MachineID})}})
			}
		}
		return out
	})
}
