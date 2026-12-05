package cli

import (
	"flag"
	"fmt"
	"sort"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/client"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cli/output"
)

func cmdDoctor() *command {
	return &command{
		name: "doctor", summary: "run every check and print fixes", args: "[--machine M] [--all]",
		flags: func(c *call, fs *flag.FlagSet) {
			fs.String("machine", "", "only this machine")
			fs.Bool("all", false, "list every row, not one row for many alike")
		},
		run: func(c *call, _ []string) error {
			s, err := c.open()
			if err != nil {
				return err
			}
			var scope client.DoctorScope
			if v := c.fs.Lookup("machine").Value.String(); v != "" {
				m, err := c.findMachine(s, v)
				if err != nil {
					return err
				}
				scope.Machines = &[]string{m.Id}
			}
			run, err := c.doctorRun(s, scope)
			if err != nil {
				return err
			}
			problem := false
			for _, f := range run.Findings {
				if f.Severity == client.SeverityWarn || f.Severity == client.SeverityFail {
					problem = true
				}
			}
			if c.g.json {
				if err := output.JSON(c.env.Stdout, run); err != nil {
					return err
				}
			} else {
				groups := groupFindings(run.Findings, c.fs.Lookup("all").Value.String() == "true")
				var rows [][]string
				for _, g := range groups {
					rows = append(rows, []string{string(g.f.Severity), g.subject(), g.title()})
				}
				if len(rows) > 0 {
					output.Table(c.env.Stdout, c.tableWidth(), []string{"RESULT", "SUBJECT", "FINDING"}, rows)
				}
				for _, g := range groups {
					f := g.f
					if f.Severity == client.SeverityWarn || f.Severity == client.SeverityFail {
						fix := f.Fix.Text
						if f.Fix.Command != nil {
							fix += " Run: " + *f.Fix.Command
						}
						_, _ = fmt.Fprintf(c.env.Stderr, "Fix for %s: %s\n", f.Title, fix)
					}
				}
				if !problem {
					_, _ = fmt.Fprintln(c.env.Stderr, "All checks passed.")
				}
			}
			if problem {
				return &exitError{Code: ExitFindings, Message: "The doctor found a problem. The fixes are above."}
			}
			return nil
		},
	}
}

// doctorRun starts a doctor run and waits for it to leave the running state.
func (c *call) doctorRun(s *session, scope client.DoctorScope) (*client.DoctorRun, error) {
	r, err := s.client.RunDoctorWithResponse(c.env.Context, scope)
	if err != nil {
		return nil, s.transport(err)
	}
	if err := apiError(r.StatusCode(), r.Body); err != nil {
		return nil, err
	}
	run := r.JSON202
	if run == nil {
		return nil, fail(ExitFailed, "The controller sent no doctor run.")
	}
	for i := 0; run.State == client.DoctorRunStateRunning && i < 600; i++ {
		if err := c.sleep(time.Second); err != nil {
			return nil, err
		}
		g, err := s.client.GetDoctorRunWithResponse(c.env.Context, run.Id)
		if err != nil {
			return nil, s.transport(err)
		}
		if err := apiError(g.StatusCode(), g.Body); err != nil {
			return nil, err
		}
		if g.JSON200 != nil {
			run = g.JSON200
		}
	}
	return run, nil
}

func cmdBackup() *command {
	return &command{
		name: "backup", summary: "back up the controller's configuration", args: "",
		run: func(c *call, _ []string) error {
			s, err := c.open()
			if err != nil {
				return err
			}
			r, err := s.client.RunBackupWithResponse(c.env.Context)
			if err != nil {
				return s.transport(err)
			}
			if err := apiError(r.StatusCode(), r.Body); err != nil {
				return err
			}
			if r.JSON202 == nil {
				return fail(ExitFailed, "The controller sent no backup.")
			}
			if c.g.json {
				return output.JSON(c.env.Stdout, r.JSON202)
			}
			_, _ = fmt.Fprintf(c.env.Stderr, "Backup %s started on the controller (file %s).\n", r.JSON202.Id, r.JSON202.File)
			return nil
		},
	}
}

func cmdRestore() *command {
	return &command{
		name: "restore", summary: "restore the controller from a backup (owner only)", args: "BACKUP [--yes]",
		flags: func(c *call, fs *flag.FlagSet) { yesFlag(fs) },
		run: func(c *call, args []string) error {
			if len(args) != 1 {
				return fail(ExitUsage, "Usage: crsp restore BACKUP [--yes]  (an id or file name from the controller)")
			}
			s, err := c.open()
			if err != nil {
				return err
			}
			l, err := s.client.ListBackupsWithResponse(c.env.Context)
			if err != nil {
				return s.transport(err)
			}
			if err := apiError(l.StatusCode(), l.Body); err != nil {
				return err
			}
			var b *client.Backup
			if l.JSON200 != nil {
				for i := range l.JSON200.Items {
					it := &l.JSON200.Items[i]
					if it.Id == args[0] || strings.EqualFold(it.File, args[0]) {
						b = it
					}
				}
			}
			if b == nil {
				return fail(ExitNotFound, "No backup %q on the controller.", args[0])
			}
			when := b.CreatedAt
			if err := c.confirm("This replaces the controller's configuration and history with the backup made "+output.Time(&when)+":", []string{"backup " + b.Id + " (" + b.File + ")"}, c.yesFlag()); err != nil {
				return err
			}
			yes := true
			r, err := s.client.RestoreBackupWithResponse(c.env.Context, b.Id, &client.RestoreBackupParams{Confirm: &yes})
			if err != nil {
				return s.transport(err)
			}
			if err := apiError(r.StatusCode(), r.Body); err != nil {
				return err
			}
			if c.g.json {
				return output.JSON(c.env.Stdout, r.JSON202)
			}
			_, _ = fmt.Fprintf(c.env.Stderr, "Restoring from backup %s.\n", b.Id)
			return nil
		},
	}
}

// findingGroup is one printed row: a finding, and how many alike it stands for.
type findingGroup struct {
	f client.DoctorFinding
	n int
}

func (g findingGroup) subject() string {
	if g.n > 1 {
		return fmt.Sprintf("%d %ss", g.n, g.f.Subject.Kind)
	}
	return g.f.Subject.Name
}

func (g findingGroup) title() string {
	if g.n > 1 {
		return g.f.Title + fmt.Sprintf(" (and %d more like it; --all lists them)", g.n-1)
	}
	return g.f.Title
}

// foldAbove is how many alike rows are listed one by one before they fold.
const foldAbove = 3

// groupFindings orders findings for a person: problems before the rest, and
// among problems the machine-level causes (an engine that cannot run, an agent
// that does not answer) before the per-runner rows they cause. More than
// foldAbove rows of one check and result fold into one row with a count.
// all lists every row, in the same order.
func groupFindings(fs []client.DoctorFinding, all bool) []findingGroup {
	rank := func(s client.Severity) int {
		switch s {
		case client.SeverityFail:
			return 0
		case client.SeverityWarn:
			return 1
		case client.SeverityInfo:
			return 2
		case client.SeveritySkip:
			return 3
		}
		return 4
	}
	cause := func(f client.DoctorFinding) int {
		if f.Subject.Kind == "machine" || strings.HasPrefix(f.Check, "machine.") || strings.HasPrefix(f.Check, "container.engine") {
			return 0
		}
		return 1
	}
	sorted := append([]client.DoctorFinding(nil), fs...)
	sort.SliceStable(sorted, func(i, j int) bool {
		a, b := sorted[i], sorted[j]
		if rank(a.Severity) != rank(b.Severity) {
			return rank(a.Severity) < rank(b.Severity)
		}
		return cause(a) < cause(b)
	})
	var out []findingGroup
	at := map[string]int{}
	count := map[string]int{}
	for _, f := range sorted {
		count[f.Check+"/"+string(f.Severity)]++
	}
	for _, f := range sorted {
		key := f.Check + "/" + string(f.Severity)
		if all || f.Severity == client.SeverityOk || count[key] <= foldAbove {
			out = append(out, findingGroup{f: f, n: 1})
			continue
		}
		if i, ok := at[key]; ok {
			out[i].n++
			continue
		}
		at[key] = len(out)
		out = append(out, findingGroup{f: f, n: 1})
	}
	return out
}
