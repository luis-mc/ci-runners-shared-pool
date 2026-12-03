package store

import (
	"context"
	"io/fs"
	"testing"
	"time"

	"github.com/pressly/goose/v3"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
)

// TestIntegrationSessionLifetimeMigrationCountsFromCreation proves migration 56
// on sessions made before it (D163): the maximum age counts from the creation
// time, the idle time from the last request seen, and a session whose
// creation time cannot be read counts from the update, so nobody stays signed
// in forever after the release.
func TestIntegrationSessionLifetimeMigrationCountsFromCreation(t *testing.T) {
	s := openTemp(t)
	ctx := context.Background()
	sub, err := fs.Sub(migrationsFS, "migrations")
	if err != nil {
		t.Fatal(err)
	}
	p, err := goose.NewProvider(goose.DialectSQLite3, s.db, sub)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := p.DownTo(ctx, 55); err != nil {
		t.Fatalf("down to 55: %v", err)
	}
	a := s.Auth()
	if err := a.InsertUser(ctx, auth.User{GitHubID: 1, Login: "alice", Role: auth.RoleOwner, AddedBy: "setup"}); err != nil {
		t.Fatal(err)
	}
	if _, err := s.db.ExecContext(ctx, `INSERT INTO sessions (id_hash, github_user_id, csrf_hash, source, created_at, last_seen_at)
		VALUES ('old', 1, 'c', 'web', '2026-10-01T08:00:00.000Z', '2026-11-30T09:00:00.000Z'),
		       ('odd', 1, 'c', 'tray', 'not a time', '2026-11-30T09:00:00.000Z')`); err != nil {
		t.Fatal(err)
	}
	before := time.Now().Add(-time.Second)
	if _, err := p.Up(ctx); err != nil {
		t.Fatalf("up: %v", err)
	}
	old, _, err := a.GetSession(ctx, "old")
	if err != nil {
		t.Fatal(err)
	}
	if !old.CreatedAt.Equal(time.Date(2026, 10, 1, 8, 0, 0, 0, time.UTC)) || !old.ActiveAt.Equal(time.Date(2026, 11, 30, 9, 0, 0, 0, time.UTC)) {
		t.Fatalf("old session %+v", old)
	}
	odd, _, err := a.GetSession(ctx, "odd")
	if err != nil {
		t.Fatal(err)
	}
	if odd.CreatedAt.Before(before) || odd.Source != "tray" {
		t.Fatalf("a session with no readable creation time counts from the update: %+v", odd)
	}
	if _, err := p.DownTo(ctx, 55); err != nil {
		t.Fatalf("down again: %v", err)
	}
	if _, err := p.Up(ctx); err != nil {
		t.Fatalf("up again: %v", err)
	}
	// The same database (one migrated store keeps the slow store package inside its time limit)
	// then proves the new queries: use moves the idle clock only, and sign out everywhere ends the others.
	if _, err := s.db.ExecContext(ctx, `DELETE FROM sessions`); err != nil {
		t.Fatal(err)
	}
	sessionActivityAndSignOutOthers(t, a)
}

func sessionActivityAndSignOutOthers(t *testing.T, a *AuthStore) { // D163
	t.Helper()
	ctx := context.Background()
	at := time.Date(2026, 12, 2, 10, 0, 0, 0, time.UTC)
	for _, h := range []string{"a", "b", "c"} {
		if err := a.InsertSession(ctx, auth.Session{IDHash: h, CSRFHash: "x", UserID: 1, Source: "web", CreatedAt: at, ActiveAt: at}); err != nil {
			t.Fatal(err)
		}
	}
	got, _, err := a.GetSession(ctx, "a")
	if err != nil || !got.CreatedAt.Equal(at) || !got.ActiveAt.Equal(at) || got.Source != "web" {
		t.Fatalf("%+v %v", got, err)
	}
	later := at.Add(2 * time.Hour)
	if err := a.MarkSessionActive(ctx, "a", later); err != nil {
		t.Fatal(err)
	}
	if got, _, _ := a.GetSession(ctx, "a"); !got.ActiveAt.Equal(later) || !got.CreatedAt.Equal(at) {
		t.Fatalf("activity moves the idle clock only: %+v", got)
	}
	n, err := a.EndOtherUserSessions(ctx, 1, "a")
	if err != nil || n != 2 {
		t.Fatalf("ended %d %v", n, err)
	}
	if _, _, err := a.GetSession(ctx, "a"); err != nil {
		t.Fatal("the kept session stays")
	}
	if _, _, err := a.GetSession(ctx, "b"); err == nil {
		t.Fatal("other sessions end")
	}
	if n, _ := a.EndOtherUserSessions(ctx, 1, "a"); n != 0 {
		t.Fatalf("again %d", n)
	}
}
