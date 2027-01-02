package doctor

import (
	"context"
	"time"
)

// The machine health the checks of machines R5.72 to R5.77 read (OPS83). The
// controller fills it from the agents' HealthReports; a check never reads an
// agent itself.

// DiskHealth is one volume of a machine.
type DiskHealth struct {
	Role, Path string
	// OtherRoles are the further roles on the same filesystem.
	OtherRoles []string
	// Known is false when the OS could not give the free space.
	Known         bool
	FreePct       float64
	FreeBytes     int64
	DaysUntilFull *float64
}

// DockerHolds is what the parts of Docker take on disk.
type DockerHolds struct {
	ImagesBytes, BuildCacheBytes, VolumesBytes int64
}

// MachineHealth is what the health checks read of one machine.
type MachineHealth struct {
	MachineID string
	// Reported is false until the first report arrives.
	Reported   bool
	ReceivedAt time.Time

	Disks []DiskHealth
	// Docker is what Docker holds on the machine; nil when it was not read.
	Docker *DockerHolds

	RestartPending    bool
	RestartMayHitJobs bool
	RestartReasons    []string

	SleepKnown, SleepEnabled bool
	SleepModes               []string

	BatteryKnown, OnBattery bool

	SkewKnown   bool
	SkewSeconds float64

	AgentVersion, ControllerVersion string
	AgentOutOfDate                  bool
	RunnerVersion, LatestRunner     string
	RunnerOutOfDate                 bool

	OOMRecent bool
	OOMLastAt time.Time

	ThrottleKnown, Throttled bool
	ThrottleDetail           string

	// OPS104: the pool containers. PoolKnown is false when the agent could not
	// read the engine (or has no pool). PoolSpins are the containers that held
	// high CPU with no job for longer than the spin limit; PoolGaveUp the
	// stopped ones crsp stopped trying to start.
	PoolKnown  bool
	PoolSpins  []PoolSpin
	PoolGaveUp []string
}

// PoolSpin is one pool container that spins: high CPU, no job.
type PoolSpin struct {
	Name    string
	CPUPct  float64
	Seconds int64
}

// HealthThresholds are the editable limits of the health checks (doctor R5.66).
type HealthThresholds struct {
	DiskDaysUnder      int
	DiskFreePctUnder   int
	NoHeartbeatSeconds int
	ClockSkewSeconds   int
	OOMWindowMinutes   int
}

// HealthFleet is the optional part of Fleet that gives the machine health. A
// Fleet that does not have it makes the health checks skip.
type HealthFleet interface {
	MachineHealths(ctx context.Context) ([]MachineHealth, error)
	HealthThresholds(ctx context.Context) (HealthThresholds, error)
}
