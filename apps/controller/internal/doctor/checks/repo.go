package checks

import (
	"context"
	"fmt"
	"net/url"
	"path"
	"sort"
	"strings"
	"sync/atomic"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/consolepath"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/runson"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
)

func repoSubject(r doctor.Repository) doctor.Subject {
	return doctor.Subject{Kind: "repository", ID: fmt.Sprint(r.ID), Name: r.FullName}
}

// poolRepos lists the pool repositories in scope. It returns skip findings
// when GitHub is not connected or the list cannot be read.
func poolRepos(ctx context.Context, env doctor.Env, check string) ([]doctor.Repository, []doctor.Finding) {
	repos, err := env.Fleet.Repositories(ctx)
	if err != nil {
		return nil, []doctor.Finding{skipFor(check, controllerSubject, "The repository list", err)}
	}
	var out []doctor.Repository
	for _, r := range repos {
		if env.InScopeRepository(r) {
			out = append(out, r)
		}
	}
	if len(out) > 0 && env.GitHub == nil {
		return nil, []doctor.Finding{skip(check, controllerSubject, "GitHub is not connected", "The GitHub App is not set up yet.")}
	}
	return out, nil
}

// repoVariables reads the variables of a repository once per run (one REST call).
func repoVariables(ctx context.Context, env doctor.Env, r doctor.Repository) (map[string]string, error) {
	v, err := env.Memo(fmt.Sprintf("vars:%d", r.ID), func() (any, error) {
		list, err := env.GitHub.ListVariables(ctx, r.InstallationID, r.Owner, r.Name)
		if err != nil {
			return nil, err
		}
		m := make(map[string]string, len(list))
		for _, x := range list {
			m[x.Name] = x.Value
		}
		return m, nil
	})
	if err != nil {
		return nil, err
	}
	return v.(map[string]string), nil
}

type workflowRead struct {
	jobs     []runson.Job
	badFiles []string
}

// repoWorkflowFiles reads the raw workflow files once per run (one REST call),
// for the checks that parse them and for the coverage list (R5.33).
func repoWorkflowFiles(ctx context.Context, env doctor.Env, r doctor.Repository) ([]github.WorkflowFile, error) {
	v, err := env.Memo(fmt.Sprintf("workflow-files:%d", r.ID), func() (any, error) {
		return env.GitHub.ListWorkflowFiles(ctx, r.InstallationID, r.Owner, r.Name, nil)
	})
	if err != nil {
		return nil, err
	}
	return v.([]github.WorkflowFile), nil
}

// repoWorkflows reads and parses the workflow files once per run (one REST call).
func repoWorkflows(ctx context.Context, env doctor.Env, r doctor.Repository) (workflowRead, error) {
	v, err := env.Memo(fmt.Sprintf("workflows:%d", r.ID), func() (any, error) {
		files, err := repoWorkflowFiles(ctx, env, r)
		if err != nil {
			return nil, err
		}
		var w workflowRead
		for _, f := range files {
			if ext := strings.ToLower(path.Ext(f.Path)); ext != ".yml" && ext != ".yaml" {
				continue
			}
			jobs, err := runson.Parse(f.Path, f.Content)
			if err != nil {
				w.badFiles = append(w.badFiles, f.Path)
				continue
			}
			w.jobs = append(w.jobs, jobs...)
		}
		return w, nil
	})
	if err != nil {
		return workflowRead{}, err
	}
	return v.(workflowRead), nil
}

// onlineRunnerLabels lists the labels of every online runner a repository can
// use: its own runners and those of its organization, when the pool has any.
func onlineRunnerLabels(ctx context.Context, env doctor.Env, r doctor.Repository) ([][]string, error) {
	scopes := []github.RunnerScope{{Owner: r.Owner, Repo: r.Name}}
	managed, err := env.Fleet.Runners(ctx)
	if err != nil {
		return nil, err
	}
	for _, m := range managed {
		if m.Scope.Organization != "" && strings.EqualFold(m.Scope.Organization, r.Owner) {
			scopes = append(scopes, github.RunnerScope{Organization: m.Scope.Organization, GroupID: m.Scope.GroupID})
			break
		}
	}
	var out [][]string
	for _, sc := range scopes {
		list, err := ghRunners(ctx, env, r.InstallationID, sc)
		if err != nil {
			return nil, err
		}
		for _, gr := range list {
			if gr.Status == "online" {
				out = append(out, gr.Labels)
			}
		}
	}
	return out, nil
}

func anyCarries(runners [][]string, need []string) bool {
	for _, l := range runners {
		if runson.Carries(l, need) {
			return true
		}
	}
	return false
}

func sameLabels(a, b []string) bool {
	norm := func(in []string) string {
		c := make([]string, len(in))
		for i, s := range in {
			c[i] = strings.ToLower(s)
		}
		sort.Strings(c)
		return strings.Join(c, "\x00")
	}
	return norm(a) == norm(b)
}

func varSubject(r doctor.Repository, name string) doctor.Subject {
	return doctor.Subject{Kind: "variable", ID: fmt.Sprintf("%d:%s", r.ID, name), Name: r.FullName + " " + name}
}

func ghCommand(r doctor.Repository, name, value string) string {
	return fmt.Sprintf("gh variable set %s --repo %s --body '%s'", name, r.FullName, value)
}

// repoVars: CRSP_RUNS_ON_<OS> is set, is a JSON list, and equals what the
// product would write (R5.17). Unset where a workflow uses it, or not a JSON
// list, fails; different warns. Ported from delivery_doctor.py machine_items
// (machine.runs_on) and workflow_items (workflows.windows_var); tests
// TestRepoVars.
func repoVars(ctx context.Context, env doctor.Env) []doctor.Finding {
	repos, out := poolRepos(ctx, env, "repo.vars")
	for _, r := range repos {
		vars, err := repoVariables(ctx, env, r)
		if err != nil {
			out = append(out, skipFor("repo.vars", repoSubject(r), "The variables of "+r.FullName, err))
			continue
		}
		wf, wfErr := repoWorkflows(ctx, env, r) // a failed read means "usage unknown", not an error
		used := map[string]bool{}
		for _, j := range wf.jobs {
			if j.Kind == runson.Variable {
				used[j.Var] = true
				for _, v := range j.Vars {
					used[v] = true
				}
			}
		}
		names := make([]string, 0, len(r.Expected))
		for n := range r.Expected {
			names = append(names, n)
		}
		sort.Strings(names)
		for _, name := range names {
			want := r.Expected[name]
			f := doctor.Finding{Check: "repo.vars", Subject: varSubject(r, name)}
			fix := doctor.Fix{Text: "Set it from the Repositories screen.", Command: ghCommand(r, name, want), Link: consolepath.PoolRepositories}
			got, set := vars[name]
			switch {
			case !set && used[name]:
				f.Severity, f.Title = doctor.Fail, name+" is not set on "+r.FullName
				f.Saw = "The variable " + name + " is missing on " + r.FullName + " and a workflow reads it."
				f.Detail = "A workflow reads it, so those jobs get no runner labels and never start."
				f.Fix = fix
			case !set:
				f.Severity, f.Title = doctor.Warn, name+" is not set on "+r.FullName
				f.Saw = "The variable " + name + " is missing on " + r.FullName + "; no workflow reads it."
				f.Detail = "The product writes it when the pool is on. No workflow reads it yet" + unknownNote(wfErr) + "."
				f.Fix = fix
			default:
				labels, ok := runson.ParseLabelList(got)
				switch {
				case !ok:
					f.Severity, f.Title = doctor.Fail, name+" is not a JSON list of labels"
					f.Saw = "The value of " + name + " on " + r.FullName + " is not a JSON list of strings."
					f.Detail = "Its value is not a JSON list of strings, so fromJSON fails."
					f.Fix = fix
				case wantLabels(want) != nil && !sameLabels(labels, wantLabels(want)):
					f.Severity, f.Title = doctor.Warn, name+" differs from the value the product writes"
					f.Saw = name + " is " + quote(labels) + " on " + r.FullName + "; the product writes " + quote(wantLabels(want)) + "."
					f.Detail = "It is " + quote(labels) + " and should be " + quote(wantLabels(want)) + "."
					f.Fix = fix
				default:
					f.Severity, f.Title = doctor.OK, name+" is correct on "+r.FullName
				}
			}
			out = append(out, f)
		}
	}
	return out
}

func wantLabels(v string) []string {
	l, _ := runson.ParseLabelList(v)
	return l
}

func unknownNote(err error) string {
	if err != nil {
		return " (the workflows could not be read, so this is not certain)"
	}
	return ""
}

// repoVarsRunner: a CRSP_RUNS_ON_<OS> whose labels no online runner carries.
// Its jobs would queue forever (R5.17). New check.
func repoVarsRunner(ctx context.Context, env doctor.Env) []doctor.Finding {
	repos, out := poolRepos(ctx, env, "repo.vars.runner")
	for _, r := range repos {
		vars, err := repoVariables(ctx, env, r)
		if err != nil {
			out = append(out, skipFor("repo.vars.runner", repoSubject(r), "The variables of "+r.FullName, err))
			continue
		}
		var names []string
		for _, os := range []string{"linux", "windows", "macos"} {
			n := runson.VariableOfOS(os)
			if v, ok := vars[n]; ok {
				if _, valid := runson.ParseLabelList(v); valid {
					names = append(names, n)
				}
			}
		}
		if len(names) == 0 {
			continue
		}
		runners, err := onlineRunnerLabels(ctx, env, r)
		if err != nil {
			out = append(out, skipFor("repo.vars.runner", repoSubject(r), "The runners of "+r.FullName, err))
			continue
		}
		for _, n := range names {
			labels, _ := runson.ParseLabelList(vars[n])
			f := doctor.Finding{Check: "repo.vars.runner", Subject: varSubject(r, n)}
			if hosted(r, runson.OSOfVariable(n)) {
				// On the hosted fallback the variable names a GitHub-hosted label on purpose.
				f.Severity, f.Title = doctor.OK, n+" is on a GitHub-hosted label on purpose (hosted fallback)"
				out = append(out, f)
				continue
			}
			if anyCarries(runners, labels) {
				f.Severity, f.Title = doctor.OK, "A runner is online for "+n+" on "+r.FullName
			} else {
				f.Severity, f.Title = doctor.Fail, "No online runner carries the labels of "+n
				f.Saw = fmt.Sprintf("%d online runners checked on %s; none carries %s.", len(runners), r.FullName, quote(labels))
				f.Detail = n + " is " + quote(labels) + " on " + r.FullName + ". Jobs that use it would queue forever."
				f.Fix = doctor.Fix{Text: "Add or start a runner for " + osTitle(runson.OSOfVariable(n)) + " with these labels, or turn the pool off for the repository.", Link: consolepath.PoolRunners}
				// LOOK492: the one step is the Runners tab of the machine that can make this runner; no such machine: Add a machine.
				if m, ok := runnerMachine(ctx, env, runson.OSOfVariable(n)); ok {
					f.Fix.Link = consolepath.Machine(m.ID) + "?tab=runners&add=1&labels=" + url.QueryEscape(strings.Join(labels, ","))
					f.Fix.Button = "Open " + m.Name + " runners"
				} else {
					f.Fix.Link = consolepath.AddMachine
					f.Fix.Button = "Add a machine"
				}
			}
			out = append(out, f)
		}
	}
	return out
}

// labelsFix is the one action of a workflow.labels finding (LOOK496): the same place as the CRSP_RUNS_ON row, the
// Runners tab of the machine that can make the runner (or Add a machine); with no system in the labels, the fallback.
// The link names no count and no labels, so the problem of many repositories shares one place.
func labelsFix(ctx context.Context, env doctor.Env, labels []string, fallback doctor.Fix) doctor.Fix {
	os := osOfLabels(labels)
	if os == "" {
		return fallback
	}
	f := fallback
	if m, ok := runnerMachine(ctx, env, os); ok {
		f.Link = consolepath.Machine(m.ID) + "?tab=runners&add=1"
		f.Button = "Open " + m.Name + " runners"
	} else {
		f.Link = consolepath.AddMachine
		f.Button = "Add a machine"
	}
	return f
}

// runnerMachine is the machine that can make a runner of this OS: an online one first, else any that is not leaving.
func runnerMachine(ctx context.Context, env doctor.Env, os string) (doctor.Machine, bool) {
	if env.Fleet == nil {
		return doctor.Machine{}, false
	}
	ms, err := env.Fleet.Machines(ctx)
	if err != nil {
		return doctor.Machine{}, false
	}
	var any *doctor.Machine
	for i := range ms {
		m := ms[i]
		if !strings.EqualFold(m.OS, os) || m.State == "removing" {
			continue
		}
		if m.Online {
			return m, true
		}
		if any == nil {
			any = &ms[i]
		}
	}
	if any != nil {
		return *any, true
	}
	return doctor.Machine{}, false
}

// jobsWithRunners resolves every job of a repository.
type resolvedJob struct {
	runson.Job
	Labels  []string // resolved
	OK      bool
	Missing string
}

func resolveJobs(vars map[string]string, jobs []runson.Job) []resolvedJob {
	out := make([]resolvedJob, 0, len(jobs))
	for _, j := range jobs {
		l, ok, miss := j.Resolve(vars)
		out = append(out, resolvedJob{Job: j, Labels: l, OK: ok, Missing: miss})
	}
	return out
}

func where(j runson.Job) string { return fmt.Sprintf("%s:%d (job %s)", j.Path, j.Line, j.Job) }

type workflowRepo struct {
	r    doctor.Repository
	jobs []resolvedJob
	wf   workflowRead
}

// workflowRepos loads and resolves the workflows of every pool repository.
func workflowRepos(ctx context.Context, env doctor.Env, check string) ([]workflowRepo, []doctor.Finding) {
	repos, out := poolRepos(ctx, env, check)
	var res []workflowRepo
	for _, r := range repos {
		vars, err := repoVariables(ctx, env, r)
		if err != nil {
			out = append(out, skipFor(check, repoSubject(r), "The variables of "+r.FullName, err))
			continue
		}
		wf, err := repoWorkflows(ctx, env, r)
		if err != nil {
			out = append(out, skipFor(check, repoSubject(r), "The workflows of "+r.FullName, err))
			continue
		}
		res = append(res, workflowRepo{r: r, jobs: resolveJobs(vars, wf.jobs), wf: wf})
	}
	return res, out
}

// NeedsSource gives the matched needs of a repository (github-integration
// R5.119): the same result the console's "What this repository needs" pane
// shows. scanned is false when the repository was never scanned.
type NeedsSource interface {
	RepositoryNeeds(ctx context.Context, repoID int64) (scanned bool, results []needs.Result, err error)
}

var needsSource atomic.Pointer[NeedsSource]

// SetNeedsSource sets where workflow.labels reads the needs from (called once
// at wiring). With none set, or for a repository never scanned, the check
// reads the workflows itself.
func SetNeedsSource(s NeedsSource) {
	if s == nil {
		needsSource.Store(nil)
		return
	}
	needsSource.Store(&s)
}

// needsLink is the repository's needs pane in the console.
func needsLink(r doctor.Repository) string { return consolepath.Repository(r.FullName) + "#needs" }

// labelsFromNeeds is workflow.labels from the needs result: every need that
// should run in the pool and has no runner fails, with its jobs and what to do.
func labelsFromNeeds(ctx context.Context, env doctor.Env, r doctor.Repository, results []needs.Result) doctor.Finding {
	s := repoSubject(r)
	var lines []string
	var firstLabels []string
	checked := 0
	for _, n := range results {
		if n.Status == needs.NotServed {
			continue
		}
		checked += len(n.Jobs)
		if n.Status != needs.NeedsRunner && n.Status != needs.NeedsFix {
			continue
		}
		if firstLabels == nil {
			firstLabels = n.Labels
		}
		for _, j := range n.Jobs {
			lines = append(lines, fmt.Sprintf("%s:%d (job %s) needs %s: %s", j.Workflow, j.Line, j.Job, quote(n.Labels), n.Problem))
		}
	}
	if len(lines) > 0 {
		return doctor.Finding{Check: "workflow.labels", Subject: s, Severity: doctor.Fail,
			Title:  "No online runner carries the labels some workflows ask for in " + r.FullName,
			Saw:    fmt.Sprintf("%d of %d self-hosted jobs have no online runner.", len(lines), checked),
			Detail: strings.Join(lines, "\n"),
			Fix:    labelsFix(ctx, env, firstLabels, doctor.Fix{Text: "Open what the repository needs: each row says which runner to add or what to fix.", Link: needsLink(r)})}
	}
	return doctor.Finding{Check: "workflow.labels", Subject: s, Severity: doctor.OK,
		Title: fmt.Sprintf("Every self-hosted job in %s has a runner (%d checked)", r.FullName, checked)}
}

// workflowLabels: a self-hosted runs-on that no online runner carries in full
// fails, with file and line. GitHub-hosted label sets are skipped (R5.18).
// A repository the needs scan has read uses its result, so the doctor and the
// console say the same (R5.119). Ported from delivery_doctor.py workflow_jobs
// and workflow_items and runner_health.py check; tests TestWorkflowLabels.
func workflowLabels(ctx context.Context, env doctor.Env) []doctor.Finding {
	var fromNeeds map[int64]doctor.Finding
	if src := needsSource.Load(); src != nil {
		repos, out := poolRepos(ctx, env, "workflow.labels")
		if len(out) > 0 {
			return out
		}
		fromNeeds = map[int64]doctor.Finding{}
		for _, r := range repos {
			if scanned, results, err := (*src).RepositoryNeeds(ctx, r.ID); err == nil && scanned {
				fromNeeds[r.ID] = labelsFromNeeds(ctx, env, r, results)
			}
		}
	}
	wrs, out := workflowRepos(ctx, env, "workflow.labels")
	for _, w := range wrs {
		if f, ok := fromNeeds[w.r.ID]; ok {
			out = append(out, f)
			continue
		}
		s := repoSubject(w.r)
		var lines []string
		var failLabels []string
		checked := 0
		for _, j := range w.jobs {
			if !j.OK || !runson.SelfHosted(j.Labels) {
				continue
			}
			checked++
			runners, err := onlineRunnerLabels(ctx, env, w.r)
			if err != nil {
				out = append(out, skipFor("workflow.labels", s, "The runners of "+w.r.FullName, err))
				lines = nil
				checked = -1
				break
			}
			if !anyCarries(runners, j.Labels) {
				lines = append(lines, fmt.Sprintf("%s needs %s", where(j.Job), quote(j.Labels)))
				if failLabels == nil {
					failLabels = j.Labels
				}
			}
		}
		switch {
		case checked < 0:
			continue
		case len(lines) > 0:
			out = append(out, doctor.Finding{Check: "workflow.labels", Subject: s, Severity: doctor.Fail,
				Title:  "No online runner carries the labels some workflows ask for in " + w.r.FullName,
				Saw:    fmt.Sprintf("%d of %d self-hosted jobs have no online runner.", len(lines), checked),
				Detail: strings.Join(lines, "\n"),
				Fix: labelsFix(ctx, env, failLabels, doctor.Fix{Text: "Add a runner with the labels, or change the workflow to `runs-on: ${{ fromJSON(vars.CRSP_<JOB> || vars.CRSP_RUNS_ON_<OS> || '\"ubuntu-latest\"') }}`.",
					Link: needsLink(w.r)})})
		default:
			out = append(out, doctor.Finding{Check: "workflow.labels", Subject: s, Severity: doctor.OK,
				Title: fmt.Sprintf("Every self-hosted job in %s has a runner (%d checked)", w.r.FullName, checked)})
		}
	}
	return out
}

// workflowGeneric: a self-hosted job with literal labels instead of
// fromJSON(vars.CRSP_<JOB> || vars.CRSP_RUNS_ON_<OS> || '"ubuntu-latest"') (R5.19). Ported from delivery_doctor.py
// workflow_items (workflows.generic); tests TestWorkflowGeneric.
func workflowGeneric(ctx context.Context, env doctor.Env) []doctor.Finding {
	wrs, out := workflowRepos(ctx, env, "workflow.generic")
	for _, w := range wrs {
		var lines []string
		for _, j := range w.jobs {
			if j.Kind == runson.Literal && runson.SelfHosted(j.Labels) {
				lines = append(lines, fmt.Sprintf("%s uses %s", where(j.Job), quote(j.Labels)))
			}
		}
		f := doctor.Finding{Check: "workflow.generic", Subject: repoSubject(w.r)}
		if len(lines) == 0 {
			f.Severity, f.Title = doctor.OK, "No self-hosted job in "+w.r.FullName+" uses literal labels"
		} else {
			f.Severity, f.Title = doctor.Warn, "Some jobs in "+w.r.FullName+" write their runner labels by hand"
			f.Saw = fmt.Sprintf("%d self-hosted job(s) use literal labels.", len(lines))
			f.Detail = strings.Join(lines, "\n")
			f.Fix = doctor.Fix{Text: "Use `runs-on: ${{ fromJSON(vars.CRSP_<JOB> || vars.CRSP_RUNS_ON_<OS> || '\"ubuntu-latest\"') }}` so the product keeps the labels correct."}
		}
		out = append(out, f)
	}
	return out
}

// workflowUnresolved: a runs-on expression the doctor cannot resolve is info:
// it says it was not checked (R5.18). A variable that is not set, a workflow
// file that does not parse, and a matrix value all land here.
func workflowUnresolved(ctx context.Context, env doctor.Env) []doctor.Finding {
	wrs, out := workflowRepos(ctx, env, "workflow.unresolved")
	for _, w := range wrs {
		var lines []string
		for _, j := range w.jobs {
			switch {
			case j.OK:
			case j.Missing != "":
				lines = append(lines, fmt.Sprintf("%s reads %s, which is not set", where(j.Job), j.Missing))
			case j.Kind == runson.Unresolved:
				lines = append(lines, fmt.Sprintf("%s has runs-on %s", where(j.Job), j.Expr))
			default:
				lines = append(lines, fmt.Sprintf("%s has a variable that is not a JSON list", where(j.Job)))
			}
		}
		for _, p := range w.wf.badFiles {
			lines = append(lines, p+" is not valid YAML")
		}
		f := doctor.Finding{Check: "workflow.unresolved", Subject: repoSubject(w.r)}
		if len(lines) == 0 {
			f.Severity, f.Title = doctor.OK, "Every runs-on in "+w.r.FullName+" could be resolved"
		} else {
			f.Severity, f.Title = doctor.Info, "Some runs-on values in "+w.r.FullName+" were not checked"
			f.Saw = fmt.Sprintf("%d runs-on value(s) could not be resolved.", len(lines))
			f.Detail = strings.Join(lines, "\n")
			f.Fix = doctor.Fix{Text: "Nothing to do. The doctor cannot resolve these, so it did not check them."}
		}
		out = append(out, f)
	}
	return out
}
