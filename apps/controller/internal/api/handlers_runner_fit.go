package api

import (
	"context"
	"encoding/json"
	"net/http"
	"strconv"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runnerfit"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// CodeRunnersDoNotFit is the error code of an add, or a size change, that is
// above what still fits the machine (runners R5.218).
const CodeRunnersDoNotFit = "runners_do_not_fit"

// RunnerFitService answers how many runners of a size fit a machine.
// *runners.Service implements it. It is separate from RunnersService so a
// runners service without the room check is answered 501, not a crash.
type RunnerFitService interface {
	Fit(ctx context.Context, machineID, os, kind, size string) (runnerfit.Answer, error)
}

var _ RunnerFitService = (*runners.Service)(nil)

// fitRefusal is the 409 of a FitError: the sentence, then the numbers and what
// frees room as details.
func fitRefusal(fe *runners.FitError) (int, gen.ErrorEnvelope) {
	details := []gen.ErrorDetail{
		{Kind: "fits_more", Text: strconv.Itoa(fe.FitsMore)},
		{Kind: "asked", Text: strconv.Itoa(fe.Asked)},
	}
	for _, f := range fe.Answer.Frees {
		details = append(details, gen.ErrorDetail{Kind: f.Kind, Text: f.Text})
	}
	return http.StatusConflict, gen.ErrorEnvelope{Error: gen.ErrorBody{Code: CodeRunnersDoNotFit, Message: fe.Error(), Details: &details}}
}

// fitJSON is the wire shape of runnerfit.Answer; it is decoded into the
// generated type so the contract stays the one source of the shape.
type fitJSON struct {
	Known             bool       `json:"known"`
	Size              string     `json:"size"`
	Os                string     `json:"os"`
	Kind              string     `json:"kind"`
	Basis             string     `json:"basis"`
	Need              fitNeed    `json:"need"`
	Held              []fitHeld  `json:"held"`
	ReservedCPUs      int        `json:"reserved_cpus"`
	ReservedMemoryGiB float64    `json:"reserved_memory_gib"`
	CapacityCPUs      *int       `json:"capacity_cpus,omitempty"`
	CapacityMemoryGiB *float64   `json:"capacity_memory_gib,omitempty"`
	FitsMore          *int       `json:"fits_more,omitempty"`
	Recommended       *int       `json:"recommended,omitempty"`
	Reason            string     `json:"reason"`
	ReasonCode        string     `json:"reason_code"`
	PeakJobs          *int       `json:"peak_jobs,omitempty"`
	Short             string     `json:"short,omitempty"`
	Frees             []fitFrees `json:"frees,omitempty"`
	OverBudget        *fitOver   `json:"over_budget,omitempty"`
}

type fitNeed struct {
	CPUs      int      `json:"cpus"`
	MemoryGiB float64  `json:"memory_gib"`
	DiskGiB   *float64 `json:"disk_gib,omitempty"`
}

type fitHeld struct {
	Size      string  `json:"size"`
	Count     int     `json:"count"`
	CPUs      int     `json:"cpus"`
	MemoryGiB float64 `json:"memory_gib"`
}

type fitFrees struct {
	Kind string `json:"kind"`
	Size string `json:"size,omitempty"`
	Text string `json:"text"`
}

type fitOver struct {
	CPUs      int     `json:"cpus"`
	MemoryGiB float64 `json:"memory_gib"`
	Text      string  `json:"text"`
}

func toFitJSON(a runnerfit.Answer) fitJSON {
	out := fitJSON{Known: a.Known, Size: a.Class, Os: a.OS, Kind: a.Kind, Basis: a.Basis,
		Need: fitNeed{CPUs: a.Need.CPUs, MemoryGiB: a.Need.MemoryGiB}, Held: []fitHeld{},
		ReservedCPUs: a.HeldCPUs, ReservedMemoryGiB: a.HeldMemoryGiB, Reason: a.Reason, ReasonCode: a.ReasonCode, Short: a.Short}
	if a.Need.DiskGiB > 0 {
		d := a.Need.DiskGiB
		out.Need.DiskGiB = &d
	}
	for _, h := range a.Held {
		out.Held = append(out.Held, fitHeld{Size: h.Class, Count: h.Count, CPUs: h.CPUs, MemoryGiB: h.MemoryGiB})
	}
	if a.PeakJobs > 0 {
		p := a.PeakJobs
		out.PeakJobs = &p
	}
	if a.Known {
		cpus, mem, fits, rec := a.CapCPUs, a.CapMemoryGiB, a.FitsMore, a.Recommended
		out.CapacityCPUs, out.CapacityMemoryGiB, out.FitsMore, out.Recommended = &cpus, &mem, &fits, &rec
	}
	for _, f := range a.Frees {
		out.Frees = append(out.Frees, fitFrees{Kind: f.Kind, Size: f.Class, Text: f.Text})
	}
	if a.IsOver {
		out.OverBudget = &fitOver{CPUs: a.Over.CPUs, MemoryGiB: a.Over.MemoryGiB, Text: a.Over.Text}
	}
	return out
}

// GetMachineRunnerFit implements GET /api/v1/machines/{machineId}/runner-fit.
func (s *server) GetMachineRunnerFit(ctx context.Context, r gen.GetMachineRunnerFitRequestObject) (gen.GetMachineRunnerFitResponseObject, error) {
	fs, ok := s.opts.Runners.(RunnerFitService)
	if s.opts.Runners == nil || !ok {
		return gen.GetMachineRunnerFitdefaultJSONResponse{StatusCode: http.StatusNotImplemented, Body: notImplemented()}, nil
	}
	var os, kind, size string
	if r.Params.Os != nil {
		os = string(*r.Params.Os)
	}
	if r.Params.Kind != nil {
		kind = string(*r.Params.Kind)
	}
	if r.Params.Size != nil {
		size = string(*r.Params.Size)
	}
	a, err := fs.Fit(ctx, r.MachineId, os, kind, size)
	if err != nil {
		code, body := runnerFail(err)
		return gen.GetMachineRunnerFitdefaultJSONResponse{StatusCode: code, Body: body}, nil
	}
	raw, err := json.Marshal(toFitJSON(a))
	if err != nil {
		return nil, err
	}
	var out gen.RunnerFit
	if err := json.Unmarshal(raw, &out); err != nil {
		return nil, err
	}
	return gen.GetMachineRunnerFit200JSONResponse(out), nil
}
