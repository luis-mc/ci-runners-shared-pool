package aws

import (
	"context"
	"errors"
	"fmt"
	"strconv"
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

	// The fake S3: buckets with their tags, files and lifecycle days. S3Err is answered by every S3 call.
	S3Err   error
	Buckets map[string]*FakeBucket
}

// FakeBucket is one bucket of the fake S3.
type FakeBucket struct {
	Region     string
	Tags       map[string]string
	ExpireDays int
	Objects    []S3Object
}

var (
	_ CredentialSource = (*FakeCloud)(nil)
	_ STS              = (*FakeCloud)(nil)
	_ EC2              = (*FakeCloud)(nil)
	_ S3               = (*FakeCloud)(nil)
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

func (f *FakeCloud) bucket(op, name string) (*FakeBucket, error) {
	f.note(op)
	if f.S3Err != nil {
		return nil, f.S3Err
	}
	if b := f.Buckets[name]; b != nil {
		return b, nil
	}
	return nil, ErrNoBucket
}

// BucketTags reads the tags of a fake bucket.
func (f *FakeCloud) BucketTags(_ context.Context, _ Credentials, _, name string) (map[string]string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-tags", name)
	if err != nil {
		return nil, err
	}
	return b.Tags, nil
}

// CreateBucket makes a fake bucket.
func (f *FakeCloud) CreateBucket(_ context.Context, _ Credentials, region, name string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	f.note("s3-create")
	if f.S3Err != nil {
		return f.S3Err
	}
	if f.Buckets == nil {
		f.Buckets = map[string]*FakeBucket{}
	}
	f.Buckets[name] = &FakeBucket{Region: region, Tags: map[string]string{}}
	return nil
}

// TagBucket sets the tags of a fake bucket.
func (f *FakeCloud) TagBucket(_ context.Context, _ Credentials, _, name string, tags map[string]string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-tag", name)
	if err == nil {
		b.Tags = tags
	}
	return err
}

// SetLifecycle keeps the days.
func (f *FakeCloud) SetLifecycle(_ context.Context, _ Credentials, _, name string, days int) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-lifecycle", name)
	if err == nil {
		b.ExpireDays = days
	}
	return err
}

// ListObjects answers two files a page, so a test sees paging.
func (f *FakeCloud) ListObjects(_ context.Context, _ Credentials, _, name, token string) ([]S3Object, string, error) {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-list", name)
	if err != nil {
		return nil, "", err
	}
	from, _ := strconv.Atoi(token)
	to := min(from+2, len(b.Objects))
	next := ""
	if to < len(b.Objects) {
		next = strconv.Itoa(to)
	}
	return append([]S3Object(nil), b.Objects[from:to]...), next, nil
}

// DeleteObjects removes files of a fake bucket.
func (f *FakeCloud) DeleteObjects(_ context.Context, _ Credentials, _, name string, keys []string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-delete-files", name)
	if err != nil {
		return err
	}
	gone := map[string]bool{}
	for _, k := range keys {
		gone[k] = true
	}
	// A new slice: a listing in progress keeps its own.
	var kept []S3Object
	for _, o := range b.Objects {
		if !gone[o.Key] {
			kept = append(kept, o)
		}
	}
	b.Objects = kept
	return nil
}

// DeleteBucket deletes an empty fake bucket, as S3 does.
func (f *FakeCloud) DeleteBucket(_ context.Context, _ Credentials, _, name string) error {
	f.mu.Lock()
	defer f.mu.Unlock()
	b, err := f.bucket("s3-delete-bucket", name)
	if err != nil {
		return err
	}
	if len(b.Objects) > 0 {
		return errors.New("the bucket is not empty")
	}
	delete(f.Buckets, name)
	return nil
}
