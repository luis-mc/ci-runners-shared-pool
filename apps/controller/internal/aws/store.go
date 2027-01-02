package aws

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/secrets"
)

// The secret-store keys of the connection (aws-overflow R5.20). A key name says what it holds and is not itself secret.
const (
	keyConnection = secrets.Key("crsp/aws/connection")
	keyCAKey      = secrets.Key("crsp/aws/ca-key")
	keyCACert     = secrets.Key("crsp/aws/ca-cert")
	keyLeafKey    = secrets.Key("crsp/aws/leaf-key")
	keyLeafCert   = secrets.Key("crsp/aws/leaf-cert")
)

// Store keeps the connection document and the keys in the OS secret store, never in the database, a config file, a
// log, an API answer or the audit log (R5.20, R6.1).
type Store struct{ Secrets secrets.Store }

const keyControllerID = secrets.Key("crsp/aws/controller-id")

// ControllerID returns the id that tags this controller's instances and names its stack. It is made once and kept, also
// across Disconnect, so a stack left in AWS still matches.
func (s *Store) ControllerID(ctx context.Context) (string, error) {
	b, err := s.Secrets.Get(ctx, keyControllerID)
	if err == nil {
		return string(b), nil
	}
	if !errors.Is(err, secrets.ErrNotFound) {
		return "", err
	}
	raw := make([]byte, 4)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	id := hex.EncodeToString(raw)
	return id, s.Secrets.Put(ctx, keyControllerID, []byte(id))
}

// Load reads the connection; a missing one is the not_connected state.
func (s *Store) Load(ctx context.Context) (Connection, error) {
	b, err := s.Secrets.Get(ctx, keyConnection)
	if errors.Is(err, secrets.ErrNotFound) {
		return Connection{State: NotConnected}, nil
	}
	if err != nil {
		return Connection{}, err
	}
	var c Connection
	if err := json.Unmarshal(b, &c); err != nil {
		return Connection{}, err
	}
	return c, nil
}

// Save writes the connection document.
func (s *Store) Save(ctx context.Context, c Connection) error {
	b, err := json.Marshal(c)
	if err != nil {
		return err
	}
	return s.Secrets.Put(ctx, keyConnection, b)
}

// SaveAuthority stores the four PEM items of a new authority.
func (s *Store) SaveAuthority(ctx context.Context, a Authority) error {
	for k, v := range map[secrets.Key][]byte{keyCAKey: a.CAKeyPEM, keyCACert: a.CACertPEM, keyLeafKey: a.LeafKeyPEM, keyLeafCert: a.LeafCertPEM} {
		if err := s.Secrets.Put(ctx, k, v); err != nil {
			return err
		}
	}
	return nil
}

// Authority reads the stored authority back; secrets.ErrNotFound when it is gone.
func (s *Store) Authority(ctx context.Context) (Authority, error) {
	var a Authority
	for k, dst := range map[secrets.Key]*[]byte{keyCAKey: &a.CAKeyPEM, keyCACert: &a.CACertPEM, keyLeafKey: &a.LeafKeyPEM, keyLeafCert: &a.LeafCertPEM} {
		b, err := s.Secrets.Get(ctx, k)
		if err != nil {
			return Authority{}, err
		}
		*dst = b
	}
	return a, nil
}

// Forget deletes the keys and the connection document (Disconnect: "The key on this computer is deleted").
func (s *Store) Forget(ctx context.Context) error {
	for _, k := range []secrets.Key{keyConnection, keyCAKey, keyCACert, keyLeafKey, keyLeafCert, keyMachines, keyCache} {
		if err := s.Secrets.Delete(ctx, k); err != nil {
			return err
		}
	}
	return nil
}
