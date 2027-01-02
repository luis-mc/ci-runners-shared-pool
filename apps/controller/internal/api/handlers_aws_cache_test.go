package api

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

func TestAwsCacheRoutes(t *testing.T) {
	f := &aws.FakeCloud{Controller: "c1", Account: "000000000000"}
	st := &aws.Store{Secrets: secrets.NewMemory()}
	svc := &aws.Service{Store: st, Deps: aws.Deps{Creds: f, STS: f, EC2: f, S3: f}}
	s := &server{opts: Options{Aws: svc}}
	ctx := context.Background()

	got, err := s.GetAwsCache(ctx, gen.GetAwsCacheRequestObject{})
	if r, ok := got.(gen.GetAwsCachedefaultJSONResponse); err != nil || !ok || r.StatusCode != http.StatusNotFound {
		t.Fatalf("not connected: %#v %v", got, err)
	}
	if err := st.Save(ctx, aws.Connection{State: aws.Connected, Region: "eu-west-1", ControllerID: "c1", Account: "000000000000"}); err != nil {
		t.Fatal(err)
	}
	set := func(enabled bool) gen.SetAwsCacheResponseObject {
		res, err := s.SetAwsCache(ctx, gen.SetAwsCacheRequestObject{Body: &gen.AwsCacheRequest{Enabled: enabled, CapGb: 20, ExpireDays: 30}})
		if err != nil {
			t.Fatal(err)
		}
		return res
	}
	on, ok := set(true).(gen.SetAwsCache200JSONResponse)
	if !ok || !on.Enabled || on.Bucket != "crsp-cache-000000000000-eu-west-1" || len(on.Parts) != 3 {
		t.Fatalf("on: %#v", on)
	}
	if res, _ := s.EmptyAwsCache(ctx, gen.EmptyAwsCacheRequestObject{}); res == nil {
		t.Fatal("no answer to empty")
	} else if _, ok := res.(gen.EmptyAwsCache200JSONResponse); !ok {
		t.Fatalf("empty: %#v", res)
	}
	if off, ok := set(false).(gen.SetAwsCache200JSONResponse); !ok || off.Enabled || len(f.Buckets) != 0 {
		t.Fatalf("off: %#v %v", off, f.Buckets)
	}
	f.S3Err = aws.ErrDenied
	denied, ok := set(true).(gen.SetAwsCachedefaultJSONResponse)
	if !ok || denied.StatusCode != http.StatusConflict || !strings.Contains(denied.Body.Error.Message, "may not use S3") {
		t.Fatalf("denied: %#v", denied)
	}
}
