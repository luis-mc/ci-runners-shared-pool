package routing

import "testing"

func TestRouteFork(t *testing.T) { // D798
	cases := []struct {
		name  string
		j     ForkJob
		allow bool
		want  ForkRoute
	}{
		{"push to a public repository", ForkJob{Repository: "a/b", HeadRepository: "a/b", Event: "push", Public: true}, false, RoutePool},
		{"own branch pull request", ForkJob{Repository: "a/b", HeadRepository: "a/b", Event: "pull_request", Public: true}, false, RoutePool},
		{"fork pull request, public", ForkJob{Repository: "a/b", HeadRepository: "x/b", Event: "pull_request", Public: true}, true, RouteHosted},
		{"head repository case differs only", ForkJob{Repository: "A/B", HeadRepository: "a/b", Event: "pull_request", Public: true}, false, RoutePool},
		{"unknown head on pull request fails closed", ForkJob{Repository: "a/b", Event: "pull_request", Public: true}, false, RouteHosted},
		{"unknown head on push", ForkJob{Repository: "a/b", Event: "push", Public: true}, false, RoutePool},
		{"fork on private, policy off", ForkJob{Repository: "a/b", HeadRepository: "x/b", Event: "pull_request"}, false, RouteHosted},
		{"fork on private, policy on", ForkJob{Repository: "a/b", HeadRepository: "x/b", Event: "pull_request"}, true, RoutePool},
	}
	for _, c := range cases {
		if got := RouteFork(c.j, c.allow); got != c.want {
			t.Errorf("%s: %s, want %s", c.name, got, c.want)
		}
	}
}

func TestForkSafeRunsOn(t *testing.T) {
	got := ForkSafeRunsOn("fromJSON(vars.CRSP_RUNS_ON_LINUX)", "linux")
	want := "${{ github.event.pull_request.head.repo.fork && 'ubuntu-latest' || fromJSON(vars.CRSP_RUNS_ON_LINUX) }}"
	if got != want {
		t.Fatalf("%q", got)
	}
	if got := ForkSafeRunsOn("x", "plan9"); got != "${{ x }}" {
		t.Fatalf("%q", got)
	}
	for os, label := range map[string]string{"windows": "windows-latest", "macos": "macos-latest"} {
		if g := ForkSafeRunsOn("x", os); g != "${{ github.event.pull_request.head.repo.fork && '"+label+"' || x }}" {
			t.Errorf("%s: %q", os, g)
		}
	}
}
