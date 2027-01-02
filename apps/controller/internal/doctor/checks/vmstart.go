package checks

import (
	"context"
	"fmt"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/doctor"
)

// machine.vm.start: "Windows VM start time" (CRSP901, runners R5.161). The agent times each stage of a Windows VM
// job start (disk, create, fence, boot, guest) and reports the median over its latest starts. Over the 90 s target
// the finding warns and names the slowest stage. There is no button: the cause is the image, the disk or the
// machine. A machine that never started a VM job reports nothing, so a fleet with the feature off shows no row.

// vmStageWords is how each stage reads to a person.
var vmStageWords = map[string]string{
	"disk":   "making the job disk",
	"create": "creating the VM",
	"fence":  "closing the network",
	"boot":   "booting Windows",
	"guest":  "waiting for the runner service in the VM",
}

func machineVMStart(ctx context.Context, env doctor.Env) []doctor.Finding {
	if env.VMStarts == nil {
		return nil
	}
	sts, err := env.VMStarts.VMStarts(ctx)
	if err != nil {
		return []doctor.Finding{skipFor("machine.vm.start", controllerSubject, "Windows VM start time", err)}
	}
	var out []doctor.Finding
	for _, s := range sts {
		if !env.InScopeMachine(s.Machine) || s.Count == 0 {
			continue
		}
		f := doctor.Finding{Check: "machine.vm.start", Subject: machineSubject(s.Machine), Milestone: M1}
		var parts []string
		for _, g := range s.Stages {
			name := vmStageWords[g.Name]
			if name == "" {
				name = g.Name
			}
			parts = append(parts, fmt.Sprintf("%s %s", name, seconds(g.Ms)))
		}
		detail := "Each part took, in the middle of the last " + fmt.Sprint(s.Count) + " starts: " + strings.Join(parts, ", ") + "."
		if s.TargetMs > 0 && s.MedianMs > s.TargetMs {
			slow := vmStageWords[s.Slowest]
			if slow == "" {
				slow = s.Slowest
			}
			f.Severity = doctor.Warn
			f.Title = "Windows jobs are slow to start on " + s.Machine.Name
			f.Saw = "A Windows VM job on " + s.Machine.Name + " takes " + seconds(s.MedianMs) + " to start, in the middle of the last " + fmt.Sprint(s.Count) + " starts. The aim is " + seconds(s.TargetMs) + "."
			f.Detail = "The longest part is " + slow + ". " + detail
		} else {
			f.Severity = doctor.OK
			f.Title = "Windows jobs start in " + seconds(s.MedianMs) + " on " + s.Machine.Name
			f.Detail = detail
		}
		out = append(out, f)
	}
	return out
}
