package main

import (
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/agentlink"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api"
)

// imageHost gives the Images page the images the agents reported and sends
// their rebuild and delete requests (IMG9).
type imageHost struct{ l *agentlink.Link }

var _ api.ImageHost = imageHost{}

func (h imageHost) MachineImages(machineID string) ([]api.ReportedImage, bool) {
	rows, known := h.l.MachineImages(machineID)
	if !known {
		return nil, false
	}
	out := make([]api.ReportedImage, 0, len(rows))
	for _, r := range rows {
		ri := api.ReportedImage{
			Key: r.GetKey(), Layers: r.GetLayers(), Version: r.GetVersion(), SizeBytes: r.GetSizeMb() << 20,
			InUse: r.GetInUse(), BuildState: r.GetBuildState(), Error: r.GetBuildError(),
		}
		if ms := r.GetCreatedUnixMs(); ms > 0 {
			ri.CreatedAt = time.UnixMilli(ms).UTC()
		}
		if ms := r.GetBuildingSinceUnixMs(); ms > 0 {
			ri.Since = time.UnixMilli(ms).UTC()
		}
		if r.GetBuildState() == "failed" && ri.Since.IsZero() {
			ri.Since = ri.CreatedAt
		}
		out = append(out, ri)
	}
	return out, true
}

func (h imageHost) CanAct(machineID string) bool { return h.l.CanActOnImages(machineID) }

func (h imageHost) Send(machineID, action string, layers, extras []string) error {
	return h.l.SendImageAction(machineID, action, layers, extras)
}
