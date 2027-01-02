package lancache

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"time"
)

// The job side of the cache service (crsp-cache, CRSP971): who a caller is.
// The repository of a request comes only from what the agent wrote down for the
// pool that holds the caller's address, never from the request itself. Each
// runner also gets a signed token for the package addresses.

// ErrJobToken is returned for a token that is forged, changed or expired.
var ErrJobToken = errors.New("the job token is not valid")

// JobToken is what one runner's token says.
type JobToken struct {
	ID     string `json:"id"`
	RepoID string `json:"repo"`
	Runner string `json:"runner"`
	// Exp is the Unix time the token ends.
	Exp int64 `json:"exp"`
}

// NewTokenID is a random token id.
func NewTokenID() (string, error) {
	b := make([]byte, 8)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("make a token id: %w", err)
	}
	return hex.EncodeToString(b), nil
}

func jobMAC(key []byte, body string) string {
	m := hmac.New(sha256.New, key)
	_, _ = m.Write([]byte("job\n" + body))
	return base64.RawURLEncoding.EncodeToString(m.Sum(nil))
}

// SignJobToken makes the wire form of a token: body.mac, both URL safe.
func SignJobToken(key []byte, t JobToken) string {
	b, _ := json.Marshal(t) // a struct of strings and an int always marshals
	body := base64.RawURLEncoding.EncodeToString(b)
	return body + "." + jobMAC(key, body)
}

// VerifyJobToken reads a token that this key signed and that has not ended.
func VerifyJobToken(key []byte, token string, now time.Time) (JobToken, error) {
	body, mac, ok := strings.Cut(token, ".")
	if !ok || len(key) == 0 || !hmac.Equal([]byte(mac), []byte(jobMAC(key, body))) {
		return JobToken{}, ErrJobToken
	}
	b, err := base64.RawURLEncoding.DecodeString(body)
	if err != nil {
		return JobToken{}, ErrJobToken
	}
	var t JobToken
	if err := json.Unmarshal(b, &t); err != nil || now.Unix() >= t.Exp {
		return JobToken{}, ErrJobToken
	}
	return t, nil
}

// PoolGrant is what the agent writes for one pool: the address its container
// has on its own cache network, its repository and whether it may save now.
type PoolGrant struct {
	Pool   string `json:"pool"`
	IP     string `json:"ip"`
	RepoID string `json:"repo_id"`
	// RepoKey is owner__repo, the scope of the package addresses.
	RepoKey string `json:"repo_key"`
	// Write is true only when every runner of the pool is known to run code of
	// the repository's own branches.
	Write bool `json:"write"`
	// Tokens are the ids of the runner tokens that still count. A token that is
	// not listed is revoked.
	Tokens []string `json:"tokens"`
}

// HasToken says whether the token id still counts.
func (g PoolGrant) HasToken(id string) bool { return slices.Contains(g.Tokens, id) }

// Folder and file names inside the data folder of the service.
const (
	GrantDir = "grants"
	KeyFile  = "key"
)

// GrantFor finds the grant of the pool that has this address. No grant means
// the caller is nobody this service serves.
func GrantFor(dataDir, ip string) (PoolGrant, bool) {
	if ip == "" {
		return PoolGrant{}, false
	}
	entries, err := os.ReadDir(filepath.Join(dataDir, GrantDir))
	if err != nil {
		return PoolGrant{}, false
	}
	for _, e := range entries {
		if e.IsDir() || !strings.HasSuffix(e.Name(), ".json") {
			continue
		}
		b, err := os.ReadFile(filepath.Join(dataDir, GrantDir, e.Name()))
		if err != nil {
			continue
		}
		var g PoolGrant
		if err := json.Unmarshal(b, &g); err == nil && g.IP == ip && g.RepoID != "" {
			return g, true
		}
	}
	return PoolGrant{}, false
}
