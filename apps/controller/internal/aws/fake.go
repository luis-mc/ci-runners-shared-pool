package aws

import (
	"context"
	"errors"
	"fmt"
	"sync"
	"time"
)

// FakeCloud stands in for AWS in every test (CRSP881): it is the CredentialSource, the STS and the EC2 at once, keeps
// its instances in memory, and makes no network call. It applies the same rule as the stack's policy: a launch or an
// end is allowed only for the tag crsp-controller=<Controller>.
type FakeCloud struct {
	Controller string
	Account    string
	Now        func() time.Time
	// Faults: a non-nil error is returned by that call.
	SessionErr, IdentityErr, ReadErr error
	// DenyAll makes every dry run answer ErrDenied (the stack is missing or not applied yet).
	DenyAll bool
	// Unscoped makes the fake allow a launch without the tag (a role that is too wide).
	Unscoped bool

	mu    sync.Mutex
	Calls []string
	// LastLaunch is the spec of the newest launch, for a test that reads the user data.
	LastLaunch LaunchSpec
	instances  map[string]Instance
	seq        int
}

var (
	_ CredentialSource = (*FakeCloud)(nil)
	_ STS              = (*FakeCloud)(nil)
	_ EC2              = (*FakeCloud)(nil)
)

func (f *FakeCloud) now() time.Time {
	if f.Now != nil {
		return f.Now()
	}
	return time.Now()
}

func (f *FakeCloud) note(s string) { f.Calls = append(f.Calls, s) }

// Session gives a session that lasts one hour.
func (f *FakeCloud) Session(_ context.Context, _ Connection) (Credentials, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("session")
	if f.SessionErr != nil {
		return Credentials{}, f.SessionErr
	}
	return Credentials{AccessKeyID: "fake-key", SecretAccessKey: "fake-secret", SessionToken: "fake-token", Expires: f.now().Add(time.Hour)}, nil
}

// CallerIdentity answers the fake account.
func (f *FakeCloud) CallerIdentity(_ context.Context, _ Credentials, _ string) (Identity, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("identity")
	if f.IdentityErr != nil {
		return Identity{}, f.IdentityErr
	}
	return Identity{Account: f.Account, ARN: "arn:fake:sts::" + f.Account + ":assumed-role/crsp"}, nil
}

// Instances lists the fake instances that carry the controller tag.
func (f *FakeCloud) Instances(_ context.Context, _ Credentials, _, controllerID string) ([]Instance, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("instances")
	if f.ReadErr != nil {
		return nil, f.ReadErr
	}
	var out []Instance
	for _, in := range f.instances {
		if in.Tags[TagController] == controllerID {
			out = append(out, in)
		}
	}
	return out, nil
}

func (f *FakeCloud) allowed(tags map[string]string) bool {
	if f.DenyAll {
		return false
	}
	return f.Unscoped || tags[TagController] == f.Controller
}

// Launch starts a fake instance, or answers the dry-run result.
func (f *FakeCloud) Launch(_ context.Context, _ Credentials, spec LaunchSpec) (Instance, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("launch")
	if !f.allowed(spec.Tags) {
		return Instance{}, ErrDenied
	}
	if spec.DryRun {
		return Instance{}, ErrDryRunOK
	}
	f.seq++
	f.LastLaunch = spec
	in := Instance{ID: fmt.Sprintf("i-fake%04d", f.seq), Type: spec.Type, State: "running", Tags: spec.Tags, Started: f.now()}
	if f.instances == nil {
		f.instances = map[string]Instance{}
	}
	f.instances[in.ID] = in
	return in, nil
}

// Terminate ends fake instances that carry the tag; a dry run only answers.
func (f *FakeCloud) Terminate(_ context.Context, _ Credentials, _ string, ids []string, dryRun bool) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("terminate")
	if f.DenyAll {
		return ErrDenied
	}
	if dryRun {
		return ErrDryRunOK
	}
	for _, id := range ids {
		in, ok := f.instances[id]
		if !ok {
			return errors.New("no such instance " + id)
		}
		if in.Tags[TagController] != f.Controller {
			return ErrDenied
		}
		in.State = "terminated"
		f.instances[id] = in
	}
	return nil
}

// Add puts an instance straight into the fake (a leftover, an instance of a test).
func (f *FakeCloud) Add(in Instance) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.instances == nil {
		f.instances = map[string]Instance{}
	}
	f.instances[in.ID] = in
}

// State returns the state of one fake instance ("" when unknown).
func (f *FakeCloud) State(id string) string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.instances[id].State
}

// LatestImage answers a fixed fake image id per architecture.
func (f *FakeCloud) LatestImage(_ context.Context, _ Credentials, _, arch string) (string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("image")
	if f.DenyAll {
		return "", ErrDenied
	}
	return "ami-fake-" + arch, nil
}
