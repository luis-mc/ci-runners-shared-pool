package aws

import (
	"context"
	"time"
)

// Identity is the answer of STS GetCallerIdentity. The account is compared, never shown in full (UX-18).
type Identity struct{ Account, ARN string }

// STS is the identity call.
type STS interface {
	CallerIdentity(ctx context.Context, cr Credentials, region string) (Identity, error)
}

// Instance is one EC2 instance as crsp needs it.
type Instance struct {
	ID      string
	Type    string
	State   string // pending, running, stopping, stopped, shutting-down, terminated
	Tags    map[string]string
	Started time.Time
}

// LaunchSpec is what RunInstances needs. UserData carries the join file or the JIT config; it is never logged.
type LaunchSpec struct {
	Region   string
	Type     string
	Arch     string // x64 or arm64
	Image    string // the AMI id; the real adapter needs it (CRSP883 resolves it)
	UserData string
	Tags     map[string]string
	DryRun   bool
}

// EC2 is the only instance API crsp uses. There is no Stop: an instance is never kept stopped (decision 0010 Q-B).
type EC2 interface {
	// Instances lists instances of the region that carry TagController=controllerID.
	Instances(ctx context.Context, cr Credentials, region, controllerID string) ([]Instance, error)
	// Launch starts one instance. With DryRun it returns ErrDryRunOK or ErrDenied and starts nothing.
	Launch(ctx context.Context, cr Credentials, spec LaunchSpec) (Instance, error)
	// LatestImage returns the newest Amazon Linux image id for an architecture (x64 or arm64) in the region.
	LatestImage(ctx context.Context, cr Credentials, region, arch string) (string, error)
	// Terminate ends instances. With dryRun it returns ErrDryRunOK or ErrDenied and ends nothing.
	Terminate(ctx context.Context, cr Credentials, region string, ids []string, dryRun bool) error
}
