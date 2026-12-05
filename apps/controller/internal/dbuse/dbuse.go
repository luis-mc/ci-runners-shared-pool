// Package dbuse finds the workflow jobs that expect a database and rewrites
// the old pool convention (runners R5.204, CRSP651).
//
// The old pool gave a job a database and wrote its settings to $HOME/db.env
// (the file CRSP_DB_ENV_FILE names). crsp pool runners have no container
// engine socket and run no `services:` containers; a job gets a database from
// its profile's `postgres` service, and `crsp services-env` writes the same
// variable names to the job's environment. Rewrite turns a use of the old file
// into a step that runs `crsp services-env`. It reads files only.
package dbuse

import (
	"regexp"
	"sort"
	"strings"

	"gopkg.in/yaml.v3"
)

// Kind says how a job expects a database.
type Kind string

const (
	// DBEnv: a step reads $HOME/db.env or CRSP_DB_ENV_FILE.
	DBEnv Kind = "db_env"
	// Services: the job declares a `services:` block with a database image.
	Services Kind = "services"
)

// LoadStep is the command of the step Rewrite adds.
const LoadStep = "crsp services-env"

// LoadStepName is the name of the step Rewrite adds.
const LoadStepName = "Load the pool database settings"

// Use is one job that expects a database.
type Use struct {
	Path string
	Job  string
	Kind Kind
	// Line is the line of the first step that reads db.env, or of the services block.
	Line int
	// Engine is the database of a Services use: postgres, mysql or mariadb.
	Engine string
}

var (
	reDBEnv = regexp.MustCompile(`db\.env|CRSP_DB_ENV_FILE`)
	// reSource is one line that only loads the file into the shell: `source F`,
	// `. F`, `set -a; . F; set +a`, with or without `run:` before it.
	reSource = regexp.MustCompile(`^(\s*)((?:-\s+)?run:\s+)?(?:set -a\s*;\s*)?(?:source|\.)\s+["']?(?:\$HOME|\$\{HOME\}|~|\$\{?CRSP_DB_ENV_FILE\}?)(?:/db\.env)?["']?\s*(?:;\s*set \+a)?\s*$`)
	reEngine = regexp.MustCompile(`(?i)(?:^|/)(postgres|postgis|mysql|mariadb)\b`)
)

func mapValue(n *yaml.Node, key string) *yaml.Node {
	if n == nil || n.Kind != yaml.MappingNode {
		return nil
	}
	for i := 0; i+1 < len(n.Content); i += 2 {
		if n.Content[i].Value == key {
			return n.Content[i+1]
		}
	}
	return nil
}

func jobNodes(content []byte) *yaml.Node {
	var doc yaml.Node
	if yaml.Unmarshal(content, &doc) != nil || len(doc.Content) == 0 {
		return nil
	}
	return mapValue(doc.Content[0], "jobs")
}

// Scan reads the jobs of a set of workflow files that expect a database,
// sorted by path, line and kind. A file that is not YAML is skipped.
func Scan(files map[string][]byte) []Use {
	paths := make([]string, 0, len(files))
	for p := range files {
		paths = append(paths, p)
	}
	sort.Strings(paths)
	var out []Use
	for _, p := range paths {
		jobs := jobNodes(files[p])
		if jobs == nil || jobs.Kind != yaml.MappingNode {
			continue
		}
		for i := 0; i+1 < len(jobs.Content); i += 2 {
			name, jn := jobs.Content[i].Value, jobs.Content[i+1]
			if steps := mapValue(jn, "steps"); steps != nil && steps.Kind == yaml.SequenceNode {
				for _, st := range steps.Content {
					if r := mapValue(st, "run"); r != nil && reDBEnv.MatchString(r.Value) {
						out = append(out, Use{Path: p, Job: name, Kind: DBEnv, Line: st.Line})
						break
					}
				}
			}
			if svc := mapValue(jn, "services"); svc != nil && svc.Kind == yaml.MappingNode {
				for k := 0; k+1 < len(svc.Content); k += 2 {
					img := mapValue(svc.Content[k+1], "image")
					if img == nil {
						continue
					}
					if m := reEngine.FindStringSubmatch(img.Value); m != nil {
						eng := strings.ToLower(m[1])
						if eng == "postgis" {
							eng = "postgres"
						}
						out = append(out, Use{Path: p, Job: name, Kind: Services, Line: svc.Line, Engine: eng})
						break
					}
				}
			}
		}
	}
	return out
}

// Change is one edit Rewrite made.
type Change struct {
	Job  string
	Line int // line in the file given to Rewrite
	Text string
}

// Rewrite moves the db.env uses of one workflow file to `crsp services-env`.
// For each job it adds one step before the first step that reads the file,
// then removes the lines that only source the file (a line that is the whole
// command of a step becomes `true`). Other uses of the file are left as they
// are and returned in Left as "path: job" so the pull request can say so. A
// job that already declares `services:` is not touched. The result is stable:
// a second Rewrite changes nothing.
func Rewrite(path string, content []byte) (out []byte, changes []Change, left []string) {
	jobs := jobNodes(content)
	if jobs == nil || jobs.Kind != yaml.MappingNode {
		return content, nil, nil
	}
	lines := strings.Split(string(content), "\n")
	type edit struct {
		line   int // 0-based index
		insert []string
		set    *string
		job    string
	}
	var edits []edit
	for i := 0; i+1 < len(jobs.Content); i += 2 {
		name, jn := jobs.Content[i].Value, jobs.Content[i+1]
		steps := mapValue(jn, "steps")
		if steps == nil || steps.Kind != yaml.SequenceNode {
			continue
		}
		loaded, leftOver := false, false
		for si, st := range steps.Content {
			r := mapValue(st, "run")
			if r == nil || !reDBEnv.MatchString(r.Value) {
				continue
			}
			if st.Line < 1 || st.Line > len(lines) {
				leftOver = true
				continue
			}
			end := len(lines)
			if si+1 < len(steps.Content) {
				end = steps.Content[si+1].Line - 1
			} else {
				end = stepEnd(lines, st.Line-1)
			}
			var sources []int
			other := false
			for ln := st.Line - 1; ln < end && ln < len(lines); ln++ {
				text := strings.TrimRight(lines[ln], "\r")
				if reSource.MatchString(text) {
					sources = append(sources, ln)
				} else if reDBEnv.MatchString(text) && !strings.HasPrefix(strings.TrimSpace(text), "#") {
					other = true
				}
			}
			if len(sources) == 0 {
				leftOver = true
				continue
			}
			if other {
				leftOver = true
			}
			if !loaded {
				loaded = true
				first := strings.TrimRight(lines[st.Line-1], "\r")
				indent := first[:len(first)-len(strings.TrimLeft(first, " \t"))]
				if !strings.HasPrefix(strings.TrimLeft(first, " \t"), "- ") {
					leftOver = true
					loaded = false
					continue
				}
				edits = append(edits, edit{line: st.Line - 1, job: name, insert: []string{
					indent + "- name: " + LoadStepName,
					indent + "  run: " + LoadStep,
				}})
			}
			remaining := 0
			for ln := st.Line - 1; ln < end && ln < len(lines); ln++ {
				text := strings.TrimSpace(lines[ln])
				if text != "" && !strings.HasPrefix(text, "#") && !isSource(sources, ln) {
					remaining++
				}
			}
			for n, ln := range sources {
				m := reSource.FindStringSubmatch(strings.TrimRight(lines[ln], "\r"))
				switch {
				case m[2] != "":
					// `run: source F` on one line: the loader step does the work.
					t := m[1] + m[2] + "true"
					edits = append(edits, edit{line: ln, set: &t, job: name})
				case remaining == 0 && n == 0:
					t := m[1] + "true"
					edits = append(edits, edit{line: ln, set: &t, job: name})
				default:
					empty := ""
					edits = append(edits, edit{line: ln, set: &empty, job: name})
				}
			}
		}
		if leftOver {
			left = append(left, path+": "+name)
		}
	}
	if len(edits) == 0 {
		return content, nil, left
	}
	// Apply from the bottom up so earlier indexes stay valid; at one line a
	// replacement goes before the insertion above it.
	sort.SliceStable(edits, func(a, b int) bool {
		if edits[a].line != edits[b].line {
			return edits[a].line > edits[b].line
		}
		return edits[a].set != nil && edits[b].set == nil
	})
	for _, e := range edits {
		switch {
		case e.set != nil && *e.set == "":
			lines = append(lines[:e.line], lines[e.line+1:]...)
		case e.set != nil:
			lines[e.line] = *e.set
		default:
			lines = append(lines[:e.line], append(append([]string{}, e.insert...), lines[e.line:]...)...)
		}
	}
	for _, e := range edits {
		changes = append(changes, Change{Job: e.job, Line: e.line + 1, Text: firstOf(e.insert, e.set)})
	}
	sort.Slice(changes, func(a, b int) bool { return changes[a].Line < changes[b].Line })
	return []byte(strings.Join(lines, "\n")), changes, left
}

func firstOf(ins []string, set *string) string {
	if len(ins) > 0 {
		return ins[0]
	}
	if set != nil {
		return *set
	}
	return ""
}

func isSource(src []int, ln int) bool {
	for _, s := range src {
		if s == ln {
			return true
		}
	}
	return false
}

// stepEnd is the line index after the last line of the step that starts at
// index start: the next non-blank line indented no deeper than the step's dash.
func stepEnd(lines []string, start int) int {
	first := lines[start]
	dash := len(first) - len(strings.TrimLeft(first, " \t"))
	for i := start + 1; i < len(lines); i++ {
		t := strings.TrimRight(lines[i], "\r")
		if strings.TrimSpace(t) == "" {
			continue
		}
		if len(t)-len(strings.TrimLeft(t, " \t")) <= dash {
			return i
		}
	}
	return len(lines)
}
