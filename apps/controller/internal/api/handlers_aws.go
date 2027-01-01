package api

// The AWS connection routes (CRSP881); the cloud machine routes still answer 501 until CRSP883.

import (
	"context"
	"errors"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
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

// StartCloudMachine implements POST /api/v1/machines/{machineId}/start; not built yet (CRSP883).
func (s *server) StartCloudMachine(_ context.Context, _ gen.StartCloudMachineRequestObject) (gen.StartCloudMachineResponseObject, error) {
	return gen.StartCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}

// TerminateCloudMachine implements POST /api/v1/machines/{machineId}/terminate; not built yet (CRSP883).
func (s *server) TerminateCloudMachine(_ context.Context, _ gen.TerminateCloudMachineRequestObject) (gen.TerminateCloudMachineResponseObject, error) {
	return gen.TerminateCloudMachinedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
}
