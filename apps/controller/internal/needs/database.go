package needs

import (
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/dbuse"
)

// Databases from job needs (CRSP651, runners R5.204). Jobs that expect a
// database are one Need per way they ask: the old pool's db.env file, or a
// services: block with a database image. The scan only reads; the Review says
// what the profile does and does not give them.

// Database kinds of a Need.
const (
	DatabaseEnv      = "db_env"
	DatabaseServices = "services"
)

// databaseNeeds is one Need per kind found in the files, db_env first.
func databaseNeeds(files map[string][]byte) []Need {
	byKind := map[string]*Need{}
	for _, u := range dbuse.Scan(files) {
		kind := DatabaseEnv
		if u.Kind == dbuse.Services {
			kind = DatabaseServices
		}
		n := byKind[kind]
		if n == nil {
			n = &Need{OS: "", Labels: []string{"database"}, Database: kind, Jobs: []JobRef{}}
			n.Key = key(*n)
			byKind[kind] = n
		}
		n.Jobs = append(n.Jobs, JobRef{Workflow: u.Path, Job: u.Job, Line: u.Line})
		if u.Kind == dbuse.Services {
			n.DetectedBy = append(n.DetectedBy, u.Engine+" in services: of "+u.Path)
		} else {
			n.DetectedBy = append(n.DetectedBy, "db.env in "+u.Path)
		}
	}
	var out []Need
	for _, k := range []string{DatabaseEnv, DatabaseServices} {
		if n := byKind[k]; n != nil {
			out = append(out, *n)
		}
	}
	return out
}

// matchDatabase says whether the jobs that expect a database get one. A job
// that reads db.env is ready when the profile lists the postgres service. A job
// with a services: block never gets a database from its block on a pool runner
// (no runner has a container engine socket), so it needs the profile service
// and a `crsp services-env` step; the words say so.
func matchDatabase(r Result, repo Repo) Result {
	switch r.Database {
	case DatabaseEnv:
		if repo.Database {
			r.Status = Ready
			return r
		}
		r.Status, r.Action = NeedsFix, ActChangeWorkflow
		r.Problem = "These jobs read the old pool's db.env file, and this repository's profile starts no database. " +
			"The switch pull request moves them to `crsp services-env` and adds the postgres service to the profile."
	default:
		r.Status, r.Action = NeedsFix, ActChangeWorkflow
		r.Problem = "crsp pool runners do not run services: containers, so these jobs get no database from their services: block. "
		if repo.Database {
			r.Problem += "The profile has the postgres service: add a step that runs `crsp services-env`."
		} else {
			r.Problem += "Give the profile the postgres service and run `crsp services-env` in the job; the switch pull request adds the service."
		}
	}
	return r
}
