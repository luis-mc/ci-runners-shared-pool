package jobcmd

import (
	"bufio"
	"fmt"
	"os"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

// ServicesEnvFileVar names the services.env file of a job. The agent sets it
// in the job's environment only for a runner whose profile lists services; its
// value is a path, not a secret.
const ServicesEnvFileVar = "CRSP_SERVICES_ENV_FILE"

// ServicesEnv is `crsp services-env` (runners R5.183). It writes the variables
// of every service of the job's profile to the file GITHUB_ENV names: the
// settings of the Postgres database (the same lines `crsp db-env` writes) and
// those of each other service. Secret values get a `::add-mask::` line first.
// `crsp db-env` is unchanged and still writes Postgres only. Outside a job
// with services it says it does nothing and exits 0.
func ServicesEnv(env Env) int {
	dbPath, svcPath := env.Getenv(EnvFileVar), env.Getenv(ServicesEnvFileVar)
	if dbPath == "" && svcPath == "" {
		_, _ = fmt.Fprintln(env.Stdout, "crsp services-env: this job has no services, nothing to do")
		return 0
	}
	target := env.Getenv("GITHUB_ENV")
	if target == "" {
		_, _ = fmt.Fprintln(env.Stderr, "crsp services-env: GITHUB_ENV is not set, so the settings cannot reach the next steps")
		return 1
	}
	var lines []string
	for _, f := range []struct {
		path   string
		secret func(string) bool
	}{{dbPath, func(k string) bool { return secretKeys[k] }}, {svcPath, jobsvc.IsSecretKey}} {
		if f.path == "" {
			continue
		}
		got, err := readEnvFile(f.path, f.secret, env)
		if err != nil {
			_, _ = fmt.Fprintf(env.Stderr, "crsp services-env: cannot read the service settings file: %v\n", err)
			return 1
		}
		lines = append(lines, got...)
	}
	if len(lines) == 0 {
		_, _ = fmt.Fprintln(env.Stderr, "crsp services-env: the service settings file is empty")
		return 1
	}
	out, err := os.OpenFile(target, os.O_APPEND|os.O_WRONLY|os.O_CREATE, 0o600)
	if err != nil {
		_, _ = fmt.Fprintf(env.Stderr, "crsp services-env: cannot write GITHUB_ENV: %v\n", err)
		return 1
	}
	defer func() { _ = out.Close() }()
	if _, err := out.WriteString(strings.Join(lines, "\n") + "\n"); err != nil {
		_, _ = fmt.Fprintf(env.Stderr, "crsp services-env: cannot write GITHUB_ENV: %v\n", err)
		return 1
	}
	_, _ = fmt.Fprintf(env.Stdout, "crsp services-env: %d service settings added for the next steps\n", len(lines))
	return 0
}

// readEnvFile returns the KEY=value lines of a file and prints a mask command
// for each secret value before it returns.
func readEnvFile(path string, secret func(string) bool, env Env) ([]string, error) {
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer func() { _ = f.Close() }()
	var lines []string
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		k, v, ok := strings.Cut(strings.TrimRight(sc.Text(), "\r"), "=")
		if !ok || k == "" || strings.ContainsAny(v, "\r\n") {
			continue
		}
		if secret(k) && v != "" {
			_, _ = fmt.Fprintf(env.Stdout, "::add-mask::%s\n", v)
		}
		lines = append(lines, k+"="+v)
	}
	return lines, sc.Err()
}
