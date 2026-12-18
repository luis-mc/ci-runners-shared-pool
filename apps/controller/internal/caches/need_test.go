package caches

import (
	"reflect"
	"testing"
)

func TestKindsForByNeed(t *testing.T) {
	cases := []struct {
		name string
		n    Need
		want []string
	}{
		{"nothing", Need{}, []string{}},
		{"node", Need{Uses: []string{"actions/checkout@v4", "actions/setup-node@v4"}}, []string{KindTool}},
		{"rust", Need{Toolchains: []string{"Rust"}}, []string{KindRust, KindTool}},
		{"rust action", Need{Uses: []string{"dtolnay/rust-toolchain@stable"}}, []string{KindRust, KindTool}},
		{"actions cache", Need{Uses: []string{"actions/cache@v4"}}, []string{KindActions}},
	}
	for _, c := range cases {
		if got := KindsFor(c.n); !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: %v want %v", c.name, got, c.want)
		}
	}
	if Keeps(Need{}) || !Keeps(Need{Uses: []string{"actions/setup-go@v5"}}) {
		t.Error("Keeps")
	}
}
