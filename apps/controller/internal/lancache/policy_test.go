package lancache

import (
	"errors"
	"slices"
	"strings"
	"testing"
	"time"
)

func policyStore(t *testing.T, free *int64) (*Store, *time.Time) {
	t.Helper()
	now := time.Date(2027, 1, 1, 0, 0, 0, 0, time.UTC)
	s, err := Open(t.TempDir(), 1000, func() time.Time { return now })
	if err != nil {
		t.Fatal(err)
	}
	rule := DiskRule{Floor: 10 << 30}
	if free != nil {
		rule.Free = func() (int64, error) { return *free, nil }
	}
	s.UsePolicy(rule)
	return s, &now
}

func put(t *testing.T, s *Store, now *time.Time, name string, size int) {
	t.Helper()
	*now = now.Add(time.Minute)
	if _, err := s.Put("actions/"+name, "", strings.NewReader(strings.Repeat(name[len(name)-1:], size))); err != nil {
		t.Fatal(err)
	}
}

func names(s *Store) []string {
	var out []string
	for n := range s.Entries("") {
		out = append(out, strings.TrimPrefix(n, "actions/"))
	}
	slices.Sort(out)
	return out
}

func TestEvictionOrder(t *testing.T) {
	// A repository over half the cap loses first, although the other's entry is
	// the oldest.
	s, now := policyStore(t, nil)
	put(t, s, now, "2/a", 300)
	put(t, s, now, "1/b", 300)
	put(t, s, now, "1/c", 300)
	put(t, s, now, "1/d", 300)
	if got := names(s); !slices.Equal(got, []string{"1/c", "1/d", "2/a"}) {
		t.Fatalf("share rule: %v", got)
	}
	// An entry unused for 7 days goes before that.
	s, now = policyStore(t, nil)
	put(t, s, now, "2/a", 300)
	*now = now.Add(8 * 24 * time.Hour)
	put(t, s, now, "1/b", 300)
	put(t, s, now, "1/c", 300)
	put(t, s, now, "1/d", 300)
	if got := names(s); !slices.Equal(got, []string{"1/b", "1/c", "1/d"}) {
		t.Fatalf("idle first: %v", got)
	}
}

func TestEvictionAndTheDisk(t *testing.T) {
	free := int64(100 << 30)
	s, now := policyStore(t, &free)
	put(t, s, now, "1/a", 300)
	put(t, s, now, "1/b", 300)
	// Near the floor the store holds half its cap.
	free = 12 << 30
	if err := s.Maintain(); err != nil {
		t.Fatal(err)
	}
	if got := names(s); !slices.Equal(got, []string{"1/b"}) {
		t.Fatalf("half cap: %v", got)
	}
	free = 9 << 30
	if _, err := s.Put("actions/1/c", "", strings.NewReader("x")); !errors.Is(err, ErrDiskLow) {
		t.Fatalf("a save under the floor: %v", err)
	}
}
