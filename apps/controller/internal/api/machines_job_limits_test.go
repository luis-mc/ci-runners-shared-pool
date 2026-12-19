package api

import (
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

// LOOK475 (D718, D721): the jobs at once per system are saved through the machine settings (PATCH), come back on the machine, and
// a system sent later changes only itself. A system that is not linux, windows or macos, or a limit out of 1 to 64, is refused.
func TestMachineJobLimitsThroughTheAPI(t *testing.T) {
	_, mux, id := poolSvcMux(t)
	patch := func(body any) (int, gen.Machine) {
		rec := doM(t, mux, "PATCH", "/api/v1/machines/"+id, body)
		var m gen.Machine
		_ = json.Unmarshal(rec.Body.Bytes(), &m)
		return rec.Code, m
	}
	if code, m := patch(map[string]any{"job_limits": map[string]int{"linux": 6, "windows": 2}}); code != 200 ||
		m.Settings.JobLimits == nil || *m.Settings.JobLimits.Linux != 6 || *m.Settings.JobLimits.Windows != 2 {
		t.Fatalf("save: %d %+v", code, m.Settings.JobLimits)
	}
	code, m := patch(map[string]any{"job_limits": map[string]int{"linux": 3}})
	if code != 200 || *m.Settings.JobLimits.Linux != 3 || m.Settings.JobLimits.Windows == nil || *m.Settings.JobLimits.Windows != 2 {
		t.Fatalf("one system keeps the others: %d %+v", code, m.Settings.JobLimits)
	}
	for _, bad := range []map[string]int{{"linux": 0}, {"linux": 65}, {"windows": -1}} {
		if code, _ := patch(map[string]any{"job_limits": bad}); code != 400 {
			t.Errorf("%v: %d, want 400", bad, code)
		}
	}
	// A system the contract does not name is not read: the limits stay as they were.
	if code, m := patch(map[string]any{"job_limits": map[string]int{"plan9": 2}}); code != 200 || *m.Settings.JobLimits.Linux != 3 {
		t.Errorf("unknown system: %d %+v", code, m.Settings.JobLimits)
	}
	rec := doM(t, mux, "GET", "/api/v1/machines/"+id+"/jobs-model", nil)
	var jm gen.MachineJobsModel
	if err := json.Unmarshal(rec.Body.Bytes(), &jm); err != nil || rec.Code != 200 {
		t.Fatalf("model: %d %s", rec.Code, rec.Body)
	}
}
