package toolmap

import (
	"reflect"
	"testing"
)

// TestEveryToolOnce: one table row per tool of tools.json, the packages it maps to.
func TestEveryTool(t *testing.T) {
	cases := []struct {
		tool string
		want []string
	}{
		{"rpmbuild", []string{"rpm"}},
		{"rpm2archive", []string{"rpm"}},
		{"rpmsign", []string{"rpm"}},
		{"rpmspec", []string{"rpm"}},
		{"rpm", []string{"rpm"}},
		{"gpg", []string{"gnupg"}},
		{"gpgv", []string{"gnupg"}},
		{"shellcheck", []string{"shellcheck"}},
		{"setfacl", []string{"acl"}},
		{"getfacl", []string{"acl"}},
		{"checkmodule", []string{"checkpolicy"}},
		{"semodule_package", []string{"semodule-utils"}},
		{"semodule", []string{"policycoreutils"}},
		{"restorecon", []string{"policycoreutils"}},
	}
	if len(cases) != len(Tools()) {
		t.Fatalf("table has %d tools, test has %d rows", len(Tools()), len(cases))
	}
	for _, c := range cases {
		got, ok := PackagesOf(c.tool)
		if !ok || !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %v %v, want %v", c.tool, got, ok, c.want)
		}
		hits := Detect("run: " + c.tool + " --version\n")
		if len(hits) != 1 || hits[0].Tool != c.tool {
			t.Errorf("%s: not detected in a command line: %v", c.tool, hits)
		}
	}
}

func TestDetectBoundaries(t *testing.T) {
	cases := []struct {
		name, text string
		want       []string
	}{
		{"word in command", "gpg --verify sig", []string{"gpg"}},
		{"after pipe", "cat x | shellcheck -", []string{"shellcheck"}},
		{"python list", `tools = ["rpmbuild", "rpm2archive"]`, []string{"rpm2archive", "rpmbuild"}},
		{"longer name gpg2", "gpg2 --list-keys", nil},
		{"file extension", "upload dist/app.rpm", nil},
		{"path part", "cd /usr/share/rpm/macros", nil},
		{"hyphenated", "rpm-ostree status", nil},
		{"comment skipped", "# needs shellcheck\necho hi", nil},
		{"rpm vs rpmbuild", "rpmbuild -ba x.spec", []string{"rpmbuild"}},
		{"empty", "", nil},
	}
	for _, c := range cases {
		var got []string
		for _, h := range Detect(c.text) {
			got = append(got, h.Tool)
		}
		if !reflect.DeepEqual(got, c.want) {
			t.Errorf("%s: got %v, want %v", c.name, got, c.want)
		}
	}
}

func TestComicsOrganizerSet(t *testing.T) {
	text := "FAILED: missing tools: rpmbuild, rpm2archive, gpg, shellcheck, setfacl, checkmodule, semodule_package"
	got := Packages(Detect(text))
	want := []string{"acl", "checkpolicy", "gnupg", "rpm", "semodule-utils", "shellcheck"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("got %v, want %v", got, want)
	}
}

func TestMerge(t *testing.T) {
	got := Merge([]string{"b", "a"}, nil, []string{"a", " ", "c"})
	if !reflect.DeepEqual(got, []string{"a", "b", "c"}) {
		t.Fatal(got)
	}
}

func TestWhy(t *testing.T) {
	if w := (Hit{Tool: "gpg", Packages: []string{"gnupg"}}).Why(); w != "gpg (package gnupg)" {
		t.Fatal(w)
	}
}
