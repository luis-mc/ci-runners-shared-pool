package api

import (
	"context"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

type fakeRegistrations struct {
	*fakeRunners
	list    []runners.Registration
	removed []string
	confirm bool
	err     error
}

func (f *fakeRegistrations) ListRegistrations(context.Context) ([]runners.Registration, error) {
	return f.list, nil
}

func (f *fakeRegistrations) RemoveRegistrationByID(_ context.Context, id string, confirm bool, _ string) error {
	if f.err != nil {
		return f.err
	}
	if !confirm {
		return &runners.NeedsConfirmation{Items: []runners.ConfirmItem{{Kind: "registration", Text: "The registration " + id + " on GitHub"}}}
	}
	f.removed = append(f.removed, id)
	return nil
}

func TestListRunnerRegistrations(t *testing.T) {
	f := &fakeRegistrations{fakeRunners: sample(), list: []runners.Registration{
		{ID: "reg-5", Name: "linuxsrv-old-pool", Repository: "luis-mc/ci", MachineID: "m1", MachineName: "linuxsrv", OS: "linux", State: runners.RegOffline,
			Labels: []string{"linux"}, MadeByCrsp: true, Why: "gone", Fix: runners.FixRemoveRegistration},
		{ID: "reg-4", Name: "winbuild-org", MachineName: "winbuild", OS: "windows", State: runners.RegOnline},
	}}
	rec := do(runnersMux(f), http.MethodGet, "/api/v1/runner-registrations", "")
	if rec.Code != 200 {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	b := rec.Body.String()
	for _, want := range []string{`"fix":"remove_registration"`, `"made_by_crsp":true`, `"repository":"luis-mc/ci"`, `"state":"offline"`, `"labels":[]`} {
		if !strings.Contains(b, want) {
			t.Errorf("missing %s in %s", want, b)
		}
	}
	if strings.Count(b, `"repository"`) != 1 || strings.Count(b, `"fix"`) != 1 {
		t.Errorf("an absent optional field must be left out: %s", b)
	}
}

func TestRemoveRunnerRegistrationAsksThenRemoves(t *testing.T) {
	f := &fakeRegistrations{fakeRunners: sample()}
	mux := runnersMux(f)
	if rec := do(mux, http.MethodPost, "/api/v1/runner-registrations/reg-5/remove", ""); rec.Code != http.StatusConflict || !strings.Contains(rec.Body.String(), "needs_confirmation") || len(f.removed) != 0 {
		t.Fatalf("without a yes: %d %s", rec.Code, rec.Body)
	}
	if rec := do(mux, http.MethodPost, "/api/v1/runner-registrations/reg-5/remove?confirm=true", ""); rec.Code != 200 || len(f.removed) != 1 || f.removed[0] != "reg-5" || !strings.Contains(rec.Body.String(), `"id":"reg-5"`) {
		t.Fatalf("with a yes: %d %s %v", rec.Code, rec.Body, f.removed)
	}
	f.err = runners.ErrNotFound
	if rec := do(mux, http.MethodPost, "/api/v1/runner-registrations/gone/remove?confirm=true", ""); rec.Code != http.StatusNotFound || !strings.Contains(rec.Body.String(), `"not_found"`) {
		t.Fatalf("gone: %d %s", rec.Code, rec.Body)
	}
}
