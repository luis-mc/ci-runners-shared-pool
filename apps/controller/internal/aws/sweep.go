package aws

import (
	"context"
	"time"
)

// SweepEvery is how often the sweep runs after its run at start (aws-overflow R5.53).
const SweepEvery = 5 * time.Minute

// Live says whether an instance id is one crsp knows and still wants (a running job, or a cloud machine that is on).
type Live func(instanceID string) bool

// Sweep ends every tagged instance that crsp does not know or that is past its hard end time (R5.53). It reads only
// instances that carry this controller's tag, so it never reaches another instance. It returns the ids it ended.
func Sweep(ctx context.Context, ec2 EC2, cr Credentials, region, controllerID string, live Live, now time.Time) ([]string, error) {
	all, err := ec2.Instances(ctx, cr, region, controllerID)
	if err != nil {
		return nil, err
	}
	var end []string
	for _, in := range all {
		if in.State == "terminated" || in.State == "shutting-down" {
			continue
		}
		if in.Tags[TagController] != controllerID {
			continue // never end what this controller did not tag
		}
		ends, has := EndsAt(in.Tags)
		if !live(in.ID) || (has && !now.Before(ends)) {
			end = append(end, in.ID)
		}
	}
	if len(end) == 0 {
		return nil, nil
	}
	if err := ec2.Terminate(ctx, cr, region, end, false); err != nil {
		return nil, err
	}
	return end, nil
}
