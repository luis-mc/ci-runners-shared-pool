package aws

import (
	"context"
	"errors"
)

// The 7 checks of Test connection (aws-overflow R5.30), in order. Each is a dry run or a read: nothing is started.
const (
	CheckSession  = "session"  // Roles Anywhere gives credentials
	CheckIdentity = "identity" // STS says the account the stack was made in
	CheckRegion   = "region"   // the calls answer in the chosen region
	CheckRead     = "read"     // the role can read instances
	CheckLaunch   = "launch"   // a tagged launch would be allowed
	CheckEnd      = "end"      // ending a tagged instance would be allowed
	CheckScope    = "scope"    // a launch WITHOUT the tag is refused
)

var checkLabels = []struct{ id, label string }{
	{CheckSession, "Getting 1-hour credentials"},
	{CheckIdentity, "Asking AWS who the role is"},
	{CheckRegion, "Reaching the region"},
	{CheckRead, "Reading instances"},
	{CheckLaunch, "Starting a tagged instance (dry run)"},
	{CheckEnd, "Ending a tagged instance (dry run)"},
	{CheckScope, "Refusing an untagged instance (dry run)"},
}

// RunChecks runs the 7 checks. A check whose earlier one failed is skipped. Every launch is a dry run, so nothing is
// started and nothing is billed. It also returns the session it got, for the caller to use.
func RunChecks(ctx context.Context, d Deps, c Connection) []Check {
	out := make([]Check, 0, len(checkLabels))
	failed := false
	var cr Credentials
	spec := func(tags map[string]string) LaunchSpec {
		t := "t3.micro"
		if len(c.Limits.InstanceTypes) > 0 {
			t = c.Limits.InstanceTypes[0]
		}
		return LaunchSpec{Region: c.Region, Type: t, Arch: "x64", Tags: tags, DryRun: true}
	}
	for _, cl := range checkLabels {
		ck := Check{ID: cl.id, Label: cl.label, State: CheckOK}
		if failed {
			ck.State = CheckSkipped
			out = append(out, ck)
			continue
		}
		var err error
		switch cl.id {
		case CheckSession:
			cr, err = d.Creds.Session(ctx, c)
		case CheckIdentity:
			var id Identity
			if id, err = d.STS.CallerIdentity(ctx, cr, c.Region); err == nil && c.Account != "" && id.Account != c.Account {
				err = errors.New("the role belongs to another account than the stack")
			}
		case CheckRegion:
			_, err = d.EC2.Instances(ctx, cr, c.Region, c.ControllerID)
		case CheckRead:
			_, err = d.EC2.Instances(ctx, cr, c.Region, c.ControllerID)
		case CheckLaunch:
			_, err = d.EC2.Launch(ctx, cr, spec(Tags(c.ControllerID, "", KindJob, d.now())))
			err = dryRunAllowed(err)
		case CheckEnd:
			err = dryRunAllowed(d.EC2.Terminate(ctx, cr, c.Region, []string{"i-00000000000000000"}, true))
		case CheckScope:
			_, err = d.EC2.Launch(ctx, cr, spec(map[string]string{}))
			if errors.Is(err, ErrDenied) {
				err = nil
			} else if err == nil || errors.Is(err, ErrDryRunOK) {
				err = errors.New("the role would start an instance without the crsp tag")
			}
		}
		if err != nil {
			ck.State, ck.Detail = CheckFailed, explain(err)
			failed = true
		}
		out = append(out, ck)
	}
	return out
}

// dryRunAllowed turns the dry-run answer into nil (allowed) or an error (denied or broken).
func dryRunAllowed(err error) error {
	switch {
	case err == nil, errors.Is(err, ErrDryRunOK):
		return nil
	case errors.Is(err, ErrDenied):
		return errors.New("the role may not do this; the stack may be missing or still being applied")
	}
	return err
}

// explain writes an AWS error in plain words, without a credential or an account id.
func explain(err error) string { return err.Error() }

// AllOK reports whether every check is ok.
func AllOK(cs []Check) bool {
	for _, c := range cs {
		if c.State != CheckOK {
			return false
		}
	}
	return len(cs) > 0
}
