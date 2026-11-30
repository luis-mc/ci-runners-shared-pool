package auth

import (
	"context"
	"errors"
	"fmt"
	"sort"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// maxAppName is the longest App name the manifest takes (appNameRE).
const maxAppName = 34

// nameTries bounds the names tried after a taken one (name-2 to name-11).
// GitHub's public API allows 60 calls an hour without credentials.
const nameTries = 10

// NameCheck is the answer of the App name check before the manifest flow
// (CRSP496).
type NameCheck struct {
	Name string
	Slug string
	// Checked is false when GitHub did not answer: the name is used as written.
	Checked bool
	Taken   bool
	// Suggestion is the first free name-2, name-3, ... when Taken; empty when
	// none was found or GitHub stopped answering.
	Suggestion string
}

// CheckAppName asks GitHub, without credentials, whether an App already has
// the name's slug, and finds the next free name when it has (CRSP496). A
// failed lookup never stops the setup: the answer is then not Checked. The
// caller has checked the setup cookie.
func (s *Service) CheckAppName(ctx context.Context, name string) (NameCheck, error) {
	if _, err := s.store.GetApp(ctx); err == nil {
		return NameCheck{}, ErrSetupDone
	}
	name = strings.TrimSpace(name)
	if !appNameRE.MatchString(name) {
		return NameCheck{}, Invalid("app name: use letters, numbers, spaces, dashes and underscores, up to 34 characters")
	}
	out := NameCheck{Name: name, Slug: github.AppSlug(name)}
	taken, err := s.cfg.GitHub.AppNameTaken(ctx, out.Slug)
	if err != nil {
		return out, nil
	}
	out.Checked, out.Taken = true, taken
	if !taken {
		return out, nil
	}
	for n := 2; n < 2+nameTries; n++ {
		cand := numberedName(name, n)
		t, err := s.cfg.GitHub.AppNameTaken(ctx, github.AppSlug(cand))
		if err != nil {
			return out, nil
		}
		if !t {
			out.Suggestion = cand
			return out, nil
		}
	}
	return out, nil
}

// numberedName is name-n, the name cut so the whole stays a valid App name.
func numberedName(name string, n int) string {
	suffix := "-" + strconv.Itoa(n)
	if len(name)+len(suffix) > maxAppName {
		name = strings.TrimRight(name[:maxAppName-len(suffix)], " -_")
	}
	return name + suffix
}

// ExistingApp is an App the person made before, with the credentials only
// they have: GitHub never gives an App's key or secrets again (CRSP496).
type ExistingApp struct {
	AppID         int64
	PrivateKeyPEM []byte
	ClientSecret  string
	// WebhookSecret is empty for an App without a webhook.
	WebhookSecret string
	// Organization is empty for a personal account.
	Organization string
	ConsoleURLs  []string
}

// UseExistingApp checks an App made earlier and stores it the way the
// manifest path does (CRSP496). The key signs an App JWT and GitHub's GET
// /app must accept it for that App id; the owner, the permissions and the
// events must be what the manifest would have made; GitHub must accept the
// client secret and the console's sign-in address. A refusal names what to
// change at GitHub and keeps nothing. No secret is part of an error or an
// audit row. The caller has checked the setup cookie.
func (s *Service) UseExistingApp(ctx context.Context, o ExistingApp) (AppRecord, error) {
	if _, err := s.store.GetApp(ctx); err == nil {
		return AppRecord{}, ErrSetupDone
	}
	subject := ""
	if o.AppID > 0 {
		subject = strconv.FormatInt(o.AppID, 10)
	}
	fail := func(reason string, err error) (AppRecord, error) {
		s.audit(ctx, "setup", "setup.app_reuse_failed", "github_app", subject, reason, "failed")
		return AppRecord{}, err
	}
	o.ClientSecret = strings.TrimSpace(o.ClientSecret)
	o.WebhookSecret = strings.TrimSpace(o.WebhookSecret)
	o.Organization = strings.TrimSpace(o.Organization)
	switch {
	case o.AppID <= 0:
		return fail("no App ID", Invalid("Write the App ID. It is on the App's page at GitHub, under About."))
	case len(o.PrivateKeyPEM) == 0 || len(o.PrivateKeyPEM) > maxKeyPEM:
		return fail("no private key", Invalid("Add the App's private key, the .pem file. Make one on the App's page at GitHub, under Private keys."))
	case o.ClientSecret == "":
		return fail("no client secret", Invalid("Write the App's client secret. Make one on the App's page at GitHub, under Client secrets."))
	}
	cbs, err := CallbackURLs(o.ConsoleURLs)
	if err != nil {
		return fail("bad console address", err)
	}
	app, err := s.cfg.GitHub.ReadAppWithKey(ctx, o.AppID, o.PrivateKeyPEM)
	switch {
	case errors.Is(err, github.ErrBadKey):
		return fail("not a usable private key", Invalid("That is not a GitHub App private key. Use the .pem file from the App's page at GitHub, under Private keys."))
	case errors.Is(err, github.ErrKeyRefused):
		return fail("GitHub refused the key", Invalid("GitHub does not accept this key for App ID %d. Check the App ID on the App's page at GitHub, under About, and use a private key of that App.", o.AppID))
	case err != nil:
		return fail("could not read the App at GitHub", err)
	}
	subject = app.Slug
	if msg := AppFitProblem(app, o.Organization, o.WebhookSecret != ""); msg != "" {
		return fail("the App does not fit", Invalid("%s", msg))
	}
	if err := s.cfg.GitHub.CheckClientSecret(ctx, app.ClientID, o.ClientSecret); errors.Is(err, github.ErrClientSecretRefused) {
		return fail("GitHub refused the client secret", Invalid("GitHub does not accept this client secret for %s. Make a new client secret on the App's page at GitHub, under Client secrets.", app.Slug))
	}
	origins := make([]string, 0, len(cbs))
	for _, cb := range cbs {
		known, perr := s.cfg.GitHub.CheckRedirectURIFor(ctx, app.ClientID, cb)
		if perr == nil && !known {
			return fail("GitHub does not know the sign-in address", Invalid("The App does not list this sign-in address. On the App's page at GitHub, under Callback URL, add %s and save. Then try again.", cb))
		}
		origins = append(origins, strings.TrimSuffix(cb, CallbackPath))
	}
	creds := github.AppCredentials{App: app, PrivateKeyPEM: o.PrivateKeyPEM, ClientSecret: o.ClientSecret, WebhookSecret: o.WebhookSecret}
	rec, err := s.keepApp(ctx, creds, o.WebhookSecret != "", origins)
	if err != nil {
		return fail("the App was not saved", err)
	}
	s.audit(ctx, "setup", "setup.app_reused", "github_app", rec.Slug, "", "done")
	return rec, nil
}

// AppFitProblem says what to change at GitHub so the App is the one the
// manifest would make: the account that owns it, exactly the permissions of
// R5.23, and with a webhook the events workflow_job and repository. Empty
// when the App fits.
func AppFitProblem(app github.App, organization string, webhook bool) string {
	switch {
	case organization == "" && !strings.EqualFold(app.OwnerType, "User"):
		return fmt.Sprintf("The App belongs to the organization %s, not to a personal account. Choose An organization and write %s, or use an App of your personal account.", app.OwnerLogin, app.OwnerLogin)
	case organization != "" && (!strings.EqualFold(app.OwnerType, "Organization") || !strings.EqualFold(app.OwnerLogin, organization)):
		return fmt.Sprintf("The App belongs to %s, not to the organization %s. Choose the account that owns the App, or use an App made in %s.", app.OwnerLogin, organization, organization)
	}
	var wrong []string
	names := map[string]bool{}
	for n := range Permissions {
		names[n] = true
	}
	for n := range app.Permissions {
		names[n] = true
	}
	for n := range names {
		want, got := Permissions[n], app.Permissions[n]
		if want == got {
			continue
		}
		if want == "" {
			want = "no access"
		}
		if got == "" {
			got = "no access"
		}
		wrong = append(wrong, fmt.Sprintf("%s to %s (it has %s)", n, want, got))
	}
	if len(wrong) > 0 {
		sort.Strings(wrong)
		return "The App's permissions are not the ones crsp needs. On the App's page at GitHub, under Permissions & events, set " +
			strings.Join(wrong, ", ") + ". Save, then try again."
	}
	if webhook {
		have := map[string]bool{}
		for _, e := range app.Events {
			have[e] = true
		}
		var missing []string
		for _, e := range Events {
			if !have[e] {
				missing = append(missing, e)
			}
		}
		if len(missing) > 0 {
			return "The App does not subscribe to " + strings.Join(missing, ", ") +
				". On the App's page at GitHub, under Permissions & events, tick them under Subscribe to events. Save, then try again."
		}
	}
	return ""
}
