package aws

import (
	"context"
	"sync"
	"time"
)

// Credentials are one short-lived AWS session (aws-overflow R5.10). They are never written, logged, audited or
// returned by the API.
type Credentials struct {
	AccessKeyID, SecretAccessKey, SessionToken string
	Expires                                    time.Time
}

// CredentialSource trades the controller's certificate for Credentials (IAM Roles Anywhere CreateSession).
type CredentialSource interface {
	Session(ctx context.Context, c Connection) (Credentials, error)
}

// RefreshMargin: credentials are fetched again this long before they expire (R5.10).
const RefreshMargin = 5 * time.Minute

// CachedSource keeps the credentials in memory only and fetches new ones RefreshMargin before expiry.
type CachedSource struct {
	Inner CredentialSource
	Now   func() time.Time

	mu  sync.Mutex
	cur Credentials
}

// Session returns the cached credentials, or fetches new ones when they are missing or near their end.
func (s *CachedSource) Session(ctx context.Context, c Connection) (Credentials, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	now := time.Now
	if s.Now != nil {
		now = s.Now
	}
	if s.cur.AccessKeyID != "" && now().Add(RefreshMargin).Before(s.cur.Expires) {
		return s.cur, nil
	}
	cr, err := s.Inner.Session(ctx, c)
	if err != nil {
		return Credentials{}, err
	}
	s.cur = cr
	return cr, nil
}

// Forget drops the cached credentials (Disconnect).
func (s *CachedSource) Forget() {
	s.mu.Lock()
	s.cur = Credentials{}
	s.mu.Unlock()
}
