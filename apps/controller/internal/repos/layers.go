package repos

// Layers from job needs (CRSP522, runners R5.32, R5.44). The Needs scan finds
// the optional pool layers a repository's jobs need; this file fills their
// state from the layer adder, adds a layer on one press (AddNeedLayer), and in
// the Automatic mode (the default, IMG8) adds it itself with no click: route
// files at once, route image by a build aside that the pool switches to when it
// is idle. A scan never turns a layer on.

import (
	"context"
	"errors"
	"slices"
	"sort"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/needs"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/poollayers"
)

// Modes of Layers from job needs (settings.LayersOffer is "Ask first", LayersAutomatic).
const (
	LayersOffer     = "offer"
	LayersAutomatic = "automatic"
)

// Outcomes of AddNeedLayer (RepositoryNeedLayerResult.outcome).
const (
	LayerOutcomeAdding         = "adding"
	LayerOutcomeOn             = "on"
	LayerOutcomeRebuildStarted = "rebuild_started"
	LayerOutcomeRefused        = "refused"
)

// LayersModeStore keeps the setting Layers from job needs.
// (*settings.Service) implements it.
type LayersModeStore interface {
	LayersMode(ctx context.Context) (string, error)
	SetLayersMode(ctx context.Context, actor audit.Actor, mode string) error
}

// FileReader reads one file of a repository; an empty ref reads the default
// branch. (*github.REST) implements it; a client without it reads no
// package.json.
type FileReader interface {
	GetFileAt(ctx context.Context, installationID int64, owner, repo, filePath, ref string) ([]byte, error)
}

// NeedLayer is what one press of Add layer did (CRSP522).
type NeedLayer struct {
	Outcome string
	// Reason says why a press was refused, in one plain sentence.
	Reason string
	Mode   string
	Report NeedsReport
}

// LayerWait is an open layer need: a queued job of one of its jobs waits for
// the layer (wait_reason missing_layer).
type LayerWait struct {
	Layer, Title, NeedID, Route, State string
	Need                               needs.Need
}

type layerDeps struct {
	adder poollayers.Adder
	mode  LayersModeStore
}

// SetLayerAdder sets who adds layers to running pools; nil means a layer need
// is an offer only (state off) and a press is refused.
func (s *Service) SetLayerAdder(a poollayers.Adder) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.layers.adder = a
}

// SetLayersMode sets where the setting Layers from job needs is kept; nil
// means offer.
func (s *Service) SetLayersMode(m LayersModeStore) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.layers.mode = m
}

func (s *Service) layerDeps() layerDeps {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.layers
}

// layersMode is the setting now; offer when it is not kept or cannot be read.
func (s *Service) layersMode(ctx context.Context) string {
	m := s.layerDeps().mode
	if m == nil {
		return LayersOffer
	}
	v, err := m.LayersMode(ctx)
	if err != nil || v != LayersAutomatic {
		return LayersOffer
	}
	return LayersAutomatic
}

// layerDefs are the optional layers and the runs-on labels that ask for them,
// by their runners id.
func layerDefs() []needs.LayerDef {
	out := make([]needs.LayerDef, 0, len(container.Layers))
	for _, l := range container.Layers {
		out = append(out, needs.LayerDef{ID: poollayers.NormalLayerID(l.Name), Labels: append([]string{}, l.Labels...)})
	}
	return out
}

// layerTitle is the title the Images screen gives a layer.
func layerTitle(id string) string {
	for _, l := range container.Layers {
		if poollayers.NormalLayerID(l.Name) == id {
			return l.Title
		}
	}
	return id
}

// packageJSON reads the repository's root package.json; nil when it has none
// or it cannot be read (the scan then finds Playwright in the steps only).
func (s *Service) packageJSON(ctx context.Context, r Repository) []byte {
	fr, ok := s.cfg.GitHub.(FileReader)
	if !ok {
		return nil
	}
	b, err := fr.GetFileAt(github.Background(ctx), r.InstallationID, r.Owner, r.Name, "package.json", "")
	if err != nil {
		return nil
	}
	return b
}

// layerMachines are the Linux machines whose runners serve the repository; when
// none does yet, every Linux machine of the pool.
func layerMachines(p needs.Pool) []string {
	set := map[string]bool{}
	for _, ru := range p.Runners {
		if ru.ForRepo && ru.OS == "linux" && ru.MachineID != "" && ru.State != "removing" {
			set[ru.MachineID] = true
		}
	}
	if len(set) == 0 {
		for _, m := range p.Machines {
			if m.OS == "linux" || m.ContainerOS == "linux" {
				set[m.ID] = true
			}
		}
	}
	out := make([]string, 0, len(set))
	for id := range set {
		out = append(out, id)
	}
	sort.Strings(out)
	return out
}

// fillLayers puts the state of every layer the record's needs ask for on the
// pool. Without an adder each is off (an offer only). With cached (a list row)
// the machines are not asked: the last state read is used and a new read runs
// beside the caller; a layer never read yet is off until it is (CRSP657).
func (s *Service) fillLayers(ctx context.Context, rec needs.Record, pool *needs.Pool, cached bool) {
	var ids []string
	for _, n := range rec.Needs {
		if n.Layer != "" {
			ids = append(ids, n.Layer)
		}
	}
	if len(ids) == 0 {
		return
	}
	d := s.layerDeps()
	machines := layerMachines(*pool)
	pool.Layers = map[string]needs.LayerNeed{}
	for _, id := range ids {
		st := needs.LayerNeed{ID: id, Title: layerTitle(id), Route: poollayers.RouteOf(id).Route, State: needs.LayerOff}
		switch {
		case d.adder == nil:
		case cached:
			if got, ok := s.cachedLayerStatus(ctx, d.adder, id, machines); ok {
				st = withStatus(st, got)
			}
		default:
			if got, err := d.adder.Status(ctx, id, machines); err == nil {
				s.layerSt.remember(layerStateKey(id, machines), got, s.cfg.Now())
				st = withStatus(st, got)
			}
		}
		pool.Layers[id] = st
	}
}

// layersWithoutClick, in the Automatic mode, takes the button off every layer
// need crsp is applying itself (IMG8): the row says what is happening, in the
// states Building image, Switching when idle and On. Only a failed launch check
// keeps its action, which the page shows as Try again.
func (s *Service) layersWithoutClick(ctx context.Context, results []needs.Result) {
	if s.layerDeps().adder == nil || s.layersMode(ctx) != LayersAutomatic {
		return
	}
	for i := range results {
		r := &results[i]
		l := r.Layer
		if l == nil || l.State == needs.LayerOn || l.State == needs.LayerCheckFailed {
			continue
		}
		r.Action = needs.ActNone
		if r.Status == needs.NeedsFix {
			// crsp applies it itself: nothing is asked of the user (CRSP629).
			r.Status = needs.GettingReady
		}
		name := needs.LayerWord(l.ID)
		switch {
		case l.State == needs.LayerWaitsIdle:
			r.Problem = "Switching when idle: the image has " + name + " layer and the pool moves to it when no job runs."
		case l.Route == needs.RouteImage:
			r.Problem = needs.GettingReadyWords(name)
		case l.State == needs.LayerChecking:
			r.Problem = "Checking that a browser starts."
		}
	}
}

func withStatus(st needs.LayerNeed, got poollayers.Status) needs.LayerNeed {
	if got.Route != "" {
		st.Route = got.Route
	}
	if got.State != "" {
		st.State = got.State
	}
	st.Reason, st.PlaywrightVersion = got.Reason, got.PlaywrightVersion
	st.RunnersRestarted, st.RunnersTotal = got.RunnersRestarted, got.RunnersTotal
	st.Build = got.Build
	return st
}

func actorOf(p auth.Principal) audit.Actor {
	a := audit.Actor{Login: p.Login, Source: p.Source}
	if p.UserID != 0 {
		a.ID = strconv.FormatInt(p.UserID, 10)
	}
	return a
}

// systemPrincipal is who the Automatic mode acts as.
var systemPrincipal = auth.Principal{Login: "system", Role: auth.RoleAdmin, Source: audit.SourceSystem}

// AddNeedLayer adds the pool layer of an add_layer or rebuild_for_layer need
// to every Linux pool that serves the repository (CRSP522). always also sets
// Layers from job needs to automatic. A need with neither action, or one the
// pool changed since it was read, is ErrNotFixable; a layer already on
// answers on. The adder never lowers a pinned Playwright version (R5.44).
func (s *Service) AddNeedLayer(ctx context.Context, p auth.Principal, repoID int64, needID string, always bool) (NeedLayer, error) {
	if err := auth.Require(p, auth.RoleAdmin); err != nil {
		return NeedLayer{}, err
	}
	rep, machines, err := s.needsMatched(ctx, repoID)
	if err != nil {
		return NeedLayer{}, err
	}
	var res *needs.Result
	for i, r := range rep.Results {
		if needs.ID(r.Key) == needID {
			res = &rep.Results[i]
		}
	}
	if res == nil || res.Layer == nil {
		return NeedLayer{}, ErrNotFixable
	}
	actor := actorOf(p)
	if always {
		if m := s.layerDeps().mode; m != nil {
			if err := m.SetLayersMode(ctx, actor, LayersAutomatic); err != nil {
				return NeedLayer{}, err
			}
			s.cfg.Audit.Audit(ctx, p, "repository.layers_mode", "repository", rep.Repository.FullName,
				"Layers from job needs is now Automatic. Change it in Settings, Pool.")
		}
	}
	out := NeedLayer{Outcome: LayerOutcomeOn}
	if res.Layer.State != needs.LayerOn {
		if res.Action != needs.ActAddLayer && res.Action != needs.ActRebuildForLayer {
			return NeedLayer{}, ErrNotFixable
		}
		out.Outcome, out.Reason = s.addLayer(ctx, p, rep.Repository, *res.Layer, machines, "")
	}
	out.Mode = s.layersMode(ctx)
	if out.Report, err = s.Needs(ctx, repoID); err != nil {
		return NeedLayer{}, err
	}
	return out, nil
}

// addLayer calls the adder and audits what it started; history is the
// audit detail of an Automatic add ("" for a press).
func (s *Service) addLayer(ctx context.Context, p auth.Principal, r Repository, l needs.LayerNeed, machines []string, history string) (outcome, reason string) {
	a := s.layerDeps().adder
	if a == nil {
		return LayerOutcomeRefused, "Could not add " + needs.LayerWord(l.ID) + " layer. This controller cannot add layers to a running pool."
	}
	st, err := a.Add(ctx, actorOf(p), l.ID, machines)
	if err != nil {
		why := strings.TrimSuffix(strings.TrimSpace(err.Error()), ".")
		return LayerOutcomeRefused, "Could not add " + needs.LayerWord(l.ID) + " layer. " + upperFirst(why) + "."
	}
	route := st.Route
	if route == "" {
		route = l.Route
	}
	detail := history
	if detail == "" {
		detail = "Added " + needs.LayerWord(l.ID) + " layer for " + r.FullName + "."
	}
	s.cfg.Audit.Audit(ctx, p, "repository.layer_added", "repository", r.FullName, detail)
	switch {
	case st.State == needs.LayerOn:
		return LayerOutcomeOn, ""
	case route == needs.RouteImage:
		return LayerOutcomeRebuildStarted, ""
	}
	return LayerOutcomeAdding, ""
}

func upperFirst(s string) string {
	if s == "" {
		return s
	}
	return strings.ToUpper(s[:1]) + s[1:]
}

// AutoAddLayers runs the Automatic mode for every repository whose pool is on
// (the periodic pass; a scan runs it for its repository). It does nothing in
// the Ask first mode. One image serves a machine, so what a machine gets is
// the union of the layers every opted-in repository it serves needs (D216):
// each layer is added once per machine, whichever repositories ask for it.
func (s *Service) AutoAddLayers(ctx context.Context) error {
	if s.layerDeps().adder == nil || s.layersMode(ctx) != LayersAutomatic {
		return nil
	}
	on := true
	rs, err := s.cfg.Store.ListRepositories(ctx, ListFilter{Pool: &on})
	if err != nil {
		return err
	}
	var errs []error
	var wants []layerWant
	for _, r := range rs {
		if err := ctx.Err(); err != nil {
			return err
		}
		w, err := s.wantedLayers(ctx, r.ID)
		if err != nil {
			errs = append(errs, err)
			continue
		}
		wants = append(wants, w...)
	}
	for _, u := range unionLayers(wants) {
		s.addUnion(ctx, u)
	}
	return errors.Join(errs...)
}

// layerWant is a layer one repository's jobs need that its machines lack.
type layerWant struct {
	repo     Repository
	layer    needs.LayerNeed
	machines []string
}

// layerUnion is a layer one machine needs, with the repositories that ask.
type layerUnion struct {
	machine string
	layer   needs.LayerNeed
	repos   []string
}

// unionLayers is the layer set of each machine: every layer any repository it
// serves needs, once, in a stable order.
func unionLayers(wants []layerWant) []layerUnion {
	idx := map[string]*layerUnion{}
	var keys []string
	for _, w := range wants {
		for _, m := range w.machines {
			k := m + "|" + w.layer.ID
			u, ok := idx[k]
			if !ok {
				u = &layerUnion{machine: m, layer: w.layer}
				idx[k] = u
				keys = append(keys, k)
			}
			if !slices.Contains(u.repos, w.repo.FullName) {
				u.repos = append(u.repos, w.repo.FullName)
			}
		}
	}
	sort.Strings(keys)
	out := make([]layerUnion, 0, len(keys))
	for _, k := range keys {
		out = append(out, *idx[k])
	}
	return out
}

func (s *Service) addUnion(ctx context.Context, u layerUnion) {
	sort.Strings(u.repos)
	history := "Added " + needs.LayerWord(u.layer.ID) + " layer for " + strings.Join(u.repos, ", ") + ": its jobs need it."
	_, _ = s.addLayer(ctx, systemPrincipal, Repository{FullName: strings.Join(u.repos, ", ")}, u.layer, []string{u.machine}, history)
}

// wantedLayers are the layers the repository's jobs need and its machines
// lack. The image route has no idle gate: the image builds aside and the pool
// switches to it when it is idle (IMG7). A failed launch check is left for a
// person.
func (s *Service) wantedLayers(ctx context.Context, repoID int64) ([]layerWant, error) {
	rep, machines, err := s.needsMatched(ctx, repoID)
	if err != nil {
		return nil, err
	}
	var out []layerWant
	for _, r := range rep.Results {
		l := r.Layer
		if l == nil || (l.State != needs.LayerOff && l.State != needs.LayerWaitsIdle) {
			continue
		}
		out = append(out, layerWant{repo: rep.Repository, layer: *l, machines: machines})
	}
	return out, nil
}

// autoLayers adds, in the Automatic mode, every layer the repository's jobs
// need and its pools lack, files route and image route alike.
func (s *Service) autoLayers(ctx context.Context, repoID int64) error {
	if s.layerDeps().adder == nil || s.layersMode(ctx) != LayersAutomatic {
		return nil
	}
	w, err := s.wantedLayers(ctx, repoID)
	if err != nil {
		return err
	}
	for _, u := range unionLayers(w) {
		s.addUnion(ctx, u)
	}
	return nil
}

// OpenLayerNeeds are the layer needs of a repository that are not on yet,
// from the stored scan (it never calls GitHub). A repository never scanned
// has none.
func (s *Service) OpenLayerNeeds(ctx context.Context, repoID int64) ([]LayerWait, error) {
	rep, err := s.Needs(ctx, repoID)
	if err != nil {
		return nil, err
	}
	var out []LayerWait
	for _, r := range rep.Results {
		if r.Layer == nil || r.Layer.State == needs.LayerOn {
			continue
		}
		out = append(out, LayerWait{Layer: r.Layer.ID, Title: r.Layer.Title, NeedID: needs.ID(r.Key),
			Route: r.Layer.Route, State: r.Layer.State, Need: r.Need})
	}
	return out, nil
}
