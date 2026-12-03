package settings

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

func TestSignInLifetimeDefaultsSavesAndRefuses(t *testing.T) { // D163
	ctx := context.Background()
	s, _ := setup(t)
	if got, err := s.GetSignInLifetime(ctx); err != nil || got != auth.DefaultSessionLifetime() {
		t.Fatalf("defaults: %+v %v", got, err)
	}
	want := auth.SessionLifetime{Idle: 15 * time.Minute, MaxAge: time.Hour}
	if err := s.SetSignInLifetime(ctx, owner, want); err != nil {
		t.Fatal(err)
	}
	if got, _ := s.GetSignInLifetime(ctx); got != want {
		t.Fatalf("saved %+v", got)
	}
	var re *RangeError
	for _, bad := range []auth.SessionLifetime{
		{Idle: 14 * time.Minute, MaxAge: time.Hour},
		{Idle: 31 * 24 * time.Hour, MaxAge: time.Hour},
		{Idle: time.Hour, MaxAge: 59 * time.Minute},
		{Idle: time.Hour, MaxAge: 91 * 24 * time.Hour},
		{}, // "never" is not offered
	} {
		if err := s.SetSignInLifetime(ctx, owner, bad); !errors.As(err, &re) {
			t.Fatalf("%+v: %v", bad, err)
		}
	}
	if got, _ := s.GetSignInLifetime(ctx); got != want {
		t.Fatalf("refused change applied: %+v", got)
	}
}
