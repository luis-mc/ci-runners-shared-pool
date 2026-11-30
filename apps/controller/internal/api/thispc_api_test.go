package api

import (
	"context"
	"encoding/json"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/api/gen"
)

type apiThisPC struct{ out bool }

func (m *apiThisPC) OutOfPool() bool             { return m.out }
func (m *apiThisPC) SetOutOfPool(out bool) error { m.out = out; return nil }

// CRSP496: GET /api/v1/this-pc says whether Add this PC is offered; POST adds it once.
func TestThisPCGetAndAdd(t *testing.T) {
	mux, _, _, svc := machinesMuxSvc(t)
	store := &apiThisPC{out: true}
	svc.SetThisPC(store, "GameRoomPC")
	rec := doM(t, mux, "GET", "/api/v1/this-pc", nil)
	var st gen.ThisPc
	if rec.Code != 200 || json.Unmarshal(rec.Body.Bytes(), &st) != nil || st.InPool || !st.CanAdd {
		t.Fatalf("%d %s", rec.Code, rec.Body)
	}
	rec = doM(t, mux, "POST", "/api/v1/this-pc", nil)
	if rec.Code != 202 || json.Unmarshal(rec.Body.Bytes(), &st) != nil || !st.Adding || store.out {
		t.Fatalf("%d %s out=%v", rec.Code, rec.Body, store.out)
	}
	rec = doM(t, mux, "POST", "/api/v1/this-pc", nil)
	if rec.Code != 409 {
		t.Fatalf("second add: %d %s", rec.Code, rec.Body)
	}
	assertEnvelope(t, rec, CodeConflict)
	_ = context.Background()
}
