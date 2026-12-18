package scheduling

import "fmt"

// System is the operating system of a job.
type System string

// The three systems GitHub-hosted runners offer.
const (
	Linux   System = "linux"
	Windows System = "windows"
	MacOS   System = "macos"
)

// PricesSource says where the table below comes from, for the console and for whoever updates it.
const PricesSource = "GitHub's published per-minute prices for the standard runner of each system, private repositories, from 1 January 2026"

// hostedPerMinute is the table of GitHub's published prices, in USD per billed minute, at the standard size (2 cores for
// Linux and Windows, 3 or 4 cores for macOS). One file holds them: when GitHub changes a price, change it here and nowhere
// else (D788: published prices, no flat $20). A macOS minute costs about ten times a Linux minute.
var hostedPerMinute = map[System]float64{
	Linux:   0.006,
	Windows: 0.010,
	MacOS:   0.062,
}

// HostedPerMinute is the published price of one minute on a GitHub-hosted runner of the system.
func HostedPerMinute(s System) (float64, error) {
	p, ok := hostedPerMinute[s]
	if !ok {
		return 0, fmt.Errorf("scheduling: no GitHub-hosted price for system %q", s)
	}
	return p, nil
}

// HostedCost is what the given billed minutes cost on the system.
func HostedCost(s System, minutes float64) (float64, error) {
	p, err := HostedPerMinute(s)
	if err != nil {
		return 0, err
	}
	return p * minutes, nil
}

// MinutesWithin is how many minutes of the system a money limit buys; 0 limit means no limit and returns -1.
func MinutesWithin(s System, limitUSD float64) (float64, error) {
	p, err := HostedPerMinute(s)
	if err != nil {
		return 0, err
	}
	if limitUSD <= 0 {
		return -1, nil
	}
	return limitUSD / p, nil
}
