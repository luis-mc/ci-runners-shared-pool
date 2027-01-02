package main

import (
	"context"
	"log/slog"
	"slices"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor/checks"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// newAwsService builds the one AWS connection (CRSP881): the keys and the connection document live in the secret
// store, the credentials come from IAM Roles Anywhere and stay in memory, and the calls go to AWS only while the
// owner has connected it. It makes no call at start. The machines service gives the pool view and the join file of a
// new instance (CRSP883); runAwsTick runs the periodic end and sweep.
func newAwsService(ctx context.Context, sec secrets.Store, version string, pool *machines.Service) (*aws.Service, error) {
	st := &aws.Store{Secrets: sec}
	cloud := &aws.HTTPCloud{}
	return &aws.Service{
		Store: st, Version: version, Pool: awsPool{pool}, Join: awsJoin(pool),
		Deps: aws.Deps{Creds: &aws.CachedSource{Inner: &aws.RolesAnywhere{Store: st}}, STS: cloud, EC2: cloud, S3: cloud},
	}, nil
}

// awsPool tells the AWS machines which of them have a job and which joined: it reads the pool's machines by name.
type awsPool struct{ m *machines.Service }

func (p awsPool) find(ctx context.Context, name string) (machines.View, bool) {
	vs, err := p.m.List(ctx)
	if err != nil {
		return machines.View{}, false
	}
	for _, v := range vs {
		if strings.EqualFold(v.Machine.Name, name) {
			return v, true
		}
	}
	return machines.View{}, false
}

// Busy says whether a job runs on the pool machine of this name. An unknown name is not busy.
func (p awsPool) Busy(ctx context.Context, name string) bool {
	v, ok := p.find(ctx, name)
	return ok && v.SlotsUsed > 0
}

// awsJoin makes the Linux join script of a new instance: the same installer the Add a machine page offers, with one
// join code. The code lives in the instance's user data only, and expires in 15 minutes.
func awsJoin(m *machines.Service) aws.JoinSource {
	return func(ctx context.Context, _ string) (string, error) {
		f, err := m.CreateJoinFile(ctx, "owner", "linux", 15*time.Minute)
		if err != nil {
			return "", err
		}
		return string(f.Content), nil
	}
}

// awsCloudSource gives the doctor its AWS rows.
type awsCloudSource struct {
	svc  *aws.Service
	pool awsPool
}

func (s awsCloudSource) CloudStatus(ctx context.Context) (checks.CloudStatus, error) {
	c, err := s.svc.Status(ctx)
	if err != nil {
		return checks.CloudStatus{}, err
	}
	if c.State == aws.NotConnected || c.State == aws.Connecting {
		return checks.CloudStatus{}, nil
	}
	ms, spent, err := s.svc.Machines(ctx)
	if err != nil {
		return checks.CloudStatus{}, err
	}
	out := checks.CloudStatus{Connected: true, Expiring: c.State == aws.Expiring, Failed: c.State == aws.Failed, Reason: c.Reason, SpentUSD: spent, LimitUSD: c.Limits.MonthlyUSD}
	for _, m := range ms {
		_, joined := s.pool.find(ctx, m.Name)
		out.Machines = append(out.Machines, checks.CloudMachineStatus{ID: m.ID, Name: m.Name, Running: m.Instance != "", Joined: joined, Since: m.Launched})
	}
	return out, nil
}

// runAwsTick ends idle and over-limit AWS machines and sweeps leftovers every few minutes while the controller runs. It
// does nothing, and calls nothing, while AWS is not connected.
func runAwsTick(ctx context.Context, svc *aws.Service, logger *slog.Logger) {
	t := time.NewTicker(aws.SweepEvery)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
			if n, err := svc.TrimCache(ctx); err != nil {
				logger.Warn("S3 cache size check failed", "err", err)
			} else if n > 0 {
				logger.Info("S3 cache trimmed to its size limit", "files", n)
			}
			if ended, err := svc.Tick(ctx); err != nil {
				logger.Warn("AWS machine check failed", "err", err)
			} else if len(ended) > 0 {
				logger.Info("AWS instances ended", "count", len(ended))
			}
		}
	}
}

// cloudMachine says whether a pool machine is one of the AWS machines, by its name. With no AWS service none is.
func cloudMachine(svc *aws.Service, m *machines.Service) func(ctx context.Context, machineID string) bool {
	if svc == nil {
		return nil
	}
	return func(ctx context.Context, machineID string) bool {
		ms, _, err := svc.Machines(ctx)
		if err != nil || len(ms) == 0 {
			return false
		}
		v, err := m.Get(ctx, machineID)
		if err != nil {
			return false
		}
		return slices.ContainsFunc(ms, func(c aws.CloudMachine) bool { return strings.EqualFold(c.Name, v.Machine.Name) })
	}
}

// awsDoctorChecks adds the AWS rows to the doctor's extra checks. With no AWS service it adds none.
func awsDoctorChecks(extra []doctor.Check, svc *aws.Service, m *machines.Service) []doctor.Check {
	if svc == nil {
		return extra
	}
	return append(extra, checks.CloudChecks(awsCloudSource{svc: svc, pool: awsPool{m}}, time.Now)...)
}
