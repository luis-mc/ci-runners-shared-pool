package aws_test

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"slices"
	"strings"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

const bucketName = "crsp-cache-000000000000-eu-west-1"

// cacheService is a connected service over the fake cloud. The connection is written straight into the memory store:
// the wizard has its own tests.
func cacheService(t *testing.T) (*aws.Service, *aws.FakeCloud) {
	t.Helper()
	f := &aws.FakeCloud{Controller: "c1", Account: "000000000000"}
	st := &aws.Store{Secrets: secrets.NewMemory()}
	if err := st.Save(context.Background(), aws.Connection{State: aws.Connected, Region: "eu-west-1", ControllerID: "c1", Account: "000000000000"}); err != nil {
		t.Fatal(err)
	}
	return &aws.Service{Store: st, Deps: aws.Deps{Creds: f, STS: f, EC2: f, S3: f}}, f
}

func turnOn(t *testing.T, s *aws.Service) aws.CacheView {
	t.Helper()
	v, err := s.SetCache(context.Background(), true, 20, 30)
	if err != nil {
		t.Fatal(err)
	}
	return v
}

func TestCacheIsOffByDefaultWithTheNameOfAccountAndRegion(t *testing.T) {
	s, f := cacheService(t)
	v, err := s.Cache(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if v.Enabled || v.State != aws.CacheOff || v.CapGB != 20 || v.ExpireDays != 30 || v.Bucket != bucketName {
		t.Fatalf("default: %+v", v)
	}
	if len(f.Buckets) != 0 {
		t.Fatal("reading made a bucket")
	}
}

func TestCacheNeedsAConnection(t *testing.T) {
	s := &aws.Service{Store: &aws.Store{Secrets: secrets.NewMemory()}}
	if _, err := s.Cache(context.Background()); !errors.Is(err, aws.ErrNotConnected) {
		t.Fatalf("got %v", err)
	}
	if _, err := s.SetCache(context.Background(), true, 20, 30); !errors.Is(err, aws.ErrNotConnected) {
		t.Fatalf("got %v", err)
	}
	if n, err := s.TrimCache(context.Background()); n != 0 || err != nil {
		t.Fatalf("trim: %d %v", n, err)
	}
}

func TestCacheOnMakesTagsAndSetsTheLifecycle(t *testing.T) {
	s, f := cacheService(t)
	v := turnOn(t, s)
	b := f.Buckets[bucketName]
	if b == nil || b.Region != "eu-west-1" || b.Tags[aws.TagController] != "c1" || b.ExpireDays != 30 {
		t.Fatalf("bucket: %+v", b)
	}
	if !v.Enabled || v.State != aws.CacheReady {
		t.Fatalf("view: %+v", v)
	}
	// New limits change the lifecycle and make no second bucket.
	if _, err := s.SetCache(context.Background(), true, 5, 7); err != nil {
		t.Fatal(err)
	}
	creates := 0
	for _, c := range f.Calls {
		if c == "s3-create" {
			creates++
		}
	}
	if creates != 1 || f.Buckets[bucketName].ExpireDays != 7 {
		t.Fatalf("creates %d, days %d", creates, f.Buckets[bucketName].ExpireDays)
	}
}

func TestCacheSizeByPartAcrossPages(t *testing.T) {
	s, f := cacheService(t)
	turnOn(t, s)
	f.Buckets[bucketName].Objects = []aws.S3Object{{Key: "git/a", Size: 1}, {Key: "deps/b", Size: 2}, {Key: "deps/c", Size: 3}, {Key: "build/d", Size: 4}, {Key: "git/e", Size: 5}}
	s.Deps.Now = func() time.Time { return time.Now().Add(time.Hour) } // the last listing is old
	v, err := s.Cache(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	if v.SizeBytes != 15 || v.Parts["git"] != 6 || v.Parts["deps"] != 5 || v.Parts["build"] != 4 {
		t.Fatalf("size %d %v", v.SizeBytes, v.Parts)
	}
}

func TestCacheOffDeletesTheFilesAndTheBucket(t *testing.T) {
	s, f := cacheService(t)
	turnOn(t, s)
	f.Buckets[bucketName].Objects = []aws.S3Object{{Key: "git/a", Size: 1}, {Key: "git/b", Size: 1}, {Key: "git/c", Size: 1}}
	v, err := s.SetCache(context.Background(), false, 20, 30)
	if err != nil {
		t.Fatal(err)
	}
	if _, there := f.Buckets[bucketName]; there || v.Enabled || v.State != aws.CacheOff || v.SizeBytes != 0 {
		t.Fatalf("view %+v, buckets %v", v, f.Buckets)
	}
}

func TestCacheLeavesABucketItDidNotMake(t *testing.T) {
	for _, tags := range []map[string]string{{}, {aws.TagController: "other"}} {
		s, f := cacheService(t)
		f.Buckets = map[string]*aws.FakeBucket{bucketName: {Tags: tags, Objects: []aws.S3Object{{Key: "x", Size: 1}}}}
		if _, err := s.SetCache(context.Background(), true, 20, 30); !errors.Is(err, aws.ErrBucketNotOur) {
			t.Fatalf("on: %v", err)
		}
		if _, err := s.SetCache(context.Background(), false, 20, 30); err != nil {
			t.Fatalf("off: %v", err)
		}
		if len(f.Buckets[bucketName].Objects) != 1 {
			t.Fatal("crsp touched a bucket it did not make")
		}
	}
}

func TestCacheWithoutTheS3PermissionStaysOff(t *testing.T) {
	s, f := cacheService(t)
	f.S3Err = aws.ErrDenied
	if _, err := s.SetCache(context.Background(), true, 20, 30); !errors.Is(err, aws.ErrCacheDenied) {
		t.Fatalf("got %v", err)
	}
	f.S3Err = nil
	if v, err := s.Cache(context.Background()); err != nil || v.Enabled || v.State != aws.CacheOff {
		t.Fatalf("view %+v %v", v, err)
	}
}

func TestCacheRefusesBadLimits(t *testing.T) {
	s, _ := cacheService(t)
	for _, l := range [][2]int{{0, 30}, {20, 0}, {1001, 30}, {20, 366}} {
		if _, err := s.SetCache(context.Background(), true, l[0], l[1]); !errors.Is(err, aws.ErrCacheLimits) {
			t.Errorf("%v: %v", l, err)
		}
	}
}

func TestEmptyCacheKeepsTheBucket(t *testing.T) {
	s, f := cacheService(t)
	if _, err := s.EmptyCache(context.Background()); !errors.Is(err, aws.ErrCacheOff) {
		t.Fatalf("got %v", err)
	}
	turnOn(t, s)
	f.Buckets[bucketName].Objects = []aws.S3Object{{Key: "git/a", Size: 1}}
	v, err := s.EmptyCache(context.Background())
	if err != nil || v.SizeBytes != 0 || f.Buckets[bucketName] == nil || len(f.Buckets[bucketName].Objects) != 0 {
		t.Fatalf("view %+v %v", v, err)
	}
}

func TestTrimCacheDeletesTheOldestOverTheSizeLimit(t *testing.T) {
	s, f := cacheService(t)
	if _, err := s.SetCache(context.Background(), true, 1, 30); err != nil {
		t.Fatal(err)
	}
	day := func(n int) time.Time { return time.Date(2027, 1, n, 0, 0, 0, 0, time.UTC) }
	const half = 500_000_000
	f.Buckets[bucketName].Objects = []aws.S3Object{{Key: "new", Size: half, Modified: day(3)}, {Key: "old", Size: half, Modified: day(1)}, {Key: "mid", Size: half, Modified: day(2)}}
	n, err := s.TrimCache(context.Background())
	if err != nil || n != 1 {
		t.Fatalf("trimmed %d %v", n, err)
	}
	var left []string
	for _, o := range f.Buckets[bucketName].Objects {
		left = append(left, o.Key)
	}
	if !slices.Equal(left, []string{"new", "mid"}) {
		t.Fatalf("left %v", left)
	}
}

func TestStackRoleUsesOnlyTheCacheBucket(t *testing.T) {
	a, err := aws.NewAuthority("c1", time.Now())
	if err != nil {
		t.Fatal(err)
	}
	body := aws.RenderStack("t", "c1", "eu-west-1", aws.DefaultLimits(), a.CACertPEM).Body
	for _, line := range strings.Split(body, "\n") {
		if strings.Contains(line, ":s3:::") && !strings.Contains(line, ":s3:::crsp-cache-${AWS::AccountId}-${Region}") {
			t.Errorf("another bucket: %s", line)
		}
	}
	for _, want := range []string{"s3:CreateBucket", "s3:DeleteBucket", "s3:PutBucketTagging", "s3:PutLifecycleConfiguration", "s3:DeleteObject"} {
		if !strings.Contains(body, want) {
			t.Errorf("stack misses %s", want)
		}
	}
}

// The real adapter against a local server: the requests S3 expects, and its error answers.
func TestS3RequestsAreSigned(t *testing.T) {
	var seen []string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		seen = append(seen, r.Method+" "+r.URL.RequestURI())
		auth := r.Header.Get("Authorization")
		if !strings.Contains(auth, "/eu-west-1/s3/aws4_request") || !strings.Contains(auth, "x-amz-content-sha256") {
			t.Errorf("signature: %s", auth)
		}
		if len(body) > 0 && (r.Header.Get("Content-MD5") == "" || !strings.Contains(auth, "content-md5")) {
			t.Errorf("no Content-MD5 on %s", r.URL)
		}
		switch {
		case r.URL.Query().Has("tagging") && r.Method == http.MethodGet:
			w.WriteHeader(http.StatusNotFound)
			_, _ = fmt.Fprint(w, `<Error><Code>NoSuchTagSet</Code></Error>`)
		case r.URL.Query().Has("list-type"):
			_, _ = fmt.Fprint(w, `<ListBucketResult><Contents><Key>git/a b</Key><Size>7</Size><LastModified>2027-01-01T00:00:00Z</LastModified></Contents><NextContinuationToken>t +1</NextContinuationToken></ListBucketResult>`)
		case r.URL.Query().Has("delete"):
			_, _ = fmt.Fprint(w, `<DeleteResult></DeleteResult>`)
		case r.Method == http.MethodDelete:
			w.WriteHeader(http.StatusForbidden)
			_, _ = fmt.Fprint(w, `<Error><Code>AccessDenied</Code><Message>no</Message></Error>`)
		}
	}))
	defer srv.Close()
	h := &aws.HTTPCloud{Endpoint: func(_, _ string) string { return srv.URL + "/" }}
	ctx, cr := context.Background(), aws.Credentials{AccessKeyID: "k", SecretAccessKey: "s", SessionToken: "t"}
	if tags, err := h.BucketTags(ctx, cr, "eu-west-1", "b"); err != nil || len(tags) != 0 {
		t.Fatalf("tags %v %v", tags, err)
	}
	for _, err := range []error{
		h.CreateBucket(ctx, cr, "eu-west-1", "b"),
		h.TagBucket(ctx, cr, "eu-west-1", "b", map[string]string{"k": "v"}),
		h.SetLifecycle(ctx, cr, "eu-west-1", "b", 30),
		h.DeleteObjects(ctx, cr, "eu-west-1", "b", []string{"git/a"}),
	} {
		if err != nil {
			t.Fatal(err)
		}
	}
	objs, next, err := h.ListObjects(ctx, cr, "eu-west-1", "b", "")
	if err != nil || len(objs) != 1 || objs[0].Size != 7 || next != "t +1" {
		t.Fatalf("list %v %q %v", objs, next, err)
	}
	if _, _, err := h.ListObjects(ctx, cr, "eu-west-1", "b", next); err != nil {
		t.Fatal(err)
	}
	if err := h.DeleteBucket(ctx, cr, "eu-west-1", "b"); !errors.Is(err, aws.ErrDenied) {
		t.Fatalf("delete bucket: %v", err)
	}
	want := []string{"GET /b?tagging=", "PUT /b", "PUT /b?tagging=", "PUT /b?lifecycle=", "POST /b?delete=", "GET /b?list-type=2",
		"GET /b?continuation-token=t%20%2B1&list-type=2", "DELETE /b"}
	if !slices.Equal(seen, want) {
		t.Fatalf("requests %q", seen)
	}
}
