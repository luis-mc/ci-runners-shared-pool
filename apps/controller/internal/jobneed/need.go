package jobneed

import (
	"fmt"
	"regexp"
	"sort"
	"strings"

	"gopkg.in/yaml.v3"
)

// Need is what a job asks for. A nil *Need means the workflow could not be
// read: the start then keeps what it did before (no service planned, every
// cache kind on).
type Need struct {
	// Images are the service images of the job, such as "postgres:16".
	Images []string
	// Uses are the `uses:` references of the job's steps, such as
	// "actions/setup-node@v4".
	Uses []string
	// Docker says the job needs Docker inside it: a `services:` block (also
	// when its image comes from a matrix value), a `container:` key, a
	// `uses: docker://...` step or a `run:` step that calls docker (runners
	// R5.66). DockerWhy names the first of these in words.
	Docker    bool
	DockerWhy string
}

// Empty says the job asks for nothing.
func (n Need) Empty() bool { return len(n.Images) == 0 && len(n.Uses) == 0 && !n.Docker }

// Loader reads a reusable workflow: repository ("" is the repository of the
// calling workflow), path and ref ("" is the commit of the calling workflow).
type Loader func(repository, path, ref string) ([]byte, error)

type wfStep struct {
	Uses string `yaml:"uses"`
	Run  string `yaml:"run"`
}

type wfJob struct {
	Name      string         `yaml:"name"`
	Uses      string         `yaml:"uses"`
	Services  map[string]any `yaml:"services"`
	Container any            `yaml:"container"`
	Steps     []wfStep       `yaml:"steps"`
}

type wfFile struct {
	Jobs map[string]wfJob `yaml:"jobs"`
}

// maxDepth bounds the nesting of reusable workflows (GitHub allows four).
const maxDepth = 4

// For gives the need of the job named jobName in the workflow file content, as
// GitHub names the job of a run: its name or id, "name (matrix values)" for a
// matrix job and "caller / callee" for a job of a reusable workflow. The bool
// is false when no job of the file has that name or the file cannot be parsed.
// load may be nil; a reusable workflow it cannot read counts as no need.
func For(content []byte, jobName string, load Loader) (Need, bool) {
	return forJob(content, jobName, load, 0)
}

func parse(content []byte) (map[string]wfJob, error) {
	var f wfFile
	if err := yaml.Unmarshal(content, &f); err != nil {
		return nil, fmt.Errorf("workflow: %w", err)
	}
	if len(f.Jobs) == 0 {
		return nil, fmt.Errorf("workflow: no jobs")
	}
	return f.Jobs, nil
}

func sortedIDs(jobs map[string]wfJob) []string {
	ids := make([]string, 0, len(jobs))
	for id := range jobs {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	return ids
}

func forJob(content []byte, jobName string, load Loader, depth int) (Need, bool) {
	jobs, err := parse(content)
	if err != nil {
		return Need{}, false
	}
	jobName = strings.TrimSpace(jobName)
	var acc collector
	found := false
	// A caller job names the reusable workflow; its jobs show as
	// "caller / callee" in a run.
	for _, id := range sortedIDs(jobs) {
		j := jobs[id]
		if j.Uses == "" {
			continue
		}
		for _, disp := range displayNames(id, j) {
			rest, ok := cutPrefixName(jobName, disp, " / ")
			if !ok {
				continue
			}
			found = true
			sub, okSub := Need{}, false
			if called, ok := loadCalled(j.Uses, load); ok && depth < maxDepth {
				if rest != "" {
					sub, okSub = forJob(called, rest, load, depth+1)
				}
				if !okSub {
					sub = unionOfAll(called, load, depth+1)
				}
			}
			acc.add(sub)
			break
		}
	}
	for _, id := range sortedIDs(jobs) {
		j := jobs[id]
		if j.Uses != "" {
			continue
		}
		for _, disp := range displayNames(id, j) {
			if matches(jobName, disp) {
				found = true
				acc.add(needOf(j))
				break
			}
		}
	}
	return acc.need(), found
}

// unionOfAll is the need of every job of a workflow, for a reusable-workflow
// caller whose callee job cannot be told apart.
func unionOfAll(content []byte, load Loader, depth int) Need {
	jobs, err := parse(content)
	if err != nil {
		return Need{}
	}
	var acc collector
	for _, id := range sortedIDs(jobs) {
		j := jobs[id]
		if j.Uses != "" {
			if depth < maxDepth {
				if called, ok := loadCalled(j.Uses, load); ok {
					acc.add(unionOfAll(called, load, depth+1))
				}
			}
			continue
		}
		acc.add(needOf(j))
	}
	return acc.need()
}

// loadCalled reads the reusable workflow a job-level `uses:` names:
// "./.github/workflows/x.yml" in the same commit, or
// "owner/repo/.github/workflows/x.yml@ref".
func loadCalled(uses string, load Loader) ([]byte, bool) {
	if load == nil {
		return nil, false
	}
	uses = strings.TrimSpace(uses)
	var b []byte
	var err error
	if strings.HasPrefix(uses, "./") {
		b, err = load("", strings.TrimPrefix(uses, "./"), "")
	} else {
		ref := ""
		if i := strings.LastIndexByte(uses, '@'); i >= 0 {
			uses, ref = uses[:i], uses[i+1:]
		}
		parts := strings.SplitN(uses, "/", 3)
		if len(parts) < 3 {
			return nil, false
		}
		b, err = load(parts[0]+"/"+parts[1], parts[2], ref)
	}
	if err != nil || len(b) == 0 {
		return nil, false
	}
	return b, true
}

func needOf(j wfJob) Need {
	var n Need
	for _, v := range j.Services {
		img := ""
		switch s := v.(type) {
		case string:
			img = s
		case map[string]any:
			img, _ = s["image"].(string)
		}
		img = strings.TrimSpace(img)
		// An image built from a matrix value is not known before the job runs.
		if img != "" && !strings.Contains(img, "${{") {
			n.Images = append(n.Images, img)
		}
	}
	n.Docker, n.DockerWhy = dockerNeed(j)
	for _, s := range j.Steps {
		u := strings.TrimSpace(s.Uses)
		if u != "" && !strings.HasPrefix(u, "./") && !strings.HasPrefix(u, "docker://") && !strings.Contains(u, "${{") {
			n.Uses = append(n.Uses, u)
		}
	}
	return n
}

// dockerRunRE finds a command that calls docker (or docker-compose) in a run
// script: at the start of a line or after a shell separator, `sudo`, `then` or
// `do`, so `echo docker` and a path such as ./docker/build do not count.
var dockerRunRE = regexp.MustCompile("(?m)(?:^|[;&|(`]|\\bthen\\b|\\bdo\\b|\\bsudo\\b|\\$\\()\\s*docker(?:-compose)?(?:\\s|$)")

// dockerNeed says whether a job needs Docker inside it and why (runners R5.66).
func dockerNeed(j wfJob) (bool, string) {
	if len(j.Services) > 0 {
		return true, "it has a services: block"
	}
	switch c := j.Container.(type) {
	case string:
		if strings.TrimSpace(c) != "" {
			return true, "it has a container: key"
		}
	case map[string]any:
		if len(c) > 0 {
			return true, "it has a container: key"
		}
	}
	for _, s := range j.Steps {
		if strings.HasPrefix(strings.TrimSpace(s.Uses), "docker://") {
			return true, "a step uses a docker:// image"
		}
	}
	for _, s := range j.Steps {
		if dockerRunRE.MatchString(s.Run) {
			return true, "a run: step calls docker"
		}
	}
	return false, ""
}

// displayNames are the names a job can show under: its name and its id.
func displayNames(id string, j wfJob) []string {
	name := strings.TrimSpace(j.Name)
	if name == "" {
		return []string{id}
	}
	return []string{name, id}
}

var exprRE = regexp.MustCompile(`\$\{\{.*?\}\}`)

// namePattern turns a job name into a pattern: an expression in it matches any
// text, and the name may be followed by the matrix values in parentheses.
func namePattern(disp string, suffix bool) *regexp.Regexp {
	var b strings.Builder
	b.WriteString("^")
	last := 0
	for _, loc := range exprRE.FindAllStringIndex(disp, -1) {
		b.WriteString(regexp.QuoteMeta(disp[last:loc[0]]))
		b.WriteString(".+")
		last = loc[1]
	}
	b.WriteString(regexp.QuoteMeta(disp[last:]))
	if suffix {
		b.WriteString(`(?: \(.*\))?`)
	}
	b.WriteString("$")
	return regexp.MustCompile("(?i)" + b.String())
}

func matches(jobName, disp string) bool { return namePattern(disp, true).MatchString(jobName) }

// cutPrefixName splits "caller / callee" at the first " / " that follows a
// caller name (or its matrix form). It returns the callee part.
func cutPrefixName(jobName, disp, sep string) (string, bool) {
	if matches(jobName, disp) {
		return "", true // the caller job itself
	}
	pos := 0
	for {
		i := strings.Index(jobName[pos:], sep)
		if i < 0 {
			return "", false
		}
		i += pos
		if matches(jobName[:i], disp) {
			return jobName[i+len(sep):], true
		}
		pos = i + len(sep)
	}
}

type collector struct {
	images, uses map[string]bool
	docker       bool
	dockerWhy    string
}

func (c *collector) add(n Need) {
	if c.images == nil {
		c.images, c.uses = map[string]bool{}, map[string]bool{}
	}
	for _, i := range n.Images {
		c.images[i] = true
	}
	for _, u := range n.Uses {
		c.uses[u] = true
	}
	if n.Docker && !c.docker {
		c.docker, c.dockerWhy = true, n.DockerWhy
	}
}

func (c *collector) need() Need {
	n := Need{Docker: c.docker, DockerWhy: c.dockerWhy}
	for i := range c.images {
		n.Images = append(n.Images, i)
	}
	for u := range c.uses {
		n.Uses = append(n.Uses, u)
	}
	sort.Strings(n.Images)
	sort.Strings(n.Uses)
	return n
}
