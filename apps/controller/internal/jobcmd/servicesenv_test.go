package jobcmd

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/jobsvc"
)

func writeSvcFile(t *testing.T, dir, name, body string) string {
	t.Helper()
	p := filepath.Join(dir, name)
	if err := os.WriteFile(p, []byte(body), 0o600); err != nil {
		t.Fatal(err)
	}
	return p
}

func TestServicesEnvWritesPostgresAndEveryService(t *testing.T) {
	dir := t.TempDir()
	pw := strings.Repeat("Ab1", 4) // made at run time, never a literal secret
	db := writeSvcFile(t, dir, "db.env", "PGHOST=h\nPGPASSWORD="+pw+"\n")
	svcText, err := jobsvc.EnvFile([]jobsvc.Access{
		{Spec: jobsvc.Spec{Name: jobsvc.MySQL}.Resolved(), Host: "m", Password: pw},
		{Spec: jobsvc.Spec{Name: jobsvc.Redis}.Resolved(), Host: "r", Password: pw},
		{Spec: jobsvc.Spec{Name: jobsvc.MongoDB}.Resolved(), Host: "g", Password: pw},
		{Spec: jobsvc.Spec{Name: "q", Image: "x:1", Port: 5672, HostEnv: "Q_HOST", PortEnv: "Q_PORT"}, Host: "q"},
	})
	if err != nil {
		t.Fatal(err)
	}
	svc := writeSvcFile(t, dir, "services.env", svcText)
	gh := filepath.Join(dir, "github_env")
	var out, errw strings.Builder
	if code := ServicesEnv(envOf(map[string]string{EnvFileVar: db, ServicesEnvFileVar: svc, "GITHUB_ENV": gh}, &out, &errw)); code != 0 {
		t.Fatalf("exit %d: %s", code, errw.String())
	}
	got, _ := os.ReadFile(gh)
	for _, want := range []string{"PGHOST=h", "MYSQL_HOST=m", "MYSQL_PORT=3306", "REDIS_URL=redis://:" + pw + "@r:6379/0",
		"MONGODB_URI=mongodb://crsp:" + pw + "@g:27017/crsp?authSource=admin", "Q_HOST=q", "Q_PORT=5672"} {
		if !strings.Contains(string(got), want+"\n") {
			t.Errorf("GITHUB_ENV lacks %q:\n%s", want, got)
		}
	}
	if strings.Count(out.String(), "::add-mask::") != 5 {
		t.Errorf("secrets not masked:\n%s", out.String())
	}
	for _, l := range strings.Split(out.String(), "\n") {
		if strings.Contains(l, pw) && !strings.HasPrefix(l, "::add-mask::") {
			t.Errorf("password printed: %q", l)
		}
	}
	for _, plain := range []string{"m", "5672", "3306", "crsp"} {
		if strings.Contains(out.String(), "::add-mask::"+plain+"\n") {
			t.Errorf("plain value %q was masked", plain)
		}
	}
}

func TestServicesEnvWithoutServicesDoesNothing(t *testing.T) {
	var out, errw strings.Builder
	if code := ServicesEnv(envOf(map[string]string{"GITHUB_ENV": "x"}, &out, &errw)); code != 0 || !strings.Contains(out.String(), "nothing to do") {
		t.Fatalf("exit %d out %q", code, out.String())
	}
}

func TestServicesEnvFailures(t *testing.T) {
	dir := t.TempDir()
	var out, errw strings.Builder
	if ServicesEnv(envOf(map[string]string{ServicesEnvFileVar: "/nope"}, &out, &errw)) == 0 {
		t.Error("missing GITHUB_ENV must fail")
	}
	if ServicesEnv(envOf(map[string]string{ServicesEnvFileVar: "/nope", "GITHUB_ENV": "x"}, &out, &errw)) == 0 {
		t.Error("missing file must fail")
	}
	empty := writeSvcFile(t, dir, "empty.env", "")
	if ServicesEnv(envOf(map[string]string{ServicesEnvFileVar: empty, "GITHUB_ENV": filepath.Join(dir, "g")}, &out, &errw)) == 0 {
		t.Error("empty file must fail")
	}
}

func TestDbEnvStaysPostgresOnly(t *testing.T) {
	dir := t.TempDir()
	db := writeSvcFile(t, dir, "db.env", "PGHOST=h\n")
	svc := writeSvcFile(t, dir, "services.env", "Q_HOST=q\n")
	gh := filepath.Join(dir, "github_env")
	var out, errw strings.Builder
	if code := DBEnv(envOf(map[string]string{EnvFileVar: db, ServicesEnvFileVar: svc, "GITHUB_ENV": gh}, &out, &errw)); code != 0 {
		t.Fatal(errw.String())
	}
	got, _ := os.ReadFile(gh)
	if string(got) != "PGHOST=h\n" {
		t.Fatalf("db-env wrote %q", got)
	}
}
