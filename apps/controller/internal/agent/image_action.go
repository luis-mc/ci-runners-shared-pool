package agent

import (
	"context"
	"errors"
	"fmt"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// Actions of an ImageAction (IMG9).
const (
	ImageActionRebuild      = "rebuild"
	ImageActionDeleteUnused = "delete_unused"
)

// ImageActionRunner is the part of ContainerRunners that acts on the pool
// images: Rebuild builds the image of the layers and extras now, without the
// build cache, beside the running one; DeleteUnused deletes the images no pool
// container runs on, except the newest, and returns the keys it deleted.
type ImageActionRunner interface {
	RebuildImage(ctx context.Context, layers, extras []string, arch string) error
	DeleteUnusedImages(ctx context.Context) ([]string, error)
}

// imageAction runs one ImageAction. A rebuild sends a fresh MachineReport when
// it starts (the page shows "Building") and again when it ends. It answers once.
func (l *link) imageAction(ctx context.Context, m *agentv1.ImageAction) {
	id := m.GetCommandId()
	var r ImageActionRunner
	if cs, ok := l.cfg.Caches.(containerSource); ok && cs.ContainerRunners() != nil {
		r, _ = cs.ContainerRunners().(ImageActionRunner)
	}
	if r == nil {
		l.answerHost(id, false, "failed", -1, nil, errors.New("this machine has no container backend that builds images"))
		return
	}
	switch m.GetAction() {
	case ImageActionRebuild:
		l.spawn(func() { l.reportMachine(ctx, "") }) // shows "Building" right away
		err := r.RebuildImage(ctx, m.GetLayers(), m.GetExtras(), m.GetArch())
		l.reportMachine(ctx, "")
		if err != nil {
			l.answerHost(id, false, "failed", -1, nil, err)
			return
		}
		l.answerHost(id, true, "done", 0, nil, nil)
	case ImageActionDeleteUnused:
		gone, err := r.DeleteUnusedImages(ctx)
		l.reportMachine(ctx, "")
		if err != nil {
			l.answerHost(id, false, "failed", -1, nil, err)
			return
		}
		l.answerHost(id, true, "done", 0, []byte(fmt.Sprintf("deleted %d", len(gone))), nil)
	default:
		l.answerHost(id, false, "failed", -1, nil, fmt.Errorf("unknown image action %q", m.GetAction()))
	}
}
