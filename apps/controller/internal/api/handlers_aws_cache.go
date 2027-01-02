package api

// The routes of the S3 cache of the AWS machines (CRSP929).

import (
	"context"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/aws"
)

func awsCacheView(v aws.CacheView) gen.AwsCache {
	out := gen.AwsCache{Enabled: v.Enabled, State: v.State, Bucket: v.Bucket, Region: v.Region,
		CapGb: v.CapGB, ExpireDays: v.ExpireDays, SizeBytes: v.SizeBytes, Parts: make([]gen.AwsCachePart, 0, len(aws.CacheParts))}
	for _, id := range aws.CacheParts {
		out.Parts = append(out.Parts, gen.AwsCachePart{Id: id, Bytes: v.Parts[id]})
	}
	return out
}

// GetAwsCache implements GET /api/v1/aws/cache.
func (s *server) GetAwsCache(ctx context.Context, _ gen.GetAwsCacheRequestObject) (gen.GetAwsCacheResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.GetAwsCachedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.Aws.Cache(ctx)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.GetAwsCachedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	return gen.GetAwsCache200JSONResponse(awsCacheView(v)), nil
}

// SetAwsCache implements PUT /api/v1/aws/cache.
func (s *server) SetAwsCache(ctx context.Context, req gen.SetAwsCacheRequestObject) (gen.SetAwsCacheResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.SetAwsCachedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	b := req.Body
	if b == nil {
		return gen.SetAwsCachedefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errBody(CodeBadRequest, "the request is not valid")}, nil
	}
	v, err := s.opts.Aws.SetCache(ctx, b.Enabled, b.CapGb, b.ExpireDays)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.SetAwsCachedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	s.auditAwsCache(ctx, "aws.cache.set", map[string]any{"enabled": b.Enabled, "cap_gb": b.CapGb, "expire_days": b.ExpireDays})
	return gen.SetAwsCache200JSONResponse(awsCacheView(v)), nil
}

// EmptyAwsCache implements POST /api/v1/aws/cache/empty.
func (s *server) EmptyAwsCache(ctx context.Context, _ gen.EmptyAwsCacheRequestObject) (gen.EmptyAwsCacheResponseObject, error) {
	if s.opts.Aws == nil {
		return gen.EmptyAwsCachedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	v, err := s.opts.Aws.EmptyCache(ctx)
	if err != nil {
		code, body := awsErr(s, err)
		return gen.EmptyAwsCachedefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	s.auditAwsCache(ctx, "aws.cache.empty", map[string]any{})
	return gen.EmptyAwsCache200JSONResponse(awsCacheView(v)), nil
}

// auditAwsCache records who changed the cache. The bucket name holds the account id, so it is not written.
func (s *server) auditAwsCache(ctx context.Context, event string, detail map[string]any) {
	if s.opts.Audit != nil {
		_ = s.opts.Audit.Record(ctx, audit.ActorFrom(ctx), event, audit.Target{Type: "aws_cache", ID: "cache"}, detail)
	}
}
