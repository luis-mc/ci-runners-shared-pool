package fixes

import "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"

// The steps by hand, taken from the approved prototype (doctor6.tsx). One entry per system.
// The commands are fixed text shown to the person; they are never sent to a machine.

func manualEngine() []doctor.ManualSteps {
	return []doctor.ManualSteps{
		{OS: "windows", Steps: []string{
			`Open Docker Desktop from the Start menu and wait for "Engine running" at its bottom left.`,
			"If it stays red, open PowerShell and run the line below, then open Docker Desktop again.",
			"Check it worked with docker version in the same PowerShell.",
		}, Commands: []string{"wsl --shutdown"}},
		{OS: "macos", Steps: []string{
			"Open Docker from Applications, or run the line below in Terminal.",
			"Wait for the whale in the menu bar to stop moving.",
			"Check it worked with docker version.",
		}, Commands: []string{"open -a Docker"}},
		{OS: "linux", Steps: []string{
			"Start the service with the line below.",
			"Check it runs with sudo systemctl status docker --no-pager.",
			"If it fails, read the last lines with sudo journalctl -u docker -n 30.",
		}, Commands: []string{"sudo systemctl start docker"}},
	}
}

func manualDisk() []doctor.ManualSteps {
	// The words of the approved prototype (doctor6.tsx): the one line frees caches older than 7 days,
	// stopped containers and unused images. The line is the same on every system; only where it runs differs.
	cmd := []string{"docker system prune -af --filter until=168h"}
	steps := func(where string) []string {
		return []string{
			"Clean up removes caches older than 7 days, stopped containers and unused images. By hand, " + where + ":",
			"Check the space afterwards with docker system df.",
		}
	}
	return []doctor.ManualSteps{
		{OS: "windows", Steps: steps("in PowerShell on the machine"), Commands: cmd},
		{OS: "macos", Steps: steps("in Terminal on the machine"), Commands: cmd},
		{OS: "linux", Steps: steps("in a shell on the machine"), Commands: cmd},
	}
}

func manualWebhook() []doctor.ManualSteps {
	s := []string{
		"Open the GitHub App's settings on GitHub, then Advanced, then Recent Deliveries.",
		"Press Redeliver on the newest delivery and read the answer. A 200 means the controller got it.",
		"If it fails, check that the webhook address in Settings still reaches this controller.",
	}
	return []doctor.ManualSteps{{OS: "windows", Steps: s, Commands: []string{}}, {OS: "macos", Steps: s, Commands: []string{}}, {OS: "linux", Steps: s, Commands: []string{}}}
}

func manualAgent() []doctor.ManualSteps {
	steps := func(first string) []string {
		return []string{
			"Check that the power supply and the network cable are plugged in.",
			first,
			"Wait up to 30 seconds. If it still shows offline, read the agent log.",
		}
	}
	return []doctor.ManualSteps{
		{OS: "windows", Steps: steps("Open Services, find the crsp agent and press Start (or Restart)."),
			Commands: []string{"Restart-Service crsp-agent", "Get-EventLog -LogName Application -Newest 40"}},
		{OS: "macos", Steps: steps("Restart the agent with the first command below."),
			Commands: []string{"sudo launchctl kickstart -k system/dev.crsp.agent", "log show --last 5m --predicate 'process == \"crsp\"'"}},
		{OS: "linux", Steps: steps("Restart the agent with the first command below."),
			Commands: []string{"sudo systemctl restart crsp-agent", "journalctl -u crsp-agent -n 40 --no-pager"}},
	}
}

func manualResume() []doctor.ManualSteps {
	s := []string{"Open the machine in Setup and press Take jobs again."}
	return []doctor.ManualSteps{{OS: "windows", Steps: s, Commands: []string{}}, {OS: "macos", Steps: s, Commands: []string{}}, {OS: "linux", Steps: s, Commands: []string{}}}
}

func manualAddMachine() []doctor.ManualSteps {
	s := []string{
		"Open Setup > Add a machine and pick the system the jobs need.",
		"Run the one install command it shows on the new machine.",
		"crsp makes its runners; waiting jobs move over within a minute.",
	}
	return []doctor.ManualSteps{{OS: "windows", Steps: s, Commands: []string{}}, {OS: "macos", Steps: s, Commands: []string{}}, {OS: "linux", Steps: s, Commands: []string{}}}
}
