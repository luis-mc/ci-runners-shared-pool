package container

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

// Services of the image profile run beside the job (runners R5.183). The
// runner is one job (JIT), so a runner's start is the job's start and its
// clean-up is the job's end.

// ServicesEnvFileName is the file in a runner's folder that holds the settings
// of the job's services. It holds secrets and is written with mode 0600.
const ServicesEnvFileName = "services.env"

// svcEngine runs `docker <args>` for the service runtime.
type svcEngine struct{ b *Backend }

func (e svcEngine) Run(ctx context.Context, secretEnv map[string]string, args ...string) (jobsvc.Result, error) {
	c, err := e.b.eng.Command(args...)
	if err != nil {
		return jobsvc.Result{}, err
	}
	c.SecretEnv = secretEnv
	res, err := e.b.d.Cmd.Run(ctx, c)
	if err != nil {
		return jobsvc.Result{}, err
	}
	return jobsvc.Result{ExitCode: res.ExitCode, Stdout: res.Stdout, Stderr: res.Stderr}, nil
}

func (b *Backend) serviceRuntime(pool string) *jobsvc.Runtime {
	if b.cfg.Services != nil {
		return b.cfg.Services(pool)
	}
	return &jobsvc.Runtime{Engine: svcEngine{b}, Pool: pool, Learn: func(s string) { b.learn(s) }}
}

// applyNeed gives the runner the services and the database its workflow asks
// for (LOOK444, D778): the plan of the job's service images joins the services
// of the image profile, and a plan with Postgres turns the runner's database
// on. A spec with no need (the workflow could not be read) is unchanged.
func applyNeed(r backend.RunnerSpec) backend.RunnerSpec {
	if r.Need == nil {
		return r
	}
	p := jobsvc.PlanFor(jobsvc.Need{Images: r.Need.Images}, r.Pool.Services)
	r.Pool.Services = p.Services
	if p.Database && r.Pool.Database == nil {
		r.Pool.Database = &backend.PoolDatabase{}
	}
	return r
}

// wantsServices says whether the runner's profile lists a service the job
// gets from its own container (everything but the pool's postgres).
func wantsServices(r backend.RunnerSpec) bool {
	for _, s := range r.Pool.Services {
		if s.Name != jobsvc.Postgres {
			return true
		}
	}
	return false
}

// startServices sweeps the leftovers of ended jobs, starts the job's services,
// waits until they are healthy and writes services.env into the runner folder.
func (b *Backend) startServices(ctx context.Context, pool string, r backend.RunnerSpec) error {
	rt := b.serviceRuntime(pool)
	if err := rt.Sweep(ctx, b.liveJobKeys(ctx, pool)); err != nil {
		b.log("start", "service sweep: "+b.redact(err.Error()))
	}
	var need jobsvc.Need
	if r.Need != nil {
		need.Images = r.Need.Images
	}
	plan, acc, err := rt.Provision(ctx, r.Name, need, r.Pool.Services)
	if err != nil {
		return fmt.Errorf("services: %s", b.redact(err.Error()))
	}
	if len(plan.Unmet) > 0 {
		b.log("start", "no service started for the image "+strings.Join(plan.Unmet, ", ")+"; the job runs without it")
	}
	text, err := jobsvc.EnvFile(acc)
	if err != nil {
		_ = rt.Stop(context.WithoutCancel(ctx), r.Name)
		return fmt.Errorf("services: %s", b.redact(err.Error()))
	}
	for _, a := range acc {
		b.learn(a.Password)
	}
	args := []string{"exec", "-i", pool, "sh", "-c", `umask 077 && cat > "$1"`, "sh", jobDir(r.Name) + "/" + ServicesEnvFileName}
	if err := b.step(ctx, "write services.env", args, text); err != nil {
		_ = rt.Stop(context.WithoutCancel(ctx), r.Name)
		return err
	}
	return nil
}

// liveJobKeys says which job keys still have a folder in the pool container.
// When the folders cannot be listed every job counts as live, so nothing is
// removed on a guess.
func (b *Backend) liveJobKeys(ctx context.Context, pool string) func(string) bool {
	res, err := b.run(ctx, "exec", pool, "ls", "-1", JobsDir)
	if err != nil || res.ExitCode != 0 {
		return func(string) bool { return true }
	}
	live := map[string]bool{}
	for _, n := range strings.Fields(res.Stdout) {
		live[jobsvc.JobKey(n)] = true
	}
	return func(k string) bool { return live[k] }
}

// stopServices removes the job's services and its network. It is safe to call
// twice and when the job had none.
func (b *Backend) stopServices(ctx context.Context, pool, name string) error {
	if err := b.serviceRuntime(pool).Stop(ctx, name); err != nil {
		return fmt.Errorf("services: %s", b.redact(err.Error()))
	}
	return nil
}
