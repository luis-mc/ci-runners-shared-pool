package container

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// FailedKeyBackoff is how long a key that failed is not tried again when
// nothing about it changed (IMG7).
const FailedKeyBackoff = time.Hour

// Want is the image one pool of this machine should run: the shared Linux
// image is the base plus the union of the layer sets of the repositories the
// machine serves (decision D216). Persistent is the machine's persistent
// pool; otherwise Owner and Repo name a job pool.
type Want struct {
	Owner, Repo string
	Persistent  bool
	Spec        backend.ImageSpec
}

func (w Want) pool() string {
	if w.Persistent {
		return PersistentPool
	}
	return PoolName(w.Owner, w.Repo)
}

// ReconcileResult says what one reconcile did, in words a console can show.
type ReconcileResult struct {
	Pool     string
	From, To string
	// Action is one of: current (nothing to do), built (the image is ready
	// for the first runner), swapped, waiting (a job still runs; tried again
	// later), skipped (the key failed before and nothing changed), failed.
	Action  string
	Message string
}

// reconcileState is what the reconciler remembers on one machine.
type reconcileState struct {
	mu     sync.Mutex
	failed map[string]failedKey // pool + "|" + key
	busy   map[string]bool      // pool -> a reconcile is in flight
	last   map[string]Want      // pool -> the last want seen
	limits *Limits              // caps of the persistent pool's last start
}

type failedKey struct {
	at     time.Time
	reason string
}

func (s *reconcileState) limitsOr(def Limits) Limits {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.limits != nil {
		return *s.limits
	}
	return def
}

// remember keeps the last want of a pool, so a trigger that knows only the
// layers (the console's "add layer") can rebuild the same pool.
func (b *Backend) remember(w Want, limits *Limits) {
	b.rec.mu.Lock()
	defer b.rec.mu.Unlock()
	if b.rec.last == nil {
		b.rec.last = map[string]Want{}
	}
	b.rec.last[w.pool()] = w
	if limits != nil {
		l := *limits
		b.rec.limits = &l
	}
}

// LastWant gives the last want of the persistent pool, when a runner started on it.
func (b *Backend) LastWant() (Want, bool) {
	b.rec.mu.Lock()
	defer b.rec.mu.Unlock()
	w, ok := b.rec.last[PersistentPool]
	return w, ok
}

// Reconcile brings one pool to the image of its want (IMG7). It compares the
// wanted key with the key label of the running container:
//
//   - equal: nothing to do;
//   - no container yet: the image is built (or pulled) now, so the first job
//     does not wait for it;
//   - different: the image is built aside while the old one serves jobs, then
//     Refresh drains (a job is never cut, R5.35, R6.4) and swaps; a swap that
//     cannot start puts the old image back.
//
// A key that failed is not tried again until the key changes or
// FailedKeyBackoff has passed; the result keeps the reason. A drain that
// times out is no failure: the next pass tries again.
func (b *Backend) Reconcile(ctx context.Context, w Want, drain runners.Drain) (ReconcileResult, error) {
	pool := w.pool()
	key := b.KeyFor(w.Spec)
	res := ReconcileResult{Pool: pool, To: key}
	if err := b.claimLock(ctx); err != nil {
		res.Action, res.Message = "waiting", err.Error()
		return res, nil
	}
	exists, _, oldKey, err := b.poolState(ctx, pool)
	if err != nil {
		res.Action, res.Message = "failed", "the pool cannot be read: "+err.Error()
		return res, err
	}
	res.From = oldKey
	if exists && oldKey == key {
		res.Action, res.Message = "current", "the pool already runs image "+key
		return res, nil
	}
	fk := pool + "|" + key
	b.rec.mu.Lock()
	if f, ok := b.rec.failed[fk]; ok && b.now().Sub(f.at) < FailedKeyBackoff {
		b.rec.mu.Unlock()
		res.Action = "skipped"
		res.Message = fmt.Sprintf("image %s failed before (%s); it is tried again when something changes or at %s", key, f.reason, f.at.Add(FailedKeyBackoff).UTC().Format("15:04 UTC"))
		return res, nil
	}
	if b.rec.busy[pool] {
		b.rec.mu.Unlock()
		res.Action, res.Message = "waiting", "a rebuild of this pool is already running"
		return res, nil
	}
	if b.rec.busy == nil {
		b.rec.busy = map[string]bool{}
	}
	b.rec.busy[pool] = true
	b.rec.mu.Unlock()
	defer func() {
		b.rec.mu.Lock()
		delete(b.rec.busy, pool)
		b.rec.mu.Unlock()
	}()
	// The new image waits for its swap: no prune takes it away meanwhile.
	defer b.protect(key)()
	if oldKey != "" {
		defer b.protect(oldKey)()
	}

	fail := func(msg string, err error) (ReconcileResult, error) {
		b.rec.mu.Lock()
		if b.rec.failed == nil {
			b.rec.failed = map[string]failedKey{}
		}
		b.rec.failed[fk] = failedKey{at: b.now(), reason: msg}
		b.rec.mu.Unlock()
		res.Action, res.Message = "failed", msg
		b.log("reconcile", pool+": "+msg)
		return res, err
	}
	if !exists {
		if _, err := b.PrepareImage(ctx, w.Spec); err != nil {
			return fail("the image "+key+" was not built: "+err.Error(), err)
		}
		res.Action, res.Message = "built", "image "+key+" is ready for the first runner"
		b.clearFailed(pool)
		b.pruneAfter(ctx)
		return res, nil
	}
	var rr RefreshResult
	if w.Persistent {
		rr, err = b.RefreshPersistent(ctx, w.Spec, drain)
	} else {
		rr, err = b.Refresh(ctx, w.Owner, w.Repo, w.Spec, drain)
	}
	if err != nil {
		if runners.IsDrainTimeout(err) {
			res.Action, res.Message = "waiting", "a job still runs; the pool moves to image "+key+" when it is idle"
			return res, nil
		}
		msg := rr.Message
		if msg == "" {
			msg = err.Error()
		}
		return fail(msg, err)
	}
	res.Message = rr.Message
	res.Action = "current"
	if rr.Swapped {
		res.Action = "swapped"
	}
	b.clearFailed(pool)
	b.pruneAfter(ctx)
	return res, nil
}

// clearFailed forgets the failed keys of a pool after a success.
func (b *Backend) clearFailed(pool string) {
	b.rec.mu.Lock()
	defer b.rec.mu.Unlock()
	for k := range b.rec.failed {
		if strings.HasPrefix(k, pool+"|") {
			delete(b.rec.failed, k)
		}
	}
}

// pruneAfter prunes the images after a build or a swap (the disk budget, the
// count per OS; images in use and the ones waiting for a swap stay).
func (b *Backend) pruneAfter(ctx context.Context) {
	if _, err := b.PruneImages(ctx, 0); err != nil {
		b.log("reconcile", "the images were not pruned: "+err.Error())
	}
}

// ReconcileAll reconciles every want, one after the other, and returns one
// result each. It is the pass the agent runs on every trigger: a scan result
// that changes a layer set, a crsp update (new build hash), a pin move, an
// extras change, a new machine or pool.
func (b *Backend) ReconcileAll(ctx context.Context, wants []Want, drain runners.Drain) []ReconcileResult {
	out := make([]ReconcileResult, 0, len(wants))
	for _, w := range wants {
		b.remember(w, nil)
		r, _ := b.Reconcile(ctx, w, drain)
		out = append(out, r)
	}
	return out
}

// Rebuild is the trigger of the console's "add layer": the persistent pool is
// reconciled to the layers it is given (the base plus the machine's layer
// set), on the caps and the extras of its last start. It returns at once; the
// work goes on in the background. Nothing happens on a machine whose
// persistent pool has not started a runner yet: the first start builds the
// right image itself.
func (b *Backend) Rebuild(ctx context.Context, layers []string, drain runners.Drain) (started bool, err error) {
	w, ok := b.LastWant()
	if !ok {
		return false, nil
	}
	w.Spec.Layers = runners.NormalizeLayers(layers)
	b.remember(w, nil)
	go func() { //nolint:gosec // the work outlives the request that asked for it
		bg := context.WithoutCancel(ctx)
		_, _ = b.Reconcile(bg, w, drain)
	}()
	return true, nil
}

// PersistentBuilt says whether the image of the persistent pool has a layer.
func (b *Backend) PersistentBuilt(ctx context.Context, layer string) (bool, error) {
	exists, _, key, err := b.poolState(ctx, PersistentPool)
	if err != nil || !exists || key == "" {
		return false, err
	}
	res, err := b.run(ctx, "image", "inspect", "--format", `{{index .Config.Labels "`+labelLayers+`"}}`, ImageTag(key))
	if err != nil || res.ExitCode != 0 {
		return false, err
	}
	for _, l := range strings.Split(strings.TrimSpace(res.Stdout), ",") {
		if l == layer {
			return true, nil
		}
	}
	return false, nil
}

// RebuildDrainTimeout bounds how long a rebuild waits for the pool to be idle.
const RebuildDrainTimeout = 12 * time.Hour

// RebuildPoolImage implements agent.PoolImageRunner over Rebuild.
func (b *Backend) RebuildPoolImage(ctx context.Context, layers []string) (bool, error) {
	return b.Rebuild(ctx, layers, runners.Drain{Timeout: RebuildDrainTimeout})
}

// PoolImageHasLayer implements agent.PoolImageRunner over PersistentBuilt.
func (b *Backend) PoolImageHasLayer(ctx context.Context, layer string) (bool, error) {
	return b.PersistentBuilt(ctx, layer)
}

// WantsKnown gives the wants this machine can name without being told: the
// persistent pool's last want, else the layers, extras and arch the running
// pool's image was built with. A crsp update, a pin move or a new build hash
// then shows as a key mismatch against the same layers (IMG7).
func (b *Backend) WantsKnown(ctx context.Context) []Want {
	if w, ok := b.LastWant(); ok {
		return []Want{w}
	}
	exists, _, key, err := b.poolState(ctx, PersistentPool)
	if err != nil || !exists || key == "" {
		return nil
	}
	res, err := b.run(ctx, "image", "inspect", "--format",
		`{{index .Config.Labels "`+labelLayers+`"}}|{{index .Config.Labels "`+labelExtras+`"}}|{{index .Config.Labels "`+labelArch+`"}}`, ImageTag(key))
	if err != nil || res.ExitCode != 0 {
		return nil
	}
	f := strings.SplitN(strings.TrimSpace(res.Stdout), "|", 3)
	if len(f) < 3 {
		return nil
	}
	split := func(s string) []string {
		if s == "" {
			return nil
		}
		return strings.Split(s, ",")
	}
	return []Want{{Persistent: true, Spec: backend.ImageSpec{OS: "linux", Arch: f[2], Layers: split(f[0]), Extras: split(f[1])}}}
}

// ReconcileKnown reconciles the wants of WantsKnown. A drain that has to wait
// for a job waits up to RebuildDrainTimeout.
func (b *Backend) ReconcileKnown(ctx context.Context) []ReconcileResult {
	return b.ReconcileAll(ctx, b.WantsKnown(ctx), runners.Drain{Timeout: RebuildDrainTimeout})
}

// ReconcileLoop runs ReconcileKnown now and then every `every` until ctx ends:
// the trigger for a crsp update, a pin move and an extras change.
func (b *Backend) ReconcileLoop(ctx context.Context, every time.Duration) {
	if every <= 0 {
		every = 10 * time.Minute
	}
	t := time.NewTicker(every)
	defer t.Stop()
	for {
		for _, r := range b.ReconcileKnown(ctx) {
			if r.Action != "current" && r.Message != "" {
				b.log("reconcile", r.Pool+": "+r.Message)
			}
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}
