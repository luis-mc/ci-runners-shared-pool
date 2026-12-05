package runners

import "context"

type detailKey struct{}

// withStepDetail lets a running plan step say what it does now (CRSP664).
func withStepDetail(ctx context.Context, f func(string)) context.Context {
	return context.WithValue(ctx, detailKey{}, f)
}

// stepDetail is the function a running step reports its progress to; nil when
// the caller does not listen.
func stepDetail(ctx context.Context) func(string) {
	f, _ := ctx.Value(detailKey{}).(func(string))
	return f
}
