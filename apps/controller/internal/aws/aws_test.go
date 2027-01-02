package aws_test

import (
	"context"
	"errors"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

var t0 = time.Date(2027, 1, 1, 10, 0, 0, 0, time.UTC)

type env struct {
	svc  *aws.Service
	fake *aws.FakeCloud
	sec  *secrets.Memory
	now  *time.Time
}

func newEnv(t *testing.T) *env {
	t.Helper()
	now := t0
	f := &aws.FakeCloud{Controller: "ctl1", Account: "acct-fake", Now: func() time.Time { return now }}
	sec := secrets.NewMemory()
	return &env{fake: f, sec: sec, now: &now, svc: &aws.Service{
		Store: &aws.Store{Secrets: sec}, ControllerID: "ctl1", Version: "0.0.0-test",
		Deps: aws.Deps{Creds: f, STS: f, EC2: f, Now: func() time.Time { return now }},
	}}
}

func (e *env) connString(c aws.Connection) string {
	return aws.ConnString{Account: "acct-fake", Region: c.Region, Role: "arn:fake:role", Anchor: "arn:fake:anchor", Profile: "arn:fake:profile", Controller: "ctl1", CA: c.CAHash}.String()
}

func (e *env) connect(t *testing.T) aws.Connection {
	t.Helper()
	ctx := context.Background()
	c, _, err := e.svc.Begin(ctx, "eu-west-1", aws.Limits{})
	if err != nil {
		t.Fatal(err)
	}
	c, err = e.svc.Complete(ctx, e.connString(c))
	if err != nil {
		t.Fatal(err)
	}
	return c
}

func TestStartsNotConnected(t *testing.T) {
	e := newEnv(t)
	c, err := e.svc.Status(context.Background())
	if err != nil || c.State != aws.NotConnected {
		t.Fatalf("got %v %v", c.State, err)
	}
}

func TestBeginKeepsKeysInStoreAndWritesAStackFileWithoutSecrets(t *testing.T) { // R5.11, R5.14
	e := newEnv(t)
	c, sf, err := e.svc.Begin(context.Background(), "eu-west-1", aws.Limits{MonthlyUSD: 30, InstanceTypes: []string{"c7a.large"}})
	if err != nil {
		t.Fatal(err)
	}
	if c.State != aws.Connecting || c.CAHash == "" {
		t.Fatalf("connection %+v", c)
	}
	if len(sf.Body) >= aws.MaxStackBytes {
		t.Fatalf("stack file is %d bytes", len(sf.Body))
	}
	for _, want := range []string{"crsp-controller=ctl1", "eu-west-1", "c7a.large", "Default: 30", "ca=" + c.CAHash, "BEGIN CERTIFICATE"} {
		if !strings.Contains(sf.Body, want) {
			t.Errorf("stack file misses %q", want)
		}
	}
	a, err := e.svc.Store.Authority(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(sf.Body, "PRIVATE KEY") || strings.Contains(sf.Body, strings.TrimSpace(strings.Split(string(a.LeafKeyPEM), "\n")[1])) {
		t.Error("the stack file holds a private key")
	}
	if strings.Contains(sf.Body, "{{") {
		t.Error("a placeholder is left in the stack file")
	}
	if !strings.Contains(sf.OpenURL, "region=eu-west-1") {
		t.Errorf("open url %q", sf.OpenURL)
	}
	if sf.Name != "crsp-aws-ctl1.yaml" {
		t.Errorf("name %q", sf.Name)
	}
}

func TestBeginRefusesABadRegionAndAConnectedAccount(t *testing.T) {
	e := newEnv(t)
	if _, _, err := e.svc.Begin(context.Background(), "Europe; drop", aws.Limits{}); err == nil {
		t.Fatal("a bad region was accepted")
	}
	e.connect(t)
	if _, _, err := e.svc.Begin(context.Background(), "eu-west-1", aws.Limits{}); !errors.Is(err, aws.ErrAlreadyConnected) {
		t.Fatalf("got %v", err)
	}
}

func TestCompleteRunsSevenChecksAndConnects(t *testing.T) { // R5.30
	e := newEnv(t)
	c := e.connect(t)
	if c.State != aws.Connected || len(c.Checks) != 7 || !aws.AllOK(c.Checks) {
		t.Fatalf("state %v checks %+v", c.State, c.Checks)
	}
	for _, in := range mustInstances(t, e) {
		t.Errorf("a check started an instance: %+v", in)
	}
}

func mustInstances(t *testing.T, e *env) []aws.Instance {
	t.Helper()
	out, err := e.fake.Instances(context.Background(), aws.Credentials{}, "eu-west-1", "ctl1")
	if err != nil {
		t.Fatal(err)
	}
	return out
}

func TestCompleteRefusesAnotherControllersString(t *testing.T) { // R5.13
	e := newEnv(t)
	c, _, _ := e.svc.Begin(context.Background(), "eu-west-1", aws.Limits{})
	bad := aws.ConnString{Account: "a", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "other", CA: c.CAHash}.String()
	if _, err := e.svc.Complete(context.Background(), bad); !errors.Is(err, aws.ErrBadConnectionString) {
		t.Fatalf("other controller: %v", err)
	}
	bad = aws.ConnString{Account: "a", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "ctl1", CA: "deadbeef"}.String()
	if _, err := e.svc.Complete(context.Background(), bad); !errors.Is(err, aws.ErrBadConnectionString) {
		t.Fatalf("other CA: %v", err)
	}
	for _, s := range []string{"", "v=2;a=b", "garbage", "v=1;account=a"} {
		if _, err := e.svc.Complete(context.Background(), s); !errors.Is(err, aws.ErrBadConnectionString) {
			t.Errorf("%q: %v", s, err)
		}
	}
	if got, _ := e.svc.Status(context.Background()); got.State != aws.Connecting {
		t.Errorf("a refused string changed the state to %v", got.State)
	}
}

func TestChecksFailInPlainWordsAndSkipTheRest(t *testing.T) {
	cases := []struct {
		name  string
		setup func(f *aws.FakeCloud)
		fail  string
	}{
		{"no session", func(f *aws.FakeCloud) { f.SessionErr = errors.New("certificate refused") }, aws.CheckSession},
		{"other account", func(f *aws.FakeCloud) { f.Account = "someone-else" }, aws.CheckIdentity},
		{"cannot read", func(f *aws.FakeCloud) { f.ReadErr = errors.New("access denied") }, aws.CheckRegion},
		{"stack missing", func(f *aws.FakeCloud) { f.DenyAll = true }, aws.CheckLaunch},
		{"role too wide", func(f *aws.FakeCloud) { f.Unscoped = true }, aws.CheckScope},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			e := newEnv(t)
			c, _, _ := e.svc.Begin(context.Background(), "eu-west-1", aws.Limits{})
			cs := aws.ConnString{Account: "acct-fake", Region: "eu-west-1", Role: "r", Anchor: "a", Profile: "p", Controller: "ctl1", CA: c.CAHash}.String()
			if tc.name == "other account" {
				e.fake.Account = "someone-else"
			} else {
				tc.setup(e.fake)
			}
			got, err := e.svc.Complete(context.Background(), cs)
			if err != nil {
				t.Fatal(err)
			}
			if got.State != aws.Failed || got.Reason == "" {
				t.Fatalf("state %v reason %q", got.State, got.Reason)
			}
			seenFail := false
			for _, ck := range got.Checks {
				if seenFail && ck.State != aws.CheckSkipped {
					t.Errorf("%s ran after a failure", ck.ID)
				}
				if ck.State == aws.CheckFailed {
					seenFail = true
					if ck.ID != tc.fail || ck.Detail == "" {
						t.Errorf("failed check %s detail %q, want %s", ck.ID, ck.Detail, tc.fail)
					}
				}
			}
			if !seenFail {
				t.Error("no check failed")
			}
		})
	}
}

func TestTestAgainAfterTheStackIsApplied(t *testing.T) {
	e := newEnv(t)
	c, _, _ := e.svc.Begin(context.Background(), "eu-west-1", aws.Limits{})
	cs := e.connString(c)
	e.fake.DenyAll = true
	if got, _ := e.svc.Complete(context.Background(), cs); got.State != aws.Failed {
		t.Fatalf("state %v", got.State)
	}
	e.fake.DenyAll = false
	got, err := e.svc.Complete(context.Background(), cs)
	if err != nil || got.State != aws.Connected {
		t.Fatalf("%v %v", got.State, err)
	}
}

func TestStatusReadsExpiringAfterADayWithoutACheck(t *testing.T) {
	e := newEnv(t)
	e.connect(t)
	*e.now = t0.Add(25 * time.Hour)
	if c, _ := e.svc.Status(context.Background()); c.State != aws.Expiring {
		t.Fatalf("state %v", c.State)
	}
	if c, err := e.svc.Recheck(context.Background()); err != nil || c.State != aws.Connected {
		t.Fatalf("%v %v", c.State, err)
	}
}

func TestDisconnectEndsTaggedInstancesAndDeletesKeys(t *testing.T) { // R5.70
	e := newEnv(t)
	e.connect(t)
	e.fake.Add(aws.Instance{ID: "i-1", State: "running", Tags: aws.Tags("ctl1", "", aws.KindJob, time.Time{})})
	c, err := e.svc.Disconnect(context.Background())
	if err != nil || c.State != aws.NotConnected {
		t.Fatalf("%v %v", c.State, err)
	}
	if e.fake.State("i-1") != "terminated" {
		t.Error("the tagged instance was not ended")
	}
	if len(e.sec.Keys()) != 0 {
		t.Errorf("keys left in the store: %v", e.sec.Keys())
	}
	if _, err := e.svc.Disconnect(context.Background()); !errors.Is(err, aws.ErrNotConnected) {
		t.Errorf("second disconnect: %v", err)
	}
}

func TestSweepEndsUnknownAndPastTimeOnly(t *testing.T) { // R5.53
	e := newEnv(t)
	e.connect(t)
	future, past := t0.Add(time.Hour), t0.Add(-time.Minute)
	e.fake.Add(aws.Instance{ID: "i-known", State: "running", Tags: aws.Tags("ctl1", "", aws.KindJob, future)})
	e.fake.Add(aws.Instance{ID: "i-unknown", State: "running", Tags: aws.Tags("ctl1", "", aws.KindJob, future)})
	e.fake.Add(aws.Instance{ID: "i-late", State: "running", Tags: aws.Tags("ctl1", "", aws.KindJob, past)})
	e.fake.Add(aws.Instance{ID: "i-cloud", State: "running", Tags: aws.Tags("ctl1", "m1", aws.KindCloud, time.Time{})})
	e.fake.Add(aws.Instance{ID: "i-other", State: "running", Tags: aws.Tags("other-controller", "", aws.KindJob, past)})
	e.svc.Live = func(id string) bool { return id == "i-known" || id == "i-late" || id == "i-cloud" }
	ended, err := e.svc.SweepOnce(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if strings.Join(sortStrings(ended), ",") != "i-late,i-unknown" {
		t.Fatalf("ended %v", ended)
	}
	for id, want := range map[string]string{"i-known": "running", "i-cloud": "running", "i-other": "running", "i-late": "terminated"} {
		if got := e.fake.State(id); got != want {
			t.Errorf("%s is %q, want %q", id, got, want)
		}
	}
}

func sortStrings(s []string) []string {
	for i := range s {
		for j := i + 1; j < len(s); j++ {
			if s[j] < s[i] {
				s[i], s[j] = s[j], s[i]
			}
		}
	}
	return s
}

func TestSweepDoesNothingWhenNotConnected(t *testing.T) {
	e := newEnv(t)
	if ended, err := e.svc.SweepOnce(context.Background()); err != nil || ended != nil {
		t.Fatalf("%v %v", ended, err)
	}
	if len(e.fake.Calls) != 0 {
		t.Errorf("AWS was called: %v", e.fake.Calls)
	}
}

func TestCachedSourceRefreshesFiveMinutesBeforeExpiry(t *testing.T) { // R5.10
	f := &aws.FakeCloud{Now: func() time.Time { return t0 }}
	now := t0
	src := &aws.CachedSource{Inner: f, Now: func() time.Time { return now }}
	ctx := context.Background()
	for i := 0; i < 3; i++ {
		if _, err := src.Session(ctx, aws.Connection{}); err != nil {
			t.Fatal(err)
		}
	}
	if n := count(f.Calls, "session"); n != 1 {
		t.Fatalf("%d fetches while fresh", n)
	}
	now = t0.Add(54 * time.Minute)
	_, _ = src.Session(ctx, aws.Connection{})
	if n := count(f.Calls, "session"); n != 1 {
		t.Fatalf("%d fetches at 54 minutes", n)
	}
	now = t0.Add(56 * time.Minute)
	_, _ = src.Session(ctx, aws.Connection{})
	if n := count(f.Calls, "session"); n != 2 {
		t.Fatalf("%d fetches at 56 minutes", n)
	}
	src.Forget()
	_, _ = src.Session(ctx, aws.Connection{})
	if n := count(f.Calls, "session"); n != 3 {
		t.Fatalf("%d fetches after Forget", n)
	}
}

func count(s []string, v string) int {
	n := 0
	for _, x := range s {
		if x == v {
			n++
		}
	}
	return n
}

func TestAuthorityFields(t *testing.T) { // R5.11
	a, err := aws.NewAuthority("ctl1", t0)
	if err != nil {
		t.Fatal(err)
	}
	if aws.CAHash(a.CACertPEM) == "" || len(aws.CAHash(a.CACertPEM)) != 64 {
		t.Error("CA hash")
	}
	b, err := aws.NewAuthority("ctl1", t0)
	if err != nil {
		t.Fatal(err)
	}
	if aws.CAHash(a.CACertPEM) == aws.CAHash(b.CACertPEM) {
		t.Error("two authorities are the same")
	}
}

func TestTagsAndEndsAt(t *testing.T) {
	tags := aws.Tags("c", "m", aws.KindCloud, t0)
	if tags[aws.TagController] != "c" || tags[aws.TagMachine] != "m" || tags[aws.TagKind] != aws.KindCloud {
		t.Fatalf("%v", tags)
	}
	if got, ok := aws.EndsAt(tags); !ok || !got.Equal(t0) {
		t.Errorf("ends at %v %v", got, ok)
	}
	if _, ok := aws.EndsAt(aws.Tags("c", "", aws.KindJob, time.Time{})); ok {
		t.Error("a zero end time was kept")
	}
}

func TestNoSecretLeavesTheStoreInTheStatus(t *testing.T) { // R6.1
	e := newEnv(t)
	c := e.connect(t)
	a, _ := e.svc.Store.Authority(context.Background())
	doc := aws.ConnString{Account: c.Account}.String() + c.Reason + c.Region
	for _, key := range [][]byte{a.CAKeyPEM, a.LeafKeyPEM} {
		if strings.Contains(doc, string(key)) {
			t.Error("a key is in the status")
		}
	}
}
