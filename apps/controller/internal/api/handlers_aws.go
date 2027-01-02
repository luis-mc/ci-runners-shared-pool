package api

// The AWS connection routes (CRSP881) and the cloud machine routes (CRSP883).

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// AwsService is what the connection routes need (*aws.Service).
type AwsService interface {
	Status(ctx context.Context) (aws.Connection, error)
	Begin(ctx context.Context, region string, lim aws.Limits) (aws.Connection, aws.StackFile, error)
	Complete(ctx context.Context, connString string) (aws.Connection, error)
	Recheck(ctx context.Context) (aws.Connection, error)
	Disconnect(ctx context.Context) (aws.Connection, error)
	Stack(ctx context.Context) (aws.StackFile, error)
	StoreName() string
	Cache(ctx context.Context) (aws.CacheView, error)
	SetCache(ctx context.Context, enabled bool, capGB, expireDays int) (aws.CacheView, error)
	EmptyCache(ctx context.Context) (aws.CacheView, error)
	Machines(ctx context.Context) ([]aws.CloudMachine, float64, error)
	LaunchMachine(ctx context.Context, req aws.LaunchRequest) (aws.CloudMachine, error)
	StartMachine(ctx context.Context, id string) (aws.CloudMachine, error)
	TerminateMachine(ctx context.Context, id string) (aws.CloudMachine, error)
}

var _ AwsService = (*aws.Service)(nil)

func awsView(ctx context.Context, svc AwsService, c aws.Connection, sf *aws.StackFile) gen.AwsConnection {
	out := gen.AwsConnection{State: gen.AwsConnectionState(c.State)}
	if c.Region != "" {
		out.Region = &c.Region
	}
	if !c.CheckedAt.IsZero() {
		t := c.CheckedAt
		out.CheckedAt = &t
	}
	if c.Reason != "" {
		out.Reason = &c.Reason
	}
	if c.State != aws.NotConnected {
		l := c.Limits
		out.Limits = &gen.AwsLimits{MaxRunners: &l.MaxRunners, MaxMinutes: &l.MaxMinutes, MonthlyUsd: &l.MonthlyUSD, IdleHours: &l.IdleHours, InstanceTypes: &l.InstanceTypes}
		st := svc.StoreName()
		out.Store = &st
	}
	if n := len(c.Account); n >= 4 {
		last := c.Account[n-4:]
		out.AccountLast4 = &last
	}
	if len(c.Checks) > 0 {
		cs := make([]gen.AwsCheck, 0, len(c.Checks))
		for _, ck := range c.Checks {
			g := gen.AwsCheck{Id: ck.ID, Label: ck.Label, State: gen.AwsCheckState(ck.State)}
			if ck.Detail != "" {
				d := ck.Detail
				g.Detail = &d
			}
			cs = append(cs, g)
		}
		out.Checks = &cs
	}
	if sf != nil {
		out.Stack = &gen.AwsStackFile{Name: sf.Name, Body: sf.Body, Sha256: sf.SHA256, OpenUrl: &sf.OpenURL}
	}
	return out
}

func awsErr(s *server, err error) (int, gen.ErrorEnvelope) {
	switch {
	case errors.Is(err, aws.ErrAlreadyConnected):
		return http.StatusConflict, errBody(CodeConflict, "AWS is connected already. Disconnect it first.")
	case errors.Is(err, aws.ErrNotConnected):
		return http.StatusNotFound, errBody(CodeNotFound, "AWS is not connected.")
	case errors.Is(err, aws.ErrBadConnectionString):
		return http.StatusBadRequest, errBody(CodeBadRequest, "That is not the connection string of this controller's stack. Copy ConnectionString from the stack's Outputs.")
	case errors.Is(err, aws.ErrCacheDenied):
		return http.StatusConflict, errBody(CodeConflict, "The AWS role may not use S3. Disconnect AWS, delete the stack in AWS, then connect AWS again with the new file.")
	case errors.Is(err, aws.ErrBucketNotOur):
		return http.StatusConflict, errBody(CodeConflict, "A bucket with the cache's name exists and crsp did not make it. crsp leaves it alone.")
	case errors.Is(err, aws.ErrCacheBusy):
		return http.StatusConflict, errBody(CodeConflict, "The S3 cache is changing now. Wait until it is done.")
	case errors.Is(err, aws.ErrCacheOff):
		return http.StatusConflict, errBody(CodeConflict, "The S3 cache is off.")
	case errors.Is(err, aws.ErrCacheLimits):
		return http.StatusBadRequest, errBody(CodeBadRequest, err.Error())
	case errors.Is(err, aws.ErrNoSuchMachine):
		return http.StatusNotFound, errBody(CodeNotFound, "There is no such AWS machine.")
	case errors.Is(err, aws.ErrRunningAlready):
		return http.StatusConflict, errBody(CodeConflict, "This machine is running already.")
	case errors.Is(err, aws.ErrJobRunning):
		return http.StatusConflict, errBody(CodeConflict, "A job is running on this machine. Terminate it when the job is done.")
	case errors.Is(err, aws.ErrTooMany):
		return http.StatusConflict, errBody(CodeConflict, "The most machines at once is reached. Terminate one first, or raise the number in the AWS settings.")
	case errors.Is(err, aws.ErrOverLimit):
		return http.StatusConflict, errBody(CodeConflict, "One more hour would pass the monthly limit. Raise the limit in the AWS settings, or wait for the next month.")
	case errors.Is(err, aws.ErrBadRequest):
		return http.StatusBadRequest, errBody(CodeBadRequest, err.Error())
	case errors.Is(err, secrets.ErrUnavailable):
		return http.StatusServiceUnavailable, errBody(CodeUnavailable, "The key store of this computer cannot be reached, so AWS cannot be connected.")
	}
	s.opts.Logger.Error("aws connection failed", "err", err)
	return http.StatusBadRequest, errBody(CodeBadRequest, err.Error())
}

// GetAwsConnection implements GET /api/v1/aws/connection.
func (s *server) GetAwsConnection(ctx context.Context, _ gen.GetAwsConnectionRequestObject) (gen.GetAwsConnectionResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.GetAwsConnectiondefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	c, err := s.opts.Aws.Status(ctx)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.GetAwsConnectiondefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	var sf *aws.StackFile
	if c.State == aws.Connecting {
		if f, err := s.opts.Aws.Stack(ctx); err == nil {
			sf = &f
		}
	}
	return gen.GetAwsConnection200JSONResponse(awsView(ctx, s.opts.Aws, c, sf)), nil
}

// ConnectAws implements POST /api/v1/aws/connection: begin, complete with the pasted string, or check again.
func (s *server) ConnectAws(ctx context.Context, req gen.ConnectAwsRequestObject) (gen.ConnectAwsResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.ConnectAwsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	fail := func(err error) (gen.ConnectAwsResponseObject, error) {
		code, body := awsErr(s, err)
		return gen.ConnectAwsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	b := req.Body
	if b == nil {
		return gen.ConnectAwsdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the request is not valid")}, nil
	}
	var (
		c   aws.Connection
		sf  *aws.StackFile
		err error
	)
	switch {
	case b.ConnectionString != nil && *b.ConnectionString != "":
		c, err = s.opts.Aws.Complete(ctx, *b.ConnectionString)
	case b.Recheck != nil && *b.Recheck:
		c, err = s.opts.Aws.Recheck(ctx)
	default:
		var f aws.StackFile
		c, f, err = s.opts.Aws.Begin(ctx, b.Region, limitsFromAPI(b.Limits))
		sf = &f
	}
	if err != nil {
		return fail(err)
	}
	return gen.ConnectAws202JSONResponse(awsView(ctx, s.opts.Aws, c, sf)), nil
}

func limitsFromAPI(l *gen.AwsLimits) aws.Limits {
	var out aws.Limits
	if l == nil {
		return out
	}
	if l.MaxRunners != nil {
		out.MaxRunners = *l.MaxRunners
	}
	if l.MaxMinutes != nil {
		out.MaxMinutes = *l.MaxMinutes
	}
	if l.MonthlyUsd != nil {
		out.MonthlyUSD = *l.MonthlyUsd
	}
	if l.IdleHours != nil {
		out.IdleHours = *l.IdleHours
	}
	if l.InstanceTypes != nil {
		out.InstanceTypes = *l.InstanceTypes
	}
	return out
}

// DisconnectAws implements DELETE /api/v1/aws/connection.
func (s *server) DisconnectAws(ctx context.Context, _ gen.DisconnectAwsRequestObject) (gen.DisconnectAwsResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.DisconnectAwsdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	c, err := s.opts.Aws.Disconnect(ctx)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.DisconnectAwsdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.DisconnectAws200JSONResponse(awsView(ctx, s.opts.Aws, c, nil)), nil
}

func cloudMachineView(m aws.CloudMachine) gen.AwsCloudMachine {
	out := gen.AwsCloudMachine{
		Id: m.ID, Name: m.Name, Kind: gen.MachineKind("cloud"), Region: m.Region, Type: m.Type,
		Arch: gen.AwsCloudMachineArch(m.Arch), System: gen.AwsCloudMachineSystem(m.System),
		State: gen.AwsCloudMachineState(m.State), HourlyUsd: m.HourlyUSD,
	}
	if m.Instance != "" {
		out.Instance = &m.Instance
	}
	if !m.Launched.IsZero() {
		t := m.Launched
		out.LaunchedAt = &t
	}
	if !m.Ended.IsZero() {
		t := m.Ended
		out.EndedAt = &t
	}
	if m.EndedBy != "" {
		by := gen.AwsCloudMachineEndedBy(m.EndedBy)
		out.EndedBy = &by
	}
	return out
}

// ListCloudMachines implements GET /api/v1/aws/machines.
func (s *server) ListCloudMachines(ctx context.Context, _ gen.ListCloudMachinesRequestObject) (gen.ListCloudMachinesResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.ListCloudMachinesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	ms, spent, err := s.opts.Aws.Machines(ctx)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.ListCloudMachinesdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	out := gen.AwsCloudMachines{Items: make([]gen.AwsCloudMachine, 0, len(ms)), SpentUsd: spent}
	for _, m := range ms {
		out.Items = append(out.Items, cloudMachineView(m))
	}
	if c, err := s.opts.Aws.Status(ctx); err == nil && c.State != aws.NotConnected {
		out.MonthlyUsd = c.Limits.MonthlyUSD
	}
	return gen.ListCloudMachines200JSONResponse(out), nil
}

// LaunchCloudMachine implements POST /api/v1/aws/machines.
func (s *server) LaunchCloudMachine(ctx context.Context, req gen.LaunchCloudMachineRequestObject) (gen.LaunchCloudMachineResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.LaunchCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if req.Body == nil {
		return gen.LaunchCloudMachinedefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the request is not valid")}, nil
	}
	lr := aws.LaunchRequest{Type: req.Body.Type, System: string(req.Body.System)}
	if req.Body.Name != nil {
		lr.Name = *req.Body.Name
	}
	m, err := s.opts.Aws.LaunchMachine(ctx, lr)
	if err != nil {
		code, body := awsErr(s, err)
		if errors.Is(err, aws.ErrNotConnected) {
			code, body = http.StatusConflict, errBody(CodeConflict, "AWS is not connected.")
		}
		return gen.LaunchCloudMachinedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	s.auditAws(ctx, "aws.machine.launch", m.ID, m.Type)
	return gen.LaunchCloudMachine202JSONResponse(cloudMachineView(m)), nil
}

// StartCloudMachine implements POST /api/v1/machines/{machineId}/start.
func (s *server) StartCloudMachine(ctx context.Context, req gen.StartCloudMachineRequestObject) (gen.StartCloudMachineResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.StartCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	m, err := s.opts.Aws.StartMachine(ctx, req.MachineId)
	if err != nil {
		code, body := awsErr(s, err)
		if errors.Is(err, aws.ErrNotConnected) {
			code, body = http.StatusConflict, errBody(CodeConflict, "AWS is not connected.")
		}
		return gen.StartCloudMachinedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	s.auditAws(ctx, "aws.machine.start", m.ID, m.Type)
	return gen.StartCloudMachine202JSONResponse(cloudMachineView(m)), nil
}

// TerminateCloudMachine implements POST /api/v1/machines/{machineId}/terminate.
func (s *server) TerminateCloudMachine(ctx context.Context, req gen.TerminateCloudMachineRequestObject) (gen.TerminateCloudMachineResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.TerminateCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	m, err := s.opts.Aws.TerminateMachine(ctx, req.MachineId)
	if err != nil {
		code, body := awsErr(s, err)
		if errors.Is(err, aws.ErrNotConnected) {
			code, body = http.StatusConflict, errBody(CodeConflict, "AWS is not connected.")
		}
		return gen.TerminateCloudMachinedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	s.auditAws(ctx, "aws.machine.terminate", m.ID, m.Type)
	return gen.TerminateCloudMachine202JSONResponse(cloudMachineView(m)), nil
}

// auditAws records who started or ended an AWS machine. It names the machine and its size, never a credential.
func (s *server) auditAws(ctx context.Context, event, id, size string) {
	if s.opts.Audit != nil {
		_ = s.opts.Audit.Record(ctx, audit.ActorFrom(ctx), event, audit.Target{Type: "aws_machine", ID: id}, map[string]any{"type": size})
	}
}
