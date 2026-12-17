package jobsvc

import "context"

// Provision gives one job its services by need (D778), with no click: it plans
// from the workflow's images and the profile, starts what the plan lists and
// returns the plan with what the job's steps read. A job that needs nothing
// starts nothing.
func (r *Runtime) Provision(ctx context.Context, runnerName string, n Need, profile []Spec) (Plan, []Access, error) {
	p := PlanFor(n, profile)
	acc, err := r.Start(ctx, runnerName, p.Services)
	if err != nil {
		return Plan{}, nil, err
	}
	return p, acc, nil
}
