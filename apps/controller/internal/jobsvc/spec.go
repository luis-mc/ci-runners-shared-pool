package jobsvc

import (
	"crypto/rand"
	"errors"
	"fmt"
	"io"
	"net/url"
	"regexp"
	"sort"
	"strconv"
	"strings"
)

// ErrBadService is returned for a service a profile cannot run.
var ErrBadService = errors.New("jobsvc: bad service")

// Built-in service names.
const (
	Postgres = "postgres"
	MySQL    = "mysql"
	Redis    = "redis"
	MongoDB  = "mongodb"
)

// Spec is one service of a profile. A built-in names only Name; a generic
// service sets Image, Port and the env names that receive its host and port.
type Spec struct {
	Name  string `json:"name"`
	Image string `json:"image,omitempty"`
	Port  int    `json:"port,omitempty"`
	// HostEnv and PortEnv name the variables of a generic service that carry
	// its host and its port. Either may be empty.
	HostEnv string `json:"host_env,omitempty"`
	PortEnv string `json:"port_env,omitempty"`
}

type builtin struct {
	image string
	port  int
}

var builtins = map[string]builtin{
	Postgres: {"postgres:16", 5432},
	MySQL:    {"mysql:8", 3306},
	Redis:    {"redis:7", 6379},
	MongoDB:  {"mongo:7", 27017},
}

var (
	nameRe = regexp.MustCompile(`^[a-z][a-z0-9-]{0,29}$`)
	envRe  = regexp.MustCompile(`^[A-Z_][A-Z0-9_]{0,63}$`)
	imgRe  = regexp.MustCompile(`^[a-z0-9][a-z0-9._/-]{0,127}(:[A-Za-z0-9._-]{1,128})?(@sha256:[0-9a-f]{64})?$`)
)

// IsBuiltin says whether name is one of the built-in services.
func IsBuiltin(name string) bool { _, ok := builtins[name]; return ok }

// Resolved fills a built-in's image and port.
func (s Spec) Resolved() Spec {
	if b, ok := builtins[s.Name]; ok {
		s.Image, s.Port = b.image, b.port
	}
	return s
}

// Validate checks one service.
func (s Spec) Validate() error {
	if !nameRe.MatchString(s.Name) {
		return fmt.Errorf("%w: name %q must be lower case letters, digits and dashes", ErrBadService, s.Name)
	}
	if IsBuiltin(s.Name) {
		if s.Image != "" || s.Port != 0 || s.HostEnv != "" || s.PortEnv != "" {
			return fmt.Errorf("%w: %s is built in; its image, port and names are fixed", ErrBadService, s.Name)
		}
		return nil
	}
	if !imgRe.MatchString(s.Image) {
		return fmt.Errorf("%w: %s needs an image name", ErrBadService, s.Name)
	}
	if s.Port < 1 || s.Port > 65535 {
		return fmt.Errorf("%w: %s needs a port from 1 to 65535", ErrBadService, s.Name)
	}
	if s.HostEnv == "" && s.PortEnv == "" {
		return fmt.Errorf("%w: %s needs at least one variable name for the job", ErrBadService, s.Name)
	}
	for _, e := range []string{s.HostEnv, s.PortEnv} {
		if e != "" && !envRe.MatchString(e) {
			return fmt.Errorf("%w: %q is not a variable name", ErrBadService, e)
		}
	}
	return nil
}

// ValidateAll checks a profile's list: each service and no repeated name.
func ValidateAll(list []Spec) error {
	seen := map[string]bool{}
	for _, s := range list {
		if err := s.Validate(); err != nil {
			return err
		}
		if seen[s.Name] {
			return fmt.Errorf("%w: %s is listed twice", ErrBadService, s.Name)
		}
		seen[s.Name] = true
	}
	return nil
}

// KV is one variable for the job.
type KV struct{ Key, Value string }

// Access is what a started service gives the job. Host is the service's name
// on the job's network.
type Access struct {
	Spec     Spec
	Host     string
	Password string // generated for the job; empty for a generic service
}

// Secret says which keys carry a value the job log must hide.
var secretKeys = map[string]bool{
	"MYSQL_PASSWORD": true, "MYSQL_URL": true, "REDIS_URL": true, "MONGODB_URI": true,
}

// IsSecretKey says whether the value of key is masked in the job log.
func IsSecretKey(k string) bool { return secretKeys[k] }

const (
	mysqlUser = "crsp"
	mysqlDB   = "crsp"
	mongoUser = "crsp"
	mongoDB   = "crsp"
)

// Env returns the job's variables of one service, in a stable order.
// Postgres is not here: `crsp db-env` and db.env own its variables.
func (a Access) Env() ([]KV, error) {
	port := strconv.Itoa(a.Spec.Port)
	hp := a.Host + ":" + port
	switch a.Spec.Name {
	case MySQL:
		u := url.URL{Scheme: "mysql", User: url.UserPassword(mysqlUser, a.Password), Host: hp, Path: "/" + mysqlDB}
		return []KV{{"MYSQL_HOST", a.Host}, {"MYSQL_PORT", port}, {"MYSQL_USER", mysqlUser},
			{"MYSQL_PASSWORD", a.Password}, {"MYSQL_DATABASE", mysqlDB}, {"MYSQL_URL", u.String()}}, nil
	case Redis:
		u := url.URL{Scheme: "redis", User: url.UserPassword("", a.Password), Host: hp, Path: "/0"}
		return []KV{{"REDIS_URL", u.String()}}, nil
	case MongoDB:
		u := url.URL{Scheme: "mongodb", User: url.UserPassword(mongoUser, a.Password), Host: hp, Path: "/" + mongoDB, RawQuery: "authSource=admin"}
		return []KV{{"MONGODB_URI", u.String()}}, nil
	case Postgres:
		return nil, nil
	}
	var kv []KV
	if a.Spec.HostEnv != "" {
		kv = append(kv, KV{a.Spec.HostEnv, a.Host})
	}
	if a.Spec.PortEnv != "" {
		kv = append(kv, KV{a.Spec.PortEnv, port})
	}
	if len(kv) == 0 {
		return nil, fmt.Errorf("%w: %s has no variable names", ErrBadService, a.Spec.Name)
	}
	return kv, nil
}

// EnvFile is the text of services.env (KEY=value lines) for every access. It
// holds secrets: the caller writes it with mode 0600 into the runner folder.
func EnvFile(list []Access) (string, error) {
	var b strings.Builder
	for _, a := range list {
		kv, err := a.Env()
		if err != nil {
			return "", err
		}
		for _, e := range kv {
			if strings.ContainsAny(e.Value, "\r\n") {
				return "", fmt.Errorf("%w: a value of %s has a line break", ErrBadService, e.Key)
			}
			b.WriteString(e.Key + "=" + e.Value + "\n")
		}
	}
	return b.String(), nil
}

const pwAlphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

// NewPassword makes a random password from r (crypto/rand when nil).
func NewPassword(r io.Reader) (string, error) {
	if r == nil {
		r = rand.Reader
	}
	buf := make([]byte, 32)
	if _, err := io.ReadFull(r, buf); err != nil {
		return "", err
	}
	out := make([]byte, len(buf))
	for i, b := range buf {
		out[i] = pwAlphabet[int(b)%len(pwAlphabet)]
	}
	return string(out), nil
}

// Names returns the service names, sorted.
func Names(list []Spec) []string {
	out := make([]string, 0, len(list))
	for _, s := range list {
		out = append(out, s.Name)
	}
	sort.Strings(out)
	return out
}

// HasPostgres says whether the list names the built-in postgres.
func HasPostgres(list []Spec) bool {
	for _, s := range list {
		if s.Name == Postgres {
			return true
		}
	}
	return false
}
