package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/analytics"
)

var _ analytics.StateStore = (*AnalyticsState)(nil)

// AnalyticsState keeps the state of the Analytics suggestions (migration 00060).
type AnalyticsState struct{ s *Store }

// AnalyticsState returns the suggestion state store of s.
func (s *Store) AnalyticsState() *AnalyticsState { return &AnalyticsState{s: s} }

func parseStored(id, state, until, applied string) analytics.Stored {
	st := analytics.Stored{ID: id, State: analytics.State(state)}
	st.HiddenUntil, _ = time.Parse(time.RFC3339Nano, until)
	st.AppliedAt, _ = time.Parse(time.RFC3339Nano, applied)
	return st
}

func zeroTimeText(t time.Time) string {
	if t.IsZero() {
		return ""
	}
	return fmtTime(t)
}

// Get returns the saved state of one suggestion; ok is false when it has none (open).
func (a *AnalyticsState) Get(ctx context.Context, id string) (analytics.Stored, bool, error) {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	var state, until, applied string
	err := a.s.rdb.QueryRowContext(ctx, `SELECT state, hidden_until, applied_at FROM analytics_suggestion_state WHERE suggestion_id = ?`, id).
		Scan(&state, &until, &applied)
	if errors.Is(err, sql.ErrNoRows) {
		return analytics.Stored{}, false, nil
	}
	if err != nil {
		return analytics.Stored{}, false, fmt.Errorf("analytics state get: %w", err)
	}
	return parseStored(id, state, until, applied), true, nil
}

// All returns every saved state by suggestion id.
func (a *AnalyticsState) All(ctx context.Context) (map[string]analytics.Stored, error) {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	rows, err := a.s.rdb.QueryContext(ctx, `SELECT suggestion_id, state, hidden_until, applied_at FROM analytics_suggestion_state`)
	if err != nil {
		return nil, fmt.Errorf("analytics state all: %w", err)
	}
	defer func() { _ = rows.Close() }()
	out := map[string]analytics.Stored{}
	for rows.Next() {
		var id, state, until, applied string
		if err := rows.Scan(&id, &state, &until, &applied); err != nil {
			return nil, fmt.Errorf("analytics state scan: %w", err)
		}
		out[id] = parseStored(id, state, until, applied)
	}
	return out, rows.Err()
}

// Put saves the state of a suggestion, replacing the earlier one.
func (a *AnalyticsState) Put(ctx context.Context, st analytics.Stored, now time.Time) error {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	_, err := a.s.db.ExecContext(ctx, `
INSERT INTO analytics_suggestion_state (suggestion_id, state, hidden_until, applied_at, updated_at) VALUES (?, ?, ?, ?, ?)
ON CONFLICT(suggestion_id) DO UPDATE SET state = excluded.state, hidden_until = excluded.hidden_until,
  applied_at = excluded.applied_at, updated_at = excluded.updated_at`,
		st.ID, string(st.State), zeroTimeText(st.HiddenUntil), zeroTimeText(st.AppliedAt), fmtTime(now))
	if err != nil {
		return fmt.Errorf("analytics state put: %w", err)
	}
	return nil
}

// Delete removes the saved state of a suggestion (it is open again).
func (a *AnalyticsState) Delete(ctx context.Context, id string) error {
	ctx, cancel := withDeadline(ctx)
	defer cancel()
	if _, err := a.s.db.ExecContext(ctx, `DELETE FROM analytics_suggestion_state WHERE suggestion_id = ?`, id); err != nil {
		return fmt.Errorf("analytics state delete: %w", err)
	}
	return nil
}
