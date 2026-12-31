package main

import (
	"context"
	"reflect"
	"testing"
)

// CRSP860: the demand loop's extra packages are the owner's list plus the tool
// packages the scan found, one sorted list; no scan result leaves the owner's list.
func TestDemandExtraPackagesJoinToolPackages(t *testing.T) {
	ctx := context.Background()
	e := demandEnv{tools: func(_ context.Context, id int64) []string {
		if id == 7 {
			return []string{"rpm", "gnupg"}
		}
		return nil
	}}
	if got := e.extraPackages(ctx, 7, []string{"jq", "rpm"}); !reflect.DeepEqual(got, []string{"gnupg", "jq", "rpm"}) {
		t.Fatalf("%v", got)
	}
	if got := e.extraPackages(ctx, 8, []string{"jq"}); !reflect.DeepEqual(got, []string{"jq"}) {
		t.Fatalf("%v", got)
	}
	if got := (demandEnv{}).extraPackages(ctx, 7, nil); got != nil {
		t.Fatalf("%v", got)
	}
}
