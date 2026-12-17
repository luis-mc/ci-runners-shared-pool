package jobsvc

import (
	"sort"
	"strings"
)

// Need is what a job asks for (D778): the images of its workflow's `services:`
// block. Nobody clicks a switch; the services a job gets follow from this and
// from the services its image profile lists.
type Need struct {
	// Images are the service images the workflow job lists, such as
	// "postgres:16" or "redis".
	Images []string
}

// Plan is the services one job gets.
type Plan struct {
	// Services are started beside the job, in a stable order.
	Services []Spec
	// Database says the job gets the pool's Postgres database.
	Database bool
	// Unmet are the requested images no built-in or profile service covers.
	// The job still runs; its log says what was not started.
	Unmet []string
}

// imageName reduces an image reference to its short name: registry, owner,
// tag and digest are dropped ("docker.io/library/postgres:16" is "postgres").
func imageName(ref string) string {
	ref = strings.TrimSpace(strings.ToLower(ref))
	if i := strings.IndexByte(ref, '@'); i >= 0 {
		ref = ref[:i]
	}
	if i := strings.LastIndexByte(ref, '/'); i >= 0 {
		ref = ref[i+1:]
	}
	if i := strings.IndexByte(ref, ':'); i >= 0 {
		ref = ref[:i]
	}
	return ref
}

var builtinAliases = map[string]string{
	"postgres": Postgres, "postgresql": Postgres,
	"mysql": MySQL, "mariadb": MySQL,
	"redis": Redis, "valkey": Redis,
	"mongo": MongoDB, "mongodb": MongoDB,
}

// PlanFor gives a job the services it needs: every service its profile lists,
// plus a built-in for each workflow image that names one, plus a profile
// service whose image the workflow names. Each name appears once.
func PlanFor(n Need, profile []Spec) Plan {
	var p Plan
	seen := map[string]bool{}
	add := func(s Spec) {
		if !seen[s.Name] {
			seen[s.Name] = true
			p.Services = append(p.Services, s)
		}
	}
	for _, s := range profile {
		add(s)
	}
	for _, img := range n.Images {
		short := imageName(img)
		if short == "" {
			continue
		}
		if b, ok := builtinAliases[short]; ok {
			add(Spec{Name: b})
			continue
		}
		matched := false
		for _, s := range profile {
			if !IsBuiltin(s.Name) && (imageName(s.Image) == short || s.Name == short) {
				matched = true
			}
		}
		if !matched {
			p.Unmet = append(p.Unmet, img)
		}
	}
	sort.SliceStable(p.Services, func(i, j int) bool { return p.Services[i].Name < p.Services[j].Name })
	sort.Strings(p.Unmet)
	p.Database = HasPostgres(p.Services)
	return p
}
