package aws

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
	"time"
)

// Deps are the seams to AWS and the clock. Tests pass the fake of fake.go; main passes the real adapter.
type Deps struct {
	Creds CredentialSource
	STS   STS
	EC2   EC2
	S3    S3
	Now   func() time.Time
}

func (d Deps) now() time.Time {
	if d.Now != nil {
		return d.Now()
	}
	return time.Now()
}

// Service is the one AWS connection: begin, complete, check, disconnect (aws-overflow 4.2, 4.3).
type Service struct {
	Store        *Store
	Deps         Deps
	ControllerID string
	// Live says which instances crsp still wants; Disconnect and the sweep use it. Nil means none.
	Live Live
	// Pool tells whether a job runs on a cloud machine; Join makes the join script of a new instance (fleet.go).
	Pool PoolView
	Join JoinSource
	// Version is the crsp version written into the stack file's description.
	Version string
	// cache is the in-memory state of the S3 cache (cache.go).
	cache cacheRun
}

// Status returns the connection. A connected one whose last check is older than 24 hours reads expiring.
func (s *Service) Status(ctx context.Context) (Connection, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, err
	}
	if c.State == Connected && !c.CheckedAt.IsZero() && s.Deps.now().Sub(c.CheckedAt) > 24*time.Hour {
		c.State = Expiring
	}
	return c, nil
}

// Stack renders the stack file again for a connection that waits for its connection string (a reload, a paused wizard).
func (s *Service) Stack(ctx context.Context) (StackFile, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return StackFile{}, err
	}
	if c.State != Connecting {
		return StackFile{}, ErrNotConnected
	}
	a, err := s.Store.Authority(ctx)
	if err != nil {
		return StackFile{}, err
	}
	return RenderStack(s.Version, c.ControllerID, c.Region, c.Limits, a.CACertPEM), nil
}

// controllerID is the id that tags this controller's instances. It is made the first time it is needed (Begin), never at
// start: a new secret file at start would change an upgraded install's data for nothing (lifecycle LC-11).
func (s *Service) controllerID(ctx context.Context) (string, error) {
	if s.ControllerID != "" {
		return s.ControllerID, nil
	}
	return s.Store.ControllerID(ctx)
}

// StoreName says which secret store holds the keys ("keychain", "file", ...).
func (s *Service) StoreName() string { return s.Store.Secrets.Backend() }

// StackFile is the filled CloudFormation file the owner uploads in AWS (R5.14).
type StackFile struct {
	Name   string
	Body   string
	SHA256 string
	// OpenURL is the AWS CloudFormation page to upload it on, in the connection's region.
	OpenURL string
}

// Begin makes the authority, keeps its keys in the secret store, writes the connecting state and the stack file.
// It opens no page and changes nothing in AWS (aws-overflow 4.2, Review).
func (s *Service) Begin(ctx context.Context, region string, lim Limits) (Connection, StackFile, error) {
	cur, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, StackFile{}, err
	}
	if cur.State == Connected || cur.State == Expiring {
		return Connection{}, StackFile{}, ErrAlreadyConnected
	}
	if err := validRegion(region); err != nil {
		return Connection{}, StackFile{}, err
	}
	lim = fillLimits(lim)
	id, err := s.controllerID(ctx)
	if err != nil {
		return Connection{}, StackFile{}, err
	}
	a, err := NewAuthority(id, s.Deps.now())
	if err != nil {
		return Connection{}, StackFile{}, err
	}
	if err := s.Store.SaveAuthority(ctx, a); err != nil {
		return Connection{}, StackFile{}, err
	}
	c := Connection{State: Connecting, Region: region, ControllerID: id, CAHash: CAHash(a.CACertPEM), Limits: lim}
	if err := s.Store.Save(ctx, c); err != nil {
		return Connection{}, StackFile{}, err
	}
	return c, RenderStack(s.Version, id, region, lim, a.CACertPEM), nil
}

// Complete takes the pasted connection string, runs the 7 checks and ends connected or failed. A refused string
// changes nothing.
func (s *Service) Complete(ctx context.Context, connString string) (Connection, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, err
	}
	if c.State != Connecting && c.State != Failed {
		return Connection{}, ErrNotConnected
	}
	cs, err := ParseConnString(connString, c.ControllerID, c.CAHash)
	if err != nil {
		return Connection{}, err
	}
	c.Account, c.Region, c.RoleARN, c.AnchorARN, c.ProfileARN = cs.Account, cs.Region, cs.Role, cs.Anchor, cs.Profile
	return s.check(ctx, c)
}

// Recheck runs the 7 checks again (Check again, Test again).
func (s *Service) Recheck(ctx context.Context) (Connection, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, err
	}
	if c.State == NotConnected || c.RoleARN == "" {
		return Connection{}, ErrNotConnected
	}
	return s.check(ctx, c)
}

func (s *Service) check(ctx context.Context, c Connection) (Connection, error) {
	c.Checks = RunChecks(ctx, s.Deps, c)
	c.CheckedAt = s.Deps.now().UTC()
	if AllOK(c.Checks) {
		c.State, c.Reason = Connected, ""
	} else {
		c.State = Failed
		for _, ck := range c.Checks {
			if ck.State == CheckFailed {
				c.Reason = ck.Label + ": " + ck.Detail
				break
			}
		}
	}
	if err := s.Store.Save(ctx, c); err != nil {
		return Connection{}, err
	}
	return c, nil
}

// Disconnect ends every tagged instance that is still there (when the connection can reach AWS), deletes the keys on
// this computer and returns the not_connected state. The stack stays in AWS until the owner deletes it (R5.70).
func (s *Service) Disconnect(ctx context.Context) (Connection, error) {
	c, err := s.Store.Load(ctx)
	if err != nil {
		return Connection{}, err
	}
	if c.State == NotConnected {
		return Connection{}, ErrNotConnected
	}
	if c.RoleARN != "" {
		if cr, err := s.Deps.Creds.Session(ctx, c); err == nil {
			if _, err := Sweep(ctx, s.Deps.EC2, cr, c.Region, c.ControllerID, func(string) bool { return false }, s.Deps.now()); err != nil {
				return Connection{}, fmt.Errorf("ending the AWS runners: %w", err)
			}
		}
	}
	if ms, err := s.Store.Machines(ctx); err == nil && len(ms) > 0 {
		now := s.Deps.now()
		for i := range ms {
			if ms[i].Instance != "" {
				closeMachine(&ms[i], now, EndedDisconnect)
			}
		}
		if err := s.Store.SaveMachines(ctx, ms); err != nil {
			return Connection{}, err
		}
	}
	if err := s.Store.Forget(ctx); err != nil {
		return Connection{}, err
	}
	return Connection{State: NotConnected}, nil
}

// SweepOnce ends tagged instances that are unknown or past their time. It does nothing unless connected.
func (s *Service) SweepOnce(ctx context.Context) ([]string, error) {
	c, err := s.Store.Load(ctx)
	if err != nil || c.State != Connected {
		return nil, err
	}
	cr, err := s.Deps.Creds.Session(ctx, c)
	if err != nil {
		return nil, err
	}
	live := s.Live
	if live == nil {
		live = s.liveInstances(ctx)
	}
	return Sweep(ctx, s.Deps.EC2, cr, c.Region, c.ControllerID, live, s.Deps.now())
}

func fillLimits(l Limits) Limits {
	d := DefaultLimits()
	if l.MaxRunners <= 0 {
		l.MaxRunners = d.MaxRunners
	}
	if l.MaxMinutes <= 0 {
		l.MaxMinutes = d.MaxMinutes
	}
	if l.MaxMinutes > 360 {
		l.MaxMinutes = 360
	}
	if l.MonthlyUSD <= 0 {
		l.MonthlyUSD = d.MonthlyUSD
	}
	if l.IdleHours <= 0 {
		l.IdleHours = d.IdleHours
	}
	if len(l.InstanceTypes) == 0 {
		l.InstanceTypes = d.InstanceTypes
	}
	if len(l.InstanceTypes) > 6 {
		l.InstanceTypes = l.InstanceTypes[:6]
	}
	return l
}

func validRegion(r string) error {
	parts := strings.Split(r, "-")
	ok := len(parts) == 3 && len(parts[0]) >= 2 && len(r) <= 20
	for _, c := range r {
		if c != '-' && (c < 'a' || c > 'z') && (c < '0' || c > '9') {
			ok = false
		}
	}
	if !ok {
		return errors.New("the region is not an AWS region name, for example eu-west-1")
	}
	return nil
}

func sum(b []byte) string {
	h := sha256.Sum256(b)
	return hex.EncodeToString(h[:])
}
