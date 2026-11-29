package jobsdata

import (
	"context"
	"reflect"
	"testing"
	"time"
)

func TestSplitName(t *testing.T) {
	cases := []struct {
		in     string
		typ    string
		matrix []string
	}{
		{"build", "build", nil},
		{"test (ubuntu, 22)", "test", []string{"ubuntu", "22"}},
		{"test (a)", "test", []string{"a"}},
		{"  lint  ", "lint", nil},
		{"(odd)", "(odd)", nil},
	}
	for _, c := range cases {
		typ, m := SplitName(c.in)
		if typ != c.typ || !reflect.DeepEqual(m, c.matrix) {
			t.Errorf("SplitName(%q) = %q %v, want %q %v", c.in, typ, m, c.typ, c.matrix)
		}
	}
}

func TestTaskFromBranch(t *testing.T) {
	cases := map[string]string{
		"OPS34-jobs-section": "OPS34",
		"RES15-jobs-section": "RES15",
		"main":               "",
		"feature-x":          "",
		"fix-1":              "",
		"A1-x":               "A1",
	}
	for in, want := range cases {
		if got := TaskFromBranch(in); got != want {
			t.Errorf("TaskFromBranch(%q) = %q, want %q", in, got, want)
		}
	}
}

type wrapStore struct{ Store }

func (w wrapStore) Unwrap() Store { return w.Store }

type timelineOnly struct{ Store }

func (timelineOnly) FinishedBetween(context.Context, time.Time, time.Time, int) ([]Job, error) {
	return nil, nil
}
func (timelineOnly) AnyFinishedBetween(context.Context, time.Time, time.Time, string) (bool, error) {
	return false, nil
}

// CRSP410: a wrapper that embeds the Store interface hides the optional readers of the store under it; As finds them.
func TestAsFindsOptionalReadersThroughWrappers(t *testing.T) {
	inner := timelineOnly{}
	if _, ok := any(wrapStore{inner}).(TimelineReader); ok {
		t.Fatal("the wrapper alone is not a TimelineReader: that is the bug As works around")
	}
	for name, s := range map[string]Store{"direct": inner, "wrapped": wrapStore{inner}, "wrapped twice": wrapStore{wrapStore{inner}}} {
		if _, ok := As[TimelineReader](s); !ok {
			t.Errorf("%s: As did not find the TimelineReader", name)
		}
	}
	if _, ok := As[BatchReader](wrapStore{inner}); ok {
		t.Error("As found a BatchReader that no store in the chain has")
	}
	if _, ok := As[TimelineReader](nil); ok {
		t.Error("As found a reader on a nil store")
	}
}
