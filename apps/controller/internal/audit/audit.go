// Package audit is the one writer of the audit log (observability R5.24 to
// R5.27). Every area that changes state calls Record, or RecordTx inside its
// own transaction, so the row and the change commit together (R5.25).
//
// How other areas use it:
//
//	rec := audit.New(db)                       // db is *store.Store
//	err := rec.Record(ctx, actor, "runner.add",
//	    audit.Target{Type: "runner", ID: id},
//	    map[string]any{"summary": "added runner r1", "os": "linux"})
//
//	// In the same transaction as the change (preferred):
//	err := db.WithTx(ctx, func(tx *store.Tx) error {
//	    ... the change ...
//	    return audit.RecordTx(tx, actor, "runner.add", target, details)
//	})
//
// A failed audit write returns an error. The caller must then refuse the
// change: the audit log fails closed. A change that was refused (for example a
// forbidden action) is recorded with RecordRefused.
//
// The actor comes from the request: the auth layer calls WithActor, handlers
// call ActorFrom. Details are redacted: a key that looks like a secret is
// replaced by "[redacted]" and long strings are cut. Never put a secret value
// in details.
//
// The package has no update or delete path. Only Prune, the retention job's
// entry, removes rows, and it writes its own row with the count (R5.26).
package audit

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"sync/atomic"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/store"
)

// Sources of a change (R5.24).
const (
	SourceWeb    = "web"
	SourceCLI    = "cli"
	SourceTray   = "tray"
	SourceAPI    = "api"
	SourceSystem = "system"
	SourceAgent  = "agent"
)

// Results of a change (R5.24).
const (
	ResultDone    = "done"
	ResultRefused = "refused"
)

// Actor says who made a change.
type Actor struct {
	// Login is the GitHub login, "system", or the machine name for agent actions.
	Login string
	// ID is the GitHub user id, or empty.
	ID string
	// Source is one of the Source constants.
	Source string
}

// System is the actor of work the controller starts itself.
var System = Actor{Login: "system", Source: SourceSystem}

// Target names what a change touched.
type Target struct {
	Type string
	ID   string
}

// Recorder is what other areas depend on, so tests can swap it.
type Recorder interface {
	Record(ctx context.Context, actor Actor, action string, target Target, details map[string]any) error
	RecordRefused(ctx context.Context, actor Actor, action string, target Target, details map[string]any) error
}

type actorKey struct{}

// WithActor returns ctx carrying the actor of the request.
func WithActor(ctx context.Context, a Actor) context.Context {
	return context.WithValue(ctx, actorKey{}, a)
}

// ActorFrom returns the actor of ctx, or System when none was set.
func ActorFrom(ctx context.Context) Actor {
	if a, ok := ctx.Value(actorKey{}).(Actor); ok && a.Login != "" {
		return a
	}
	return System
}

type coveredKey struct{}

// WithCovered marks ctx as work whose caller writes the one audit row itself (the Doctor fix engine, D201).
// A service that would write its own row for the same change checks Covered and skips it.
func WithCovered(ctx context.Context) context.Context {
	return context.WithValue(ctx, coveredKey{}, true)
}

// Covered says whether the caller of ctx writes the audit row for this change.
func Covered(ctx context.Context) bool {
	v, _ := ctx.Value(coveredKey{}).(bool)
	return v
}

// Log writes and reads the audit log.
type Log struct {
	db *store.Store
}

// New returns the audit log over db.
func New(db *store.Store) *Log { return &Log{db: db} }

var _ Recorder = (*Log)(nil)

// Record appends a row with result "done".
func (l *Log) Record(ctx context.Context, actor Actor, action string, target Target, details map[string]any) error {
	e, err := entry(actor, action, target, details, ResultDone)
	if err != nil {
		return err
	}
	_, err = l.db.InsertAudit(ctx, e)
	return err
}

// RecordRefused appends a row with result "refused".
func (l *Log) RecordRefused(ctx context.Context, actor Actor, action string, target Target, details map[string]any) error {
	e, err := entry(actor, action, target, details, ResultRefused)
	if err != nil {
		return err
	}
	_, err = l.db.InsertAudit(ctx, e)
	return err
}

// RecordTx appends a row with result "done" inside tx. If it fails, return its
// error from the WithTx callback so the change rolls back.
func RecordTx(tx *store.Tx, actor Actor, action string, target Target, details map[string]any) error {
	e, err := entry(actor, action, target, details, ResultDone)
	if err != nil {
		return err
	}
	_, err = tx.InsertAudit(e)
	return err
}

func entry(actor Actor, action string, target Target, details map[string]any, result string) (store.AuditEntry, error) {
	if strings.TrimSpace(action) == "" {
		return store.AuditEntry{}, errors.New("audit: action is required")
	}
	if actor.Login == "" {
		actor = System
	}
	if actor.Source == "" {
		actor.Source = SourceSystem
	}
	raw, err := json.Marshal(Redact(details))
	if err != nil {
		return store.AuditEntry{}, fmt.Errorf("audit: details: %w", err)
	}
	return store.AuditEntry{
		Actor: actor.Login, ActorID: actor.ID, Source: actor.Source, Action: action,
		TargetType: target.Type, TargetID: target.ID, Detail: string(raw), Result: result,
	}, nil
}

var secretKey = regexp.MustCompile(`(?i)(private[-_]?key|secret|token|password|passwd|credential|api[-_]?key)`)

const maxValueLen = 500

var scrub atomic.Pointer[func(string) string]

// SetRedactor puts the process redactor in front of the audit log (R6.5): every
// string in the details passes it before it is stored. Nil removes it.
func SetRedactor(f func(string) string) {
	if f == nil {
		scrub.Store(nil)
		return
	}
	scrub.Store(&f)
}

// Redact returns a copy of details safe to store: values under secret-looking
// keys become "[redacted]", long strings are cut, nested maps are walked.
func Redact(details map[string]any) map[string]any {
	if details == nil {
		return map[string]any{}
	}
	out := make(map[string]any, len(details))
	for k, v := range details {
		out[k] = redactValue(k, v)
	}
	return out
}

func redactValue(key string, v any) any {
	if secretKey.MatchString(key) {
		return "[redacted]"
	}
	switch x := v.(type) {
	case string:
		if f := scrub.Load(); f != nil {
			x = (*f)(x)
		}
		if len(x) > maxValueLen {
			return x[:maxValueLen] + "…"
		}
		return x
	case map[string]any:
		return Redact(x)
	default:
		return v
	}
}

// Event is one audit row as shown to a reader.
type Event struct {
	ID         int64
	At         time.Time
	Actor      string
	ActorID    string
	Source     string
	Action     string
	TargetType string
	TargetID   string
	Summary    string
	// Sentence is the row in plain words (Sentence in words.go).
	Sentence string
	// Kind is KindMachine for a row an agent reported, else KindPerson.
	Kind   string
	Result string
}

// Kinds of row, for the audit page: what people did, and the machine reports:
// what the machines' agents reported and what crsp did on its own (timers, job
// reconcile, the listener gate: owner D196).
const (
	KindPerson  = "person"
	KindMachine = "machine"
)

// KindOf says which kind a row with this source is: an agent's report and crsp's
// own work (source system) are machine reports.
func KindOf(source string) string {
	if source == SourceAgent || source == SourceSystem {
		return KindMachine
	}
	return KindPerson
}

// Filter narrows List: who, action, target and time (R5.27).
type Filter struct {
	Actor, Action, TargetType, TargetID string
	// Kind is KindPerson, KindMachine, or "" for both.
	Kind     string
	From, To time.Time
	Cursor   string
	Limit    int
}

// Page is one page of events, newest first.
type Page struct {
	Items      []Event
	NextCursor string
}

// MaxPage is the largest page List returns.
const MaxPage = 200

// ErrBadKind is returned for a kind other than person or machine.
var ErrBadKind = errors.New("audit: kind must be person or machine")

// ErrBadCursor is returned for a cursor List did not hand out.
var ErrBadCursor = errors.New("audit: bad cursor")

// List returns events newest first.
func (l *Log) List(ctx context.Context, f Filter) (Page, error) {
	limit := f.Limit
	if limit <= 0 {
		limit = 50
	}
	if limit > MaxPage {
		limit = MaxPage
	}
	if f.Kind != "" && f.Kind != KindPerson && f.Kind != KindMachine {
		return Page{}, ErrBadKind
	}
	var before int64
	if f.Cursor != "" {
		n, err := strconv.ParseInt(f.Cursor, 10, 64)
		if err != nil || n <= 0 {
			return Page{}, ErrBadCursor
		}
		before = n
	}
	rows, err := l.db.ListAudit(ctx, store.AuditFilter{
		Actor: f.Actor, Action: f.Action, TargetType: f.TargetType, TargetID: f.TargetID, Kind: f.Kind,
		From: f.From, To: f.To, BeforeID: before, Limit: limit + 1,
	})
	if err != nil {
		return Page{}, err
	}
	names := l.machineNames(ctx, rows)
	var page Page
	if len(rows) > limit {
		rows = rows[:limit]
		page.NextCursor = strconv.FormatInt(rows[len(rows)-1].ID, 10)
	}
	for _, r := range rows {
		page.Items = append(page.Items, Event{
			ID: r.ID, At: r.At, Actor: r.Actor, ActorID: r.ActorID, Source: r.Source, Action: r.Action,
			TargetType: r.TargetType, TargetID: r.TargetID, Summary: Summary(r.Detail), Result: r.Result,
			Kind: KindOf(r.Source),
			Sentence: Sentence(WordsInput{Actor: r.Actor, Action: r.Action, TargetType: r.TargetType,
				TargetID: r.TargetID, DetailJSON: r.Detail, Result: r.Result, MachineName: names[r.TargetID]}),
		})
	}
	return page, nil
}

// Get returns one event by id, as List shows it; false when the row is gone (pruned).
func (l *Log) Get(ctx context.Context, id int64) (Event, bool, error) {
	page, err := l.List(ctx, Filter{Cursor: strconv.FormatInt(id+1, 10), Limit: 1})
	if err != nil || len(page.Items) == 0 || page.Items[0].ID != id {
		return Event{}, false, err
	}
	return page.Items[0], true, nil
}

// machineNames resolves, at read time, the current name of every machine the rows
// touch (owner D197). A removed machine keeps its last known name; an unknown id
// has no entry, and the sentence falls back to the id. Names are never stored in rows.
func (l *Log) machineNames(ctx context.Context, rows []store.AuditRow) map[string]string {
	var ids []string
	seen := map[string]bool{}
	for _, r := range rows {
		if r.TargetType == "machine" && r.TargetID != "" && !seen[r.TargetID] {
			seen[r.TargetID] = true
			ids = append(ids, r.TargetID)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	names, err := l.db.MachineNames(ctx, ids)
	if err != nil {
		return nil // the sentence falls back to the id; a failed lookup never hides the log
	}
	return names
}

// Summary turns stored details into one short line: the "summary" key when
// there is one, else the "detail" text alone (the auth area stores its note
// under that key), else "key=value" pairs in key order.
func Summary(detailJSON string) string {
	var m map[string]any
	if err := json.Unmarshal([]byte(detailJSON), &m); err != nil || len(m) == 0 {
		return ""
	}
	if s, ok := m["summary"].(string); ok && s != "" {
		return s
	}
	if len(m) == 1 {
		if d, ok := m["detail"].(string); ok {
			return d
		}
	}
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	parts := make([]string, 0, len(keys))
	for _, k := range keys {
		parts = append(parts, fmt.Sprintf("%s=%v", k, m[k]))
	}
	return strings.Join(parts, ", ")
}

// Prune deletes rows older than cutoff and, when it deleted any, writes its own
// row with the count (R5.26). It is the only deleting path.
func (l *Log) Prune(ctx context.Context, cutoff time.Time) (int64, error) {
	n, err := l.db.DeleteAuditBefore(ctx, cutoff)
	if err != nil || n == 0 {
		return n, err // an hourly run that deletes nothing writes nothing
	}
	err = l.Record(ctx, System, "audit.retention", Target{Type: "audit_log"}, map[string]any{
		"summary": fmt.Sprintf("deleted %d audit rows older than %s", n, cutoff.UTC().Format("2006-01-02")),
		"deleted": n,
	})
	return n, err
}
