package cli

import (
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/client"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/cli/output"
)

// needsStatusText is the plain word of a status, as the console says it.
var needsStatusText = map[string]string{
	"ready":         "Ready",
	"needs_runner":  "Needs a runner",
	"needs_fix":     "Needs a fix",
	"getting_ready": "Getting ready",
	"not_served":    "Runs on GitHub only",
	"not_scanned":   "Not scanned",
}

func needWhat(n client.RepositoryNeed) string {
	var parts []string
	if n.Os != nil {
		parts = append(parts, string(*n.Os))
	}
	if n.Arch != nil {
		parts = append(parts, string(*n.Arch))
	}
	if n.Size != nil {
		parts = append(parts, string(*n.Size))
	}
	if n.Container {
		parts = append(parts, "containers")
	}
	what := strings.Join(parts, " ")
	if len(n.Labels) > 0 {
		what = strings.TrimSpace(what + " [" + strings.Join(n.Labels, ",") + "]")
	}
	if what == "" && n.Unresolved != nil {
		what = *n.Unresolved
	}
	return what
}

// repoNeeds prints what a repository's workflows need and who serves each
// need (github-integration R5.118, R5.119). --scan reads the workflow files
// again first.
func (c *call) repoNeeds(args []string) error {
	if len(args) != 1 {
		return fail(ExitUsage, "Usage: crsp repo needs OWNER/NAME [--scan]")
	}
	s, err := c.open()
	if err != nil {
		return err
	}
	repo, err := c.findRepo(s, args[0])
	if err != nil {
		return err
	}
	var rep client.RepositoryNeeds
	if flagSet(c.fs, "scan") && c.fs.Lookup("scan").Value.String() == "true" {
		r, err := s.client.ScanRepositoryNeedsWithResponse(c.env.Context, repo.Id, nil)
		if err != nil {
			return s.transport(err)
		}
		if err := apiError(r.StatusCode(), r.Body); err != nil {
			return err
		}
		if r.JSON200 != nil {
			rep = *r.JSON200
		}
	} else {
		r, err := s.client.GetRepositoryNeedsWithResponse(c.env.Context, repo.Id, nil)
		if err != nil {
			return s.transport(err)
		}
		if err := apiError(r.StatusCode(), r.Body); err != nil {
			return err
		}
		if r.JSON200 != nil {
			rep = *r.JSON200
		}
	}
	if rep.Items == nil {
		rep.Items = []client.RepositoryNeed{}
	}
	if c.g.json {
		return output.JSON(c.env.Stdout, rep)
	}
	status := needsStatusText[string(rep.Status)]
	_, _ = fmt.Fprintf(c.env.Stdout, "%s: %s\n", rep.FullName, status)
	if rep.Error != nil {
		_, _ = fmt.Fprintln(c.env.Stderr, *rep.Error)
	}
	if rep.Status == client.RepositoryNeedsStatusNotScanned {
		_, _ = fmt.Fprintf(c.env.Stderr, "Not scanned yet. Run crsp repo needs %s --scan.\n", rep.FullName)
		return nil
	}
	if len(rep.Items) == 0 {
		_, _ = fmt.Fprintln(c.env.Stderr, "No job in the workflow files asks for a runner.")
		return nil
	}
	var rows [][]string
	for _, n := range rep.Items {
		served := "nobody"
		if len(n.ServedBy) > 0 {
			served = strings.Join(n.ServedBy, ",")
		}
		rows = append(rows, []string{needWhat(n), fmt.Sprint(len(n.Jobs)), served, needsStatusText[string(n.Status)]})
	}
	output.Table(c.env.Stdout, output.MaxWidth, []string{"NEEDS", "JOBS", "SERVED BY", "STATUS"}, rows)
	// The jobs and what to do, in full: a table cell would cut them.
	for _, n := range rep.Items {
		_, _ = fmt.Fprintf(c.env.Stdout, "\n%s (%s)\n", needWhat(n), needsStatusText[string(n.Status)])
		for _, j := range n.Jobs {
			_, _ = fmt.Fprintf(c.env.Stdout, "  %s:%d %s\n", j.Workflow, j.Line, j.Job)
		}
		if n.Problem != nil {
			_, _ = fmt.Fprintf(c.env.Stdout, "  %s\n", *n.Problem)
		}
	}
	return nil
}
