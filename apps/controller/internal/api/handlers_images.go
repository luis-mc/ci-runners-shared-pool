package api

import (
	"context"
	"net/http"
	"sort"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/audit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/container"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/machines"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/repos"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/toolmap"
)

// imagesOff is true until the images and caches area is wired, so the unwired
// routes answer 501 like every other unbuilt area (the same service group).
func (s *server) imagesOff() bool { return s.opts.Caches == nil }

// An image is per machine and OS; every repository on the machine uses it
// (runners R5.32). Its id is "img_<machine id>_<os>".
const imageIDPrefix = "img_"

func imageID(machineID, os string) string { return imageIDPrefix + machineID + "_" + os }

func splitImageID(id string) (machineID, os string, ok bool) {
	if !strings.HasPrefix(id, imageIDPrefix) {
		return "", "", false
	}
	rest := strings.TrimPrefix(id, imageIDPrefix)
	i := strings.LastIndex(rest, "_")
	if i <= 0 {
		return "", "", false
	}
	return rest[:i], rest[i+1:], true
}

// canRunContainers says whether a machine can run Linux container jobs: a Linux
// host, or a Windows or macOS host whose engine runs Linux containers (the
// container OS, as repos/layers.go layerMachines reads it), with a container
// engine the agent found and can use. Whether the user allowed the backend yet
// is a separate choice; the layers can be chosen before.
func canRunContainers(v machines.View) bool {
	if v.Machine.OS != "linux" && v.Engine.ContainerOS != "linux" {
		return false
	}
	if v.Engine.RunsLinuxContainers() {
		return true
	}
	for _, b := range v.Backends {
		if (b.Name == "docker" || b.Name == "podman") && b.Present && b.Usable {
			return true
		}
	}
	return false
}

func genTools(in []container.Tool) []gen.ImageTool {
	out := make([]gen.ImageTool, 0, len(in))
	for _, t := range in {
		g := gen.ImageTool{Name: t.Name}
		if t.Version != "" {
			v := t.Version
			g.Version = &v
		}
		out = append(out, g)
	}
	return out
}

// poolRepo is what the layer lists need of a repository.
type poolRepo struct {
	name     string
	labels   []string
	packages []string
}

// poolRepositories lists the repositories that use the pool. Pages of the
// store are read until the last.
func (s *server) poolRepositories(ctx context.Context) []poolRepo {
	a := s.ghArea()
	if a == nil || a.Repos == nil {
		return nil
	}
	p := s.principal(ctx)
	on := true
	var out []poolRepo
	after := ""
	for {
		rows, err := a.Repos.List(ctx, p, repos.ListFilter{Pool: &on, AfterName: after, Limit: 200})
		if err != nil || len(rows) == 0 {
			break
		}
		for _, r := range rows {
			// The tool packages the scan found join the owner's list (CRSP860).
			out = append(out, poolRepo{name: r.FullName, labels: r.Policy.Labels, packages: toolmap.Merge(r.Policy.ExtraPackages, a.Repos.ToolPackages(ctx, r.ID))})
		}
		after = rows[len(rows)-1].FullName
		if len(rows) < 200 {
			break
		}
	}
	return out
}

// neededBy counts the repositories whose labels ask for the layer.
// TODO(LOOK12): `failing` stays 0 until a job failure that names a missing
// layer tool (clang-cl, wine, qemu) is cheap to read; see the open questions of
// the caches spec.
func neededBy(l container.Layer, rs []poolRepo) gen.LayerNeededBy {
	names := []string{}
	for _, r := range rs {
		if asks(r.labels, l.Labels) {
			names = append(names, r.name)
		}
	}
	sort.Strings(names)
	return gen.LayerNeededBy{Count: len(names), Repositories: names}
}

func asks(have, want []string) bool {
	for _, h := range have {
		for _, w := range want {
			if strings.EqualFold(h, w) {
				return true
			}
		}
	}
	return false
}

func (s *server) buildImage(ctx context.Context, v machines.View, rs []poolRepo) (gen.Image, error) {
	const os = "linux"
	var chosen []string
	if s.opts.Settings != nil {
		var err error
		if chosen, err = s.opts.Settings.GetImageLayers(ctx, v.Machine.ID, os); err != nil {
			return gen.Image{}, err
		}
	}
	on := map[string]bool{}
	for _, c := range chosen {
		on[c] = true
	}
	layers := []gen.ImageLayer{}
	for _, l := range container.OptionalLayers() {
		layers = append(layers, gen.ImageLayer{
			Id: l.Name, Name: l.Title, Enabled: on[l.Name], Purpose: l.Purpose,
			Adds: genTools(addsOf(l)), NeededBy: neededBy(l, rs),
		})
	}
	extras := []gen.ImageExtraPackages{}
	for _, r := range rs {
		if len(r.packages) > 0 {
			extras = append(extras, gen.ImageExtraPackages{Repository: r.name, Packages: r.packages})
		}
	}
	img := gen.Image{
		Id: imageID(v.Machine.ID, os), MachineId: v.Machine.ID, Os: gen.OS(os), Base: "ubuntu-24.04",
		BaseTools: genTools(container.BaseTools()), ExtraPackages: extras, Layers: layers,
		State: gen.ImageStateNotBuilt, Newest: true,
	}
	// The images the machine's agent reported (IMG9). A machine that has not
	// reported shows as before: not built, without a list.
	if h := s.opts.ImageHost; h != nil {
		canAct := v.Machine.Online && h.CanAct(v.Machine.ID)
		img.CanAct = &canAct
		if rows, known := h.MachineImages(v.Machine.ID); known {
			built := builtImages(rows, chosen, s.opts.Version, s.opts.Settings != nil)
			img.BuiltImages = &built
			applyBuilt(&img, built)
		}
	}
	return img, nil
}

// applyBuilt sets the machine-level fields of an image from its newest built
// image, so the older fields agree with the list: the size and time of the
// newest image that is there, and the state ready, rebuilding or failed.
func applyBuilt(img *gen.Image, built []gen.ImageBuilt) {
	var newest *gen.ImageBuilt
	building, failed := false, false
	for i := range built {
		b := &built[i]
		switch b.State {
		case gen.ImageBuiltStateBuilding:
			building = true
		case gen.ImageBuiltStateFailed:
			if failed {
				continue
			}
			failed = true
			img.Error = b.Error
		default:
			if newest == nil || (b.BuiltAt != nil && newest.BuiltAt != nil && b.BuiltAt.After(*newest.BuiltAt)) {
				newest = b
			}
		}
	}
	if newest != nil {
		img.SizeBytes, img.BuiltAt = newest.SizeBytes, newest.BuiltAt
		img.State = gen.ImageStateReady
	}
	switch {
	case building:
		img.State = gen.ImageStateRebuilding
	case failed && newest == nil:
		img.State = gen.ImageStateFailed
	}
}

func addsOf(l container.Layer) []container.Tool {
	var out []container.Tool
	for _, n := range container.LayerAdds(l) {
		out = append(out, container.Tool{Name: n})
	}
	return out
}

// ListImages implements GET /api/v1/images: one image per machine and OS that
// can run container jobs, built or not.
func (s *server) ListImages(ctx context.Context, _ gen.ListImagesRequestObject) (gen.ListImagesResponseObject, error) {
	if s.imagesOff() {
		return gen.ListImagesdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if s.opts.Machines == nil {
		return gen.ListImages200JSONResponse{Items: []gen.Image{}}, nil
	}
	ms, err := s.opts.Machines.List(ctx)
	if err != nil {
		s.opts.Logger.Error("images", "err", err)
		return gen.ListImagesdefaultJSONResponse{StatusCode: http.StatusInternalServerError, Body: errEnvelope(CodeInternal, "internal error")}, nil
	}
	rs := s.poolRepositories(ctx)
	items := []gen.Image{}
	for _, v := range ms {
		if !canRunContainers(v) {
			continue
		}
		img, err := s.buildImage(ctx, v, rs)
		if err != nil {
			s.opts.Logger.Error("images", "err", err)
			return gen.ListImagesdefaultJSONResponse{StatusCode: http.StatusInternalServerError, Body: errEnvelope(CodeInternal, "internal error")}, nil
		}
		items = append(items, img)
	}
	return gen.ListImages200JSONResponse{Items: items}, nil
}

func (s *server) findImage(ctx context.Context, id string) (gen.Image, string, string, *gen.ErrorEnvelope) {
	notFound := errEnvelope(CodeNotFound, "No such image.")
	machineID, os, ok := splitImageID(id)
	if !ok || os != "linux" || s.opts.Machines == nil {
		return gen.Image{}, "", "", &notFound
	}
	v, err := s.opts.Machines.Get(ctx, machineID)
	if err != nil || !canRunContainers(v) {
		return gen.Image{}, "", "", &notFound
	}
	img, err := s.buildImage(ctx, v, s.poolRepositories(ctx))
	if err != nil {
		e := errEnvelope(CodeInternal, "internal error")
		return gen.Image{}, "", "", &e
	}
	return img, machineID, os, nil
}

func imageFail(e gen.ErrorEnvelope) int {
	if e.Error.Code == CodeNotFound {
		return http.StatusNotFound
	}
	return http.StatusInternalServerError
}

// GetImage implements GET /api/v1/images/{imageId}.
func (s *server) GetImage(ctx context.Context, req gen.GetImageRequestObject) (gen.GetImageResponseObject, error) {
	if s.imagesOff() {
		return gen.GetImagedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	img, _, _, e := s.findImage(ctx, req.ImageId)
	if e != nil {
		return gen.GetImagedefaultJSONResponse{StatusCode: imageFail(*e), Body: *e}, nil
	}
	return gen.GetImage200JSONResponse(img), nil
}

// UpdateImageLayers implements PUT /api/v1/images/{imageId}/layers: the choice
// is stored and used by the next build, also the first (runners R5.32).
func (s *server) UpdateImageLayers(ctx context.Context, req gen.UpdateImageLayersRequestObject) (gen.UpdateImageLayersResponseObject, error) {
	if s.imagesOff() {
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	_, machineID, os, e := s.findImage(ctx, req.ImageId)
	if e != nil {
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: imageFail(*e), Body: *e}, nil
	}
	if req.Body == nil {
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errEnvelope(CodeBadRequest, "enabled_layers is required")}, nil
	}
	known := map[string]bool{}
	for _, l := range container.OptionalLayers() {
		known[l.Name] = true
	}
	for _, n := range req.Body.EnabledLayers {
		if !known[n] {
			return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: http.StatusBadRequest, Body: errEnvelope(CodeBadRequest, "unknown layer "+n)}, nil
		}
	}
	if s.opts.Settings == nil {
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	if _, err := s.opts.Settings.SetImageLayers(ctx, audit.ActorFrom(ctx), machineID, os, req.Body.EnabledLayers); err != nil {
		s.opts.Logger.Error("images", "err", err)
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: http.StatusInternalServerError, Body: errEnvelope(CodeInternal, "internal error")}, nil
	}
	img, _, _, e := s.findImage(ctx, req.ImageId)
	if e != nil {
		return gen.UpdateImageLayersdefaultJSONResponse{StatusCode: imageFail(*e), Body: *e}, nil
	}
	return gen.UpdateImageLayers200JSONResponse(img), nil
}

// RebuildImage implements POST /api/v1/images/{imageId}/rebuild. An image that
// is not built has nothing to rebuild: the first runner builds it.
func (s *server) RebuildImage(ctx context.Context, req gen.RebuildImageRequestObject) (gen.RebuildImageResponseObject, error) {
	if s.imagesOff() {
		return gen.RebuildImagedefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	_, _, _, e := s.findImage(ctx, req.ImageId)
	if e != nil {
		return gen.RebuildImagedefaultJSONResponse{StatusCode: imageFail(*e), Body: *e}, nil
	}
	return gen.RebuildImagedefaultJSONResponse{StatusCode: http.StatusConflict, Body: errEnvelope(CodeConflict, "The image is not built yet. It is built when the first runner starts.")}, nil
}

// RunImageAction implements POST /api/v1/images/{imageId}/actions (IMG9): the
// machine's agent rebuilds the image of the saved layers beside the running
// one, or deletes the images no pool container runs on except the newest.
func (s *server) RunImageAction(ctx context.Context, req gen.RunImageActionRequestObject) (gen.RunImageActionResponseObject, error) {
	fail := func(code int, e gen.ErrorEnvelope) (gen.RunImageActionResponseObject, error) {
		return gen.RunImageActiondefaultJSONResponse{StatusCode: code, Body: e}, nil
	}
	if s.imagesOff() || s.opts.ImageHost == nil {
		return fail(http.StatusNotImplemented, notImplemented())
	}
	img, machineID, os, e := s.findImage(ctx, req.ImageId)
	if e != nil {
		return fail(imageFail(*e), *e)
	}
	if req.Body == nil || (req.Body.Action != gen.ImageActionRequestActionRebuild && req.Body.Action != gen.ImageActionRequestActionDeleteUnused) {
		return fail(http.StatusBadRequest, errEnvelope(CodeBadRequest, "action must be rebuild or delete_unused"))
	}
	if img.CanAct == nil || !*img.CanAct {
		return fail(http.StatusConflict, errEnvelope(CodeConflict, "The machine is offline or its agent is too old to do this. Update the agent or try again when the machine is online."))
	}
	var layers, extras []string
	if req.Body.Action == gen.ImageActionRequestActionRebuild {
		if s.opts.Settings != nil {
			var err error
			if layers, err = s.opts.Settings.GetImageLayers(ctx, machineID, os); err != nil {
				s.opts.Logger.Error("images", "err", err)
				return fail(http.StatusInternalServerError, errEnvelope(CodeInternal, "internal error"))
			}
		}
		extras = poolExtras(s.poolRepositories(ctx))
	}
	if err := s.opts.ImageHost.Send(machineID, string(req.Body.Action), layers, extras); err != nil {
		s.opts.Logger.Error("images", "err", err)
		return fail(http.StatusConflict, errEnvelope(CodeConflict, "The machine did not take the request. Try again in a moment."))
	}
	return gen.RunImageAction202JSONResponse{MachineId: machineID, Action: gen.ImageActionResultAction(req.Body.Action)}, nil
}

// poolExtras is the sorted union of the extra packages of the pool's repositories.
func poolExtras(rs []poolRepo) []string {
	set := map[string]bool{}
	for _, r := range rs {
		for _, p := range r.packages {
			set[p] = true
		}
	}
	out := make([]string, 0, len(set))
	for p := range set {
		out = append(out, p)
	}
	sort.Strings(out)
	return out
}
