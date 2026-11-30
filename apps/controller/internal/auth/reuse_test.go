package auth

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"net/http"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

func TestCheckAppName(t *testing.T) { // CRSP496
	ctx := context.Background()
	t.Run("a free name is used as written", func(t *testing.T) {
		e := newEnv(t)
		c, err := e.svc.CheckAppName(ctx, " crsp-home ")
		if err != nil || !c.Checked || c.Taken || c.Suggestion != "" || c.Name != "crsp-home" || c.Slug != "crsp-home" {
			t.Fatalf("%+v %v", c, err)
		}
	})
	t.Run("a taken name gets the next free name", func(t *testing.T) {
		e := newEnv(t)
		e.fake.TakenSlugs = map[string]bool{"crsp-home": true, "crsp-home-2": true}
		c, err := e.svc.CheckAppName(ctx, "CRSP Home")
		if err != nil || !c.Checked || !c.Taken || c.Suggestion != "CRSP Home-3" {
			t.Fatalf("%+v %v", c, err)
		}
		// The suggestion is a name the manifest takes.
		if _, err := BuildManifest(ManifestOptions{AppName: c.Suggestion, ConsoleURLs: []string{devConsole}}); err != nil {
			t.Fatal(err)
		}
	})
	t.Run("a long name is cut to fit the number", func(t *testing.T) {
		e := newEnv(t)
		long := strings.Repeat("a", 34)
		e.fake.TakenSlugs = map[string]bool{long: true}
		c, err := e.svc.CheckAppName(ctx, long)
		if err != nil || c.Suggestion != strings.Repeat("a", 32)+"-2" || !appNameRE.MatchString(c.Suggestion) {
			t.Fatalf("%+v %v", c, err)
		}
	})
	t.Run("GitHub not answering never blocks the setup", func(t *testing.T) {
		e := newEnv(t)
		e.fake.FailNext(http.StatusBadGateway)
		c, err := e.svc.CheckAppName(ctx, "crsp-home")
		if err != nil || c.Checked || c.Taken || c.Name != "crsp-home" {
			t.Fatalf("%+v %v", c, err)
		}
		e.fake.TakenSlugs = map[string]bool{"crsp-home": true}
		e.fake.FailMatching("/apps/crsp-home-2", http.StatusBadGateway, 1)
		c, err = e.svc.CheckAppName(ctx, "crsp-home")
		if err != nil || !c.Taken || c.Suggestion != "" {
			t.Fatalf("taken, then no answer for the next name: %+v %v", c, err)
		}
	})
	t.Run("a bad name and a finished setup are refused", func(t *testing.T) {
		e := newEnv(t)
		var inv *InvalidError
		if _, err := e.svc.CheckAppName(ctx, "bad/name"); !errors.As(err, &inv) {
			t.Fatalf("%v", err)
		}
		e.withApp()
		if _, err := e.svc.CheckAppName(ctx, "crsp-home"); !errors.Is(err, ErrSetupDone) {
			t.Fatalf("%v", err)
		}
	})
}

// reuseEnv is an env whose fake GitHub holds an App made earlier: its key,
// client secret and webhook secret are made at run time.
type reuseEnv struct {
	*env
	key     []byte
	secret  string
	hook    string
	request ExistingApp
}

func newReuseEnv(t *testing.T) *reuseEnv {
	t.Helper()
	e := newEnv(t)
	e.fake.ClientSecret = "cs-" + RandomToken(12)
	e.fake.CallbackURLs = map[string]bool{devConsole + CallbackPath: true}
	r := &reuseEnv{env: e, key: pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(key())}),
		secret: e.fake.ClientSecret, hook: "wh-" + RandomToken(12)}
	r.request = ExistingApp{AppID: e.fake.AppID, PrivateKeyPEM: r.key, ClientSecret: r.secret, ConsoleURLs: []string{devConsole}}
	return r
}

func TestUseExistingApp(t *testing.T) { // CRSP496
	ctx := context.Background()
	r := newReuseEnv(t)
	var saved []string
	r.svc.cfg.SaveRegistered = func(_ context.Context, o []string) error { saved = o; return nil }
	rec, err := r.svc.UseExistingApp(ctx, r.request)
	if err != nil {
		t.Fatal(err)
	}
	if rec.ID != r.fake.AppID || rec.Slug != "crsp-dev-fake" || rec.OwnerLogin != "octo-owner" || rec.ClientID == "" || rec.WebhookActive {
		t.Fatalf("%+v", rec)
	}
	st, _ := r.svc.State(ctx)
	if !st.HasApp || st.App.ID != rec.ID {
		t.Fatalf("the App is the controller's App: %+v", st)
	}
	// Stored the way the manifest stores: secrets in the OS store only.
	for name, want := range map[string]string{github.SecretPrivateKey: string(r.key), github.SecretClientSecret: r.secret} {
		got, err := r.secrets.Get(ctx, secretKey(rec.ID, name))
		if err != nil || string(got) != want {
			t.Fatalf("%s not stored: %v", name, err)
		}
	}
	if _, err := r.secrets.Get(ctx, secretKey(rec.ID, github.SecretWebhookSecret)); err == nil {
		t.Fatal("no webhook secret was given")
	}
	if len(r.apps) != 1 || r.apps[0].ID != rec.ID {
		t.Fatalf("the GitHub client is told about the App: %+v", r.apps)
	}
	if len(saved) != 1 || saved[0] != devConsole {
		t.Fatalf("the confirmed sign-in address is kept: %v", saved)
	}
	if !hasAudit(r.store, "setup.app_reused") {
		t.Fatal("audit")
	}
	var rows []string
	for _, a := range r.store.AuditEvents() {
		rows = append(rows, a.Subject, a.Detail)
	}
	noSecretIn(t, rows, string(r.key), r.secret)
	// A second App is refused once one is set up.
	if _, err := r.svc.UseExistingApp(ctx, r.request); !errors.Is(err, ErrSetupDone) {
		t.Fatalf("%v", err)
	}
}

func TestUseExistingAppWithWebhook(t *testing.T) { // CRSP496
	ctx := context.Background()
	r := newReuseEnv(t)
	r.fake.AppEvents = []string{"workflow_job", "repository"}
	req := r.request
	req.WebhookSecret = r.hook
	rec, err := r.svc.UseExistingApp(ctx, req)
	if err != nil || !rec.WebhookActive {
		t.Fatalf("%+v %v", rec, err)
	}
	got, err := r.secrets.Get(ctx, secretKey(rec.ID, github.SecretWebhookSecret))
	if err != nil || string(got) != r.hook {
		t.Fatalf("webhook secret: %v", err)
	}
}

func TestUseExistingAppRefusals(t *testing.T) { // CRSP496
	ctx := context.Background()
	other, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	otherPEM := pem.EncodeToMemory(&pem.Block{Type: "RSA PRIVATE KEY", Bytes: x509.MarshalPKCS1PrivateKey(other)})
	cases := []struct {
		name  string
		setup func(r *reuseEnv, o *ExistingApp)
		want  string
	}{
		{"no App ID", func(_ *reuseEnv, o *ExistingApp) { o.AppID = 0 }, "Write the App ID"},
		{"no key", func(_ *reuseEnv, o *ExistingApp) { o.PrivateKeyPEM = nil }, "private key"},
		{"no client secret", func(_ *reuseEnv, o *ExistingApp) { o.ClientSecret = " " }, "client secret"},
		{"not a key", func(_ *reuseEnv, o *ExistingApp) { o.PrivateKeyPEM = []byte("not " + "a key") }, "not a GitHub App private key"},
		{"a key of another App", func(_ *reuseEnv, o *ExistingApp) { o.PrivateKeyPEM = otherPEM }, "does not accept this key"},
		{"a wrong App ID", func(_ *reuseEnv, o *ExistingApp) { o.AppID++ }, "Check the App ID"},
		{"an organization's App for a personal account", func(r *reuseEnv, _ *ExistingApp) {
			r.fake.AppOwner.Login, r.fake.AppOwner.Type = "octo-org", "Organization"
		}, "belongs to the organization octo-org"},
		{"another organization", func(r *reuseEnv, o *ExistingApp) {
			r.fake.AppOwner.Login, r.fake.AppOwner.Type = "octo-org", "Organization"
			o.Organization = "other-org"
		}, "not to the organization other-org"},
		{"a personal App for an organization", func(_ *reuseEnv, o *ExistingApp) { o.Organization = "octo-org" }, "not to the organization octo-org"},
		{"a missing permission", func(r *reuseEnv, _ *ExistingApp) {
			p := copyPerms()
			delete(p, "administration")
			r.fake.SetAppPermissions(p)
		}, "administration to write (it has no access)"},
		{"a permission too low", func(r *reuseEnv, _ *ExistingApp) {
			p := copyPerms()
			p["actions_variables"] = "read"
			r.fake.SetAppPermissions(p)
		}, "actions_variables to write (it has read)"},
		{"a permission crsp does not use", func(r *reuseEnv, _ *ExistingApp) {
			p := copyPerms()
			p["issues"] = "write"
			r.fake.SetAppPermissions(p)
		}, "issues to no access (it has write)"},
		{"a webhook without the events", func(r *reuseEnv, o *ExistingApp) {
			r.fake.AppEvents = []string{"workflow_job"}
			o.WebhookSecret = r.hook
		}, "does not subscribe to repository"},
		{"a wrong client secret", func(_ *reuseEnv, o *ExistingApp) { o.ClientSecret += "x" }, "does not accept this client secret"},
		{"an unknown sign-in address", func(r *reuseEnv, _ *ExistingApp) { r.fake.CallbackURLs = map[string]bool{} }, "Callback URL, add " + devConsole + CallbackPath},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			r := newReuseEnv(t)
			o := r.request
			c.setup(r, &o)
			_, err := r.svc.UseExistingApp(ctx, o)
			var inv *InvalidError
			if !errors.As(err, &inv) || !strings.Contains(inv.Msg, c.want) {
				t.Fatalf("want an answer naming %q, got %v", c.want, err)
			}
			if st, _ := r.svc.State(ctx); st.HasApp {
				t.Fatal("a refused App is not kept")
			}
			if keys := r.secrets.Keys(); len(keys) != 0 {
				t.Fatalf("a refused App keeps no secret: %v", keys)
			}
			if !hasAudit(r.store, "setup.app_reuse_failed") {
				t.Fatal("the refusal is audited")
			}
			var texts []string
			for _, a := range r.store.AuditEvents() {
				texts = append(texts, a.Subject, a.Detail)
			}
			noSecretIn(t, append(texts, err.Error()), string(o.PrivateKeyPEM), strings.TrimSpace(o.ClientSecret), o.WebhookSecret)
		})
	}
}

func TestUseExistingAppGitHubDown(t *testing.T) { // CRSP496
	r := newReuseEnv(t)
	r.fake.FailNext(http.StatusBadGateway)
	if _, err := r.svc.UseExistingApp(context.Background(), r.request); !errors.Is(err, github.ErrUnavailable) {
		t.Fatalf("%v", err)
	}
	if st, _ := r.svc.State(context.Background()); st.HasApp {
		t.Fatal("nothing is kept")
	}
}

func TestUseExistingAppStoreFails(t *testing.T) { // CRSP496: the same store code as the manifest
	r := newReuseEnv(t)
	r.svc.cfg.Secrets = failingPut{r.secrets}
	_, err := r.svc.UseExistingApp(context.Background(), r.request)
	var made *AppCreatedError
	if err == nil || errors.As(err, &made) {
		t.Fatalf("an App made earlier is not a half-made App: %v", err)
	}
	if st, _ := r.svc.State(context.Background()); st.HasApp {
		t.Fatal("nothing is kept")
	}
}

func TestAppFitProblem(t *testing.T) { // CRSP496
	app := github.App{OwnerLogin: "Octo-Org", OwnerType: "Organization", Permissions: copyPerms(), Events: []string{"repository", "workflow_job"}}
	if msg := AppFitProblem(app, "octo-org", true); msg != "" {
		t.Fatalf("an App the manifest would make fits: %s", msg)
	}
	app.Events = nil
	if msg := AppFitProblem(app, "octo-org", false); msg != "" {
		t.Fatalf("without a webhook the events are not needed: %s", msg)
	}
	if msg := AppFitProblem(app, "octo-org", true); !strings.Contains(msg, "workflow_job, repository") {
		t.Fatal(msg)
	}
}

func copyPerms() map[string]string {
	p := map[string]string{}
	for k, v := range Permissions {
		p[k] = v
	}
	return p
}
