package scheduling

import (
	"fmt"
	"time"
)

// Timing is when a job that the pool's machines cannot take leaves them for a place that costs money. crsp sets both
// values (D782); the Where jobs run tab shows them with a reset to these defaults.
type Timing struct {
	// NoMachine is how long no machine of the job's system has been up before the job goes on.
	NoMachine time.Duration
	// Waited is how long a job has waited while every machine was busy before it goes on.
	Waited time.Duration
}

// DefaultTiming is what crsp starts with: 3 minutes without a machine, 10 minutes of waiting.
var DefaultTiming = Timing{NoMachine: 3 * time.Minute, Waited: 10 * time.Minute}

// Why names the reason a job leaves the machines.
type Why string

const (
	Stay          Why = ""
	NoMachineUp   Why = "no_machine"
	WaitedTooLong Why = "waited"
)

// Overflow says whether a job goes on to a place now, and why. noMachineFor is how long no machine of the job's system has
// been up (0 when one is up); waitedFor is how long the job has waited. A zero or negative timing value means that trigger is off.
func (t Timing) Overflow(noMachineFor, waitedFor time.Duration) (bool, Why) {
	if t.NoMachine > 0 && noMachineFor >= t.NoMachine {
		return true, NoMachineUp
	}
	if t.Waited > 0 && waitedFor >= t.Waited {
		return true, WaitedTooLong
	}
	return false, Stay
}

// Reason is the line the console shows for a job that went on.
func (t Timing) Reason(w Why, system string, spent time.Duration) string {
	switch w {
	case NoMachineUp:
		return fmt.Sprintf("No %s machine has been up for %s.", system, words(spent))
	case WaitedTooLong:
		return fmt.Sprintf("A %s job waited %s while every machine was busy.", system, words(spent))
	}
	return ""
}
