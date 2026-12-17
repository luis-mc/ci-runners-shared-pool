package machines

import (
	"context"
	"errors"
)

// First-run consents and the end of Add machines (LOOK431, port T5; D802,
// D804, D807). Use this PC is the controller's own PC in the pool: its
// built-in agent joins on its own once the PC is not held out of the pool
// (CRSP496), so the consent is that hold, kept across restarts by ThisPCStore.
// Look for other computers is the network scan permission (port T6 reads it
// with ScanConsent).

// Consents are the two first-run consents and whether This PC is in the pool.
type Consents struct {
	UseThisPC, ScanNetwork, ThisPCJoined bool
}

// SetupConsents reads the consents. Both are on until the person turns one off.
func (s *Service) SetupConsents(ctx context.Context) (Consents, error) {
	pc, err := s.ThisPC(ctx)
	if err != nil {
		return Consents{}, err
	}
	s.port.mu.Lock()
	scan := s.port.scan == nil || *s.port.scan
	s.port.mu.Unlock()
	return Consents{UseThisPC: pc.InPool || pc.Adding, ScanNetwork: scan, ThisPCJoined: pc.InPool}, nil
}

// ScanConsent answers whether the person allows the network scan (D802).
func (s *Service) ScanConsent() bool {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	return s.port.scan == nil || *s.port.scan
}

// PutSetupConsents changes the consents; a nil field stays as it is. Use this PC
// on joins this PC (Add this PC); off holds it out of the pool while it has not
// joined. A PC already in the pool stays: taking it out is Remove on its page.
func (s *Service) PutSetupConsents(ctx context.Context, actor string, useThisPC, scanNetwork *bool) (Consents, error) {
	if scanNetwork != nil {
		v := *scanNetwork
		s.port.mu.Lock()
		s.port.scan = &v
		s.port.mu.Unlock()
		_ = s.o.Repo.Audit(ctx, actor, "setup.consent.scan_network", "", map[bool]string{true: "on", false: "off"}[v])
	}
	if useThisPC != nil {
		pc, err := s.ThisPC(ctx)
		if err != nil {
			return Consents{}, err
		}
		switch {
		case *useThisPC && pc.CanAdd:
			if _, err := s.AddThisPC(ctx, actor); err != nil && !errors.Is(err, ErrConflict) {
				return Consents{}, err
			}
		case !*useThisPC && pc.Adding:
			s.markThisPCOut(ctx, actor)
		}
	}
	return s.SetupConsents(ctx)
}

// FinishSetupMachines records that the person added every computer (D804).
// Turn on does not wait for it (D807).
func (s *Service) FinishSetupMachines(ctx context.Context, actor string) error {
	s.port.mu.Lock()
	s.port.done = true
	s.port.mu.Unlock()
	return s.o.Repo.Audit(ctx, actor, "setup.machines_done", "", "")
}

// SetupMachinesDone answers whether the person said every computer is added.
func (s *Service) SetupMachinesDone() bool {
	s.port.mu.Lock()
	defer s.port.mu.Unlock()
	return s.port.done
}
