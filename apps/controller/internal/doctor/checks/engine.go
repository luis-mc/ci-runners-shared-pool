package checks

import (
	"context"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machine.engine: which container engine a machine uses and whether it
// answers (runners R5.47, machines R5.18). On a Windows PC that is Docker in
// WSL2 reached through the Windows docker command, `wsl docker`, or Docker
// Desktop. A machine without an engine is a warning, not a failure: it only
// cannot run container runners (container.engine fails for a machine that has
// a container pool). The check reads; it never starts or changes an engine.

// engineName is how a console and the doctor name an engine kind.
func engineName(kind string) string {
	switch kind {
	case "docker-wsl2-windows-cli":
		return "Docker in WSL2, through the Windows docker command"
	case "docker-wsl2-wsl":
		return "Docker in WSL2, through `wsl docker`"
	case "docker-desktop":
		return "Docker Desktop"
	case "docker-native":
		return "Docker"
	}
	return "no engine"
}

func machineEngine(ctx context.Context, env doctor.Env) []doctor.Finding {
	if env.Engines == nil {
		return []doctor.Finding{skip("machine.engine", controllerSubject, "The container engine is not reported", "No agent reports its container engine, so it was not checked.")}
	}
	sts, err := env.Engines.Engines(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("machine.engine", controllerSubject, "The container engines", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) {
			continue
		}
		f := doctor.Finding{Check: "machine.engine", Subject: machineSubject(s.Machine), Milestone: M1}
		name := engineName(s.Kind)
		switch {
		case s.Usable && s.Kind == "docker-desktop":
			f.Severity, f.Title = doctor.OK, s.Machine.Name+" uses Docker Desktop "+s.Version
			f.Detail = "Docker Desktop answers. Container runners use it as it is; crsp never changes its settings."
		case s.Usable:
			f.Severity, f.Title = doctor.OK, s.Machine.Name+" uses "+name+" "+s.Version
			f.Detail = "The engine answers."
		case s.WSLSilent:
			wslSilentFinding(&f, s)
		default:
			f.Severity, f.Title = doctor.Warn, "The container engine is not usable on "+s.Machine.Name
			f.Saw = "The " + name + " engine on " + s.Machine.Name + " does not answer."
			if s.Reason != "" {
				f.Saw = "The " + name + " engine on " + s.Machine.Name + " does not answer: " + s.Reason + "."
			}
			f.Detail = s.Reason + "."
			if s.Reason == "" {
				f.Detail = "The engine does not answer."
			}
			f.Detail += " Container runners cannot start here."
			f.Fix = engineFix(s)
			// DEP14: the wizard "Get this machine ready" opens from the machine page; the doctor still only reads.
			f.Fix.Text += " Or use Get this machine ready on the machine page, and crsp installs it with your yes."
			f.Fix.Link = machineLink(s.Machine) + EngineSetupQuery
		}
		out = append(out, f)
	}
	return out
}

// wslSilentFinding is the row for a WSL that does not answer (OPS147): what crsp saw, the one plain fix, and the
// steps by hand. It has no button: the fix engine's allowlist (doctor R5.67) has no action that restarts the WSL
// service, and crsp never restarts it by itself. The Get this machine ready link is left out too, since that wizard
// asks WSL as well.
func wslSilentFinding(f *doctor.Finding, s doctor.EngineState) {
	f.Severity, f.Title = doctor.Warn, "WSL is not answering on "+s.Machine.Name
	f.Saw = "WSL is not answering on " + s.Machine.Name + ". crsp started no second wsl.exe while it waits."
	f.Detail = "Container runners cannot start here until WSL answers. crsp waits and restarts nothing by itself."
	f.Fix = doctor.Fix{Text: "Restart the WSL service: open PowerShell as administrator, run the line below, then run the check again.",
		Command: WSLRestartCommand, Admin: true, What: "Restarts the WSL service.", Target: s.Machine.Name}
	f.NeedsAdmin = true
	f.NoAction = true
	f.Manual = []doctor.ManualSteps{{OS: "windows", Steps: []string{
		"Open PowerShell as administrator.",
		"Run the line below. It restarts the WSL service. Do not use wsl --shutdown: it hangs while WSL is stuck.",
		"Check it worked with wsl --status in the same PowerShell.",
	}, Commands: []string{WSLRestartCommand}}}
}

// WSLRestartCommand is the line shown for the one fix of a WSL that does not answer.
const WSLRestartCommand = "Restart-Service WSLService"

// EngineSetupQuery opens the dependency setup wizard on the machine page (dependency-setup DEP14).
const EngineSetupQuery = "?setup=deps"

func engineFix(s doctor.EngineState) doctor.Fix {
	switch {
	case s.Machine.OS == "windows" && s.Kind == "docker-desktop":
		return doctor.Fix{Text: "Start Docker Desktop and wait until it says the engine is running."}
	case s.Machine.OS == "windows":
		return doctor.Fix{Text: "Start the engine: open Docker Desktop, or in a WSL2 distro run `sudo service docker start`. If neither is installed, install Docker in WSL2 (preferred) or Docker Desktop."}
	case s.Machine.OS == "darwin":
		return doctor.Fix{Text: "Start Docker Desktop and wait until it says the engine is running. If it is not installed, install Docker Desktop (check its licence first)."}
	}
	return doctor.Fix{Text: "Install Docker and start its service (for example `sudo systemctl enable --now docker`)."}
}
