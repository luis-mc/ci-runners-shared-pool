package agentlink

import (
	"errors"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// ErrAgentCannotActOnImages is a machine whose agent does not say `image_actions`
// in its report, or has not reported (IMG9).
var ErrAgentCannotActOnImages = errors.New("the agent of this machine cannot rebuild or delete images yet")

// MachineImages is the image list the machine's agent last reported. known is
// false when the machine has not reported or its agent has no container backend.
func (l *Link) MachineImages(machineID string) (imgs []*agentv1.ImageReport, known bool) {
	rep, ok := l.Reports()[machineID]
	if !ok || !rep.GetImagesKnown() {
		return nil, false
	}
	return rep.GetImages(), true
}

// CanActOnImages says the machine's agent understands ImageAction.
func (l *Link) CanActOnImages(machineID string) bool {
	rep, ok := l.Reports()[machineID]
	return ok && rep.GetImageActions()
}

// SendImageAction tells the machine's agent to rebuild the image of layers and
// extras now, or to delete the images nothing uses. It does not wait: the agent
// sends its image list again when it is done.
func (l *Link) SendImageAction(machineID, action string, layers, extras []string) error {
	if !l.CanActOnImages(machineID) {
		return ErrAgentCannotActOnImages
	}
	return l.Sender.Send(machineID, &agentv1.SessionResponse{Message: &agentv1.SessionResponse_ImageAction{ImageAction: &agentv1.ImageAction{
		CommandId: newCommandID(), Action: action, Layers: layers, Extras: extras,
	}}})
}
