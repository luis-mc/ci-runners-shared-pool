package container

import (
	"context"
	"fmt"
	"slices"
	"strings"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend"
)

const (
	// LabelController names the controller that made a pool container or volume (CRSP979).
	LabelController = "crsp.controller"
	// LockVolume is the lock of the machine: a volume whose LabelController is the
	// one controller that may run container jobs here. The engine keeps the
	// labels of a volume that is there, so the first to make it holds it.
	LockVolume = "crsp-controller-lock"
)

// ControllerID is the id of this agent at its controller.
type ControllerID struct {
	mu     sync.Mutex
	id     string
	former []string
}

// ThisController is the id the agent of this process set. A machine removed from the
// pool and added again gets a new id; the ids before it stay its own.
var ThisController ControllerID

// Set keeps the id of the session that starts.
func (c *ControllerID) Set(id string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.id != "" && c.id != id {
		c.former = append(c.former, c.id)
	}
	c.id = id
}

// Current is the id, "" before the first session, and the ids before it.
func (c *ControllerID) Current() (id string, former []string) {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.id, slices.Clone(c.former)
}

// ownID is the id new containers and volumes are labelled with.
func (b *Backend) ownID() string {
	if b.cfg.ControllerID == nil {
		return ""
	}
	id, _ := b.cfg.ControllerID()
	return id
}

// withController labels a `docker run -d` or `docker volume create` call.
func (b *Backend) withController(args []string) []string {
	id := b.ownID()
	if id == "" || len(args) < 2 {
		return args
	}
	return slices.Insert(slices.Clone(args), 2, "--label", LabelController+"="+id)
}

// claimLock takes the lock of the machine, or says that another controller holds
// it with a WaitError. Without an id there is nothing to claim.
func (b *Backend) claimLock(ctx context.Context) error {
	if b.cfg.ControllerID == nil {
		return nil
	}
	id, former := b.cfg.ControllerID()
	if id == "" {
		return nil
	}
	holder, there, err := b.controllerLabel(ctx, "volume", LockVolume)
	if err != nil {
		return err
	}
	if there && slices.Contains(former, holder) {
		if err := b.step(ctx, "machine lock", []string{"volume", "rm", LockVolume}, ""); err != nil {
			return err
		}
		there = false
	}
	if !there {
		if err := b.step(ctx, "machine lock", []string{"volume", "create", "--label", LabelController + "=" + id, LockVolume}, ""); err != nil {
			return err
		}
		// Another agent may have made it first: read whose it is.
		if holder, _, err = b.controllerLabel(ctx, "volume", LockVolume); err != nil {
			return err
		}
		if holder == id {
			b.log("start", "this agent holds the machine lock; pool containers made before without a controller label are its own now")
		}
	}
	if holder != id {
		return &backend.WaitError{Reason: "other_controller: another crsp agent runs container jobs on this machine. Stop that agent, then run: docker volume rm " + LockVolume}
	}
	return nil
}

// mayClean says whether this agent may stop, remove or start containers and
// volumes: it holds the lock, or it has no controller setting at all.
func (b *Backend) mayClean(ctx context.Context) bool {
	if b.cfg.ControllerID == nil {
		return true
	}
	if b.ownID() == "" {
		return false
	}
	if err := b.claimLock(ctx); err != nil {
		b.log("watch", "the pool containers are left alone: "+b.redact(err.Error()))
		return false
	}
	return true
}

// controllerLabel reads the controller label of a container or a volume ("inspect" or "volume").
func (b *Backend) controllerLabel(ctx context.Context, kind, name string) (label string, there bool, err error) {
	args := []string{"inspect", "--format", `{{index .Config.Labels "` + LabelController + `"}}`, name}
	if kind == "volume" {
		args = []string{"volume", "inspect", "--format", `{{index .Labels "` + LabelController + `"}}`, name}
	}
	res, err := b.run(ctx, args...)
	if err != nil {
		return "", false, err
	}
	if res.ExitCode != 0 {
		low := strings.ToLower(res.Stderr)
		if strings.Contains(low, "no such") {
			return "", false, nil
		}
		return "", false, fmt.Errorf("docker %s %s: %s", args[0], name, b.redact(strings.TrimSpace(res.Stderr)))
	}
	label = strings.TrimSpace(res.Stdout)
	if label == "<no value>" {
		label = ""
	}
	return label, true, nil
}

// foreign says whether a container or volume belongs to another controller. One
// with no label was made before CRSP979 and belongs to the holder of the lock.
// One that cannot be read counts as foreign: nothing is removed on a guess.
func (b *Backend) foreign(ctx context.Context, kind, name string) bool {
	if b.cfg.ControllerID == nil {
		return false
	}
	id, former := b.cfg.ControllerID()
	label, _, err := b.controllerLabel(ctx, kind, name)
	if err != nil {
		return true
	}
	return label != "" && label != id && !slices.Contains(former, label)
}
