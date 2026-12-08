package api

import (
	"bytes"
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"regexp"
	"sort"
	"strings"
	"testing"

	"gopkg.in/yaml.v3"
)

// allowedAuth is the x-auth vocabulary: public, any signed-in user (viewer and
// up), admin (and owner), owner (github-integration R5.12, web-console R6.5).
var allowedAuth = map[string]bool{"public": true, "user": true, "admin": true, "owner": true}

var rateLimitShape = regexp.MustCompile(`^[1-9][0-9]*/(second|minute|hour)/(ip|user)$`)

type contractOp struct {
	Method, Path, ID, Auth, Rate string
	HasBody                      bool
}

func loadContractOps(t *testing.T) []contractOp {
	t.Helper()
	doc, err := os.ReadFile(openAPIPath)
	if err != nil {
		t.Fatal(err)
	}
	var spec struct {
		Paths map[string]map[string]struct {
			OperationID string `yaml:"operationId"`
			Auth        string `yaml:"x-auth"`
			Rate        string `yaml:"x-rate-limit"`
			RequestBody any    `yaml:"requestBody"`
		} `yaml:"paths"`
	}
	if err := yaml.Unmarshal(doc, &spec); err != nil {
		t.Fatal(err)
	}
	var ops []contractOp
	for path, item := range spec.Paths {
		for method, op := range item {
			if !httpMethods[method] {
				continue
			}
			ops = append(ops, contractOp{
				Method: strings.ToUpper(method), Path: path, ID: op.OperationID,
				Auth: op.Auth, Rate: op.Rate, HasBody: op.RequestBody != nil,
			})
		}
	}
	sort.Slice(ops, func(i, j int) bool { return ops[i].ID < ops[j].ID })
	return ops
}

// TestContractDeclarations checks the shape of each operation's declarations:
// a unique operationId, an x-auth from the fixed vocabulary, and a rate limit
// of the form N/unit/key.
func TestContractDeclarations(t *testing.T) {
	seen := map[string]bool{}
	for _, op := range loadContractOps(t) {
		where := op.Method + " " + op.Path
		if op.ID == "" {
			t.Errorf("%s: no operationId", where)
		} else if seen[op.ID] {
			t.Errorf("%s: duplicate operationId %s", where, op.ID)
		}
		seen[op.ID] = true
		if !allowedAuth[op.Auth] {
			t.Errorf("%s: x-auth %q is not one of public, user, admin, owner", where, op.Auth)
		}
		if !rateLimitShape.MatchString(op.Rate) {
			t.Errorf("%s: x-rate-limit %q is not N/second|minute|hour/ip|user", where, op.Rate)
		}
	}
}

var pathParam = regexp.MustCompile(`\{[^}]+\}`)

// TestUnbuiltOperationsAnswer501 proves every contract route is mounted: each
// operation other than the health check answers 501 with the error envelope
// until its feature replaces the stub in stubs.go.
func TestUnbuiltOperationsAnswer501(t *testing.T) {
	mux := newMux(fakeDB{})
	for _, op := range loadContractOps(t) {
		if op.ID == "getHealth" {
			continue
		}
		target := pathParam.ReplaceAllString(op.Path, "1") + "?code=c&state=s"
		var body *bytes.Reader
		if op.HasBody {
			body = bytes.NewReader([]byte(`{}`))
		} else {
			body = bytes.NewReader(nil)
		}
		req := httptest.NewRequestWithContext(context.Background(), op.Method, target, body)
		req.Header.Set("Content-Type", "application/json")
		for _, h := range []string{"X-GitHub-Event", "X-GitHub-Delivery", "X-Hub-Signature-256"} {
			req.Header.Set(h, "x")
		}
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code != http.StatusNotImplemented {
			t.Errorf("%s %s (%s): status %d, want 501", op.Method, op.Path, op.ID, rec.Code)
			continue
		}
		var env ErrorEnvelope
		if err := json.Unmarshal(rec.Body.Bytes(), &env); err != nil || env.Error.Code != CodeNotImplemented {
			t.Errorf("%s: body %q is not the not_implemented envelope", op.ID, rec.Body.String())
		}
	}
}

// portOperation is one operation the port round 1 contract (LOOK146 plan, P1)
// added. Task is the backend task that builds it, Role its x-auth.
type portOperation struct {
	ID, Method, Path, Task, Role string
}

var portOperations = []portOperation{
	{"listRunAnnotations", "GET", "/api/v1/runs/{runId}/annotations", "P5", "user"},
	{"listRunArtifacts", "GET", "/api/v1/runs/{runId}/artifacts", "P5", "user"},
	{"downloadRunArtifact", "GET", "/api/v1/runs/{runId}/artifacts/{artifactId}/download", "P5", "user"},
	{"getJobLog", "GET", "/api/v1/jobs/{jobId}/log", "P6", "user"},
	{"rerunRun", "POST", "/api/v1/runs/{runId}/rerun", "P7", "admin"},
	{"forceCancelRun", "POST", "/api/v1/runs/{runId}/force-cancel", "P7", "admin"},
	{"getCommitChecks", "GET", "/api/v1/commits/{sha}/checks", "P7", "user"},
	{"extendMachineDrain", "POST", "/api/v1/machines/{machineId}/drain/extend", "P8", "admin"},
	{"reachMachine", "POST", "/api/v1/machines/{machineId}/reach", "P8", "admin"},
	{"getWorkflowFailures", "GET", "/api/v1/insights/workflow-failures", "P9", "user"},
	{"getElsewhere", "GET", "/api/v1/insights/elsewhere", "P9", "user"},
	{"unhideInsightFinding", "POST", "/api/v1/insights/findings/{findingId}/unhide", "P9", "admin"},
	{"listAnalyticsSuggestions", "GET", "/api/v1/analytics/suggestions", "CRSP752", "user"},
	{"applyAnalyticsSuggestion", "POST", "/api/v1/analytics/suggestions/{suggestionId}/apply", "CRSP752", "admin"},
	{"hideAnalyticsSuggestion", "POST", "/api/v1/analytics/suggestions/{suggestionId}/hide", "CRSP752", "admin"},
	{"showAnalyticsSuggestion", "POST", "/api/v1/analytics/suggestions/{suggestionId}/show", "CRSP752", "admin"},
	{"listAnalyticsRunElsewhere", "GET", "/api/v1/analytics/run-elsewhere", "CRSP752", "user"},
	{"getAnalyticsFailureCauses", "GET", "/api/v1/analytics/failure-causes", "CRSP752", "user"},
}

// TestPortOperationsAreDeclared proves each port round 1 operation is in the
// contract with its role and answers: 501 not_implemented until its task
// replaces the stub, or a real answer after (anything but 404 and 405, which
// would mean the route is missing). A write refused for the role is checked
// in roles_test.go; here every call is made as an admin.
func TestPortOperationsAreDeclared(t *testing.T) {
	byID := map[string]contractOp{}
	for _, op := range loadContractOps(t) {
		byID[op.ID] = op
	}
	mux := newMux(fakeDB{})
	for _, want := range portOperations {
		op, ok := byID[want.ID]
		if !ok {
			t.Errorf("%s (task %s): not in the contract", want.ID, want.Task)
			continue
		}
		if op.Method != want.Method || op.Path != want.Path || op.Auth != want.Role {
			t.Errorf("%s (task %s): contract has %s %s as %s, want %s %s as %s", want.ID, want.Task,
				op.Method, op.Path, op.Auth, want.Method, want.Path, want.Role)
		}
		if got, ok := roleFor(want.ID); !ok || got != want.Role {
			t.Errorf("%s: authz.go role %q (known %v), want %q", want.ID, got, ok, want.Role)
		}
		target := pathParam.ReplaceAllString(want.Path, "1")
		var body *bytes.Reader
		if op.HasBody {
			body = bytes.NewReader([]byte(`{}`))
		} else {
			body = bytes.NewReader(nil)
		}
		req := httptest.NewRequestWithContext(context.Background(), want.Method, target, body)
		req.Header.Set("Content-Type", "application/json")
		rec := httptest.NewRecorder()
		mux.ServeHTTP(rec, req)
		if rec.Code == http.StatusNotFound || rec.Code == http.StatusMethodNotAllowed {
			t.Errorf("%s %s (%s, task %s): status %d, the route is not mounted", want.Method, want.Path, want.ID, want.Task, rec.Code)
		}
	}
}
