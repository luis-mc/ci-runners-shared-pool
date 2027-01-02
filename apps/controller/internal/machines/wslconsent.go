package machines

import (
	"context"
	"fmt"
	"slices"
	"time"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// The consent to change the WSL cap (machines R5.105, CRSP976): crsp changes
// `.wslconfig` and restarts WSL only after the owner approves one proposal, once.

const (
	// WSLApprovalTTL is how long an approval waits for an idle machine.
	WSLApprovalTTL = 24 * time.Hour
	// WSLDismissFor is how long "Not now" silences a proposal.
	WSLDismissFor = 7 * 24 * time.Hour
)

// WSLProposal is the change the agent proposes, with the figures behind it.
type WSLProposal struct {
	ID                                  string
	MemoryGiB, Processors               int
	CurrentMemoryGiB, CurrentProcessors int
	// Reclaim is the autoMemoryReclaim to write; "" keeps CurrentReclaim.
	Reclaim, CurrentReclaim string
	// Containers are the running containers that are not crsp's: the restart stops them.
	Containers          []string
	PeakGiB, HostP95GiB float64
	Censored            bool
}

// WSLApproval is the owner's yes to one proposal. It is used once and runs out.
type WSLApproval struct {
	ID, ProposalID        string
	MemoryGiB, Processors int
	Reclaim               string
	Expires               time.Time
	ApprovedBy            string
}

// WSLDismissal is a "Not now".
type WSLDismissal struct {
	MemoryGiB, Processors int
	Until                 time.Time
}

// Silences reports whether the dismissal still covers the proposal: the same
// change, or one that moved by less than 2 GiB, until it ends.
func (d *WSLDismissal) Silences(p *WSLProposal, now time.Time) bool {
	if d == nil || p == nil || !now.Before(d.Until) || d.Processors != p.Processors {
		return false
	}
	return max(p.MemoryGiB-d.MemoryGiB, d.MemoryGiB-p.MemoryGiB) < 2
}

func wslApprovalProto(a *WSLApproval) *agentv1.WslCapApproval {
	if a == nil {
		return nil
	}
	return &agentv1.WslCapApproval{
		ApprovalId: a.ID, ProposalId: a.ProposalID, MemoryGib: int32(a.MemoryGiB), Processors: int32(a.Processors), //nolint:gosec // small
		Reclaim: a.Reclaim, ExpiresUnixMs: a.Expires.UnixMilli(), ApprovedBy: a.ApprovedBy,
	}
}

// WSLApprovalFromProto reads the approval the controller sent; nil for none.
func WSLApprovalFromProto(p *agentv1.WslCapApproval) *WSLApproval {
	if p == nil {
		return nil
	}
	return &WSLApproval{
		ID: p.GetApprovalId(), ProposalID: p.GetProposalId(), MemoryGiB: int(p.GetMemoryGib()), Processors: int(p.GetProcessors()),
		Reclaim: p.GetReclaim(), Expires: time.UnixMilli(p.GetExpiresUnixMs()).UTC(), ApprovedBy: p.GetApprovedBy(),
	}
}

func wslProposalFromReport(p *agentv1.WslCapProposal) *WSLProposal {
	if p == nil {
		return nil
	}
	return &WSLProposal{
		ID: p.GetProposalId(), MemoryGiB: int(p.GetMemoryGib()), Processors: int(p.GetProcessors()),
		CurrentMemoryGiB: int(p.GetCurrentMemoryGib()), CurrentProcessors: int(p.GetCurrentProcessors()),
		Reclaim: p.GetReclaim(), CurrentReclaim: p.GetCurrentReclaim(), Containers: p.GetContainers(),
		PeakGiB: p.GetPeakGib(), HostP95GiB: p.GetHostP95Gib(), Censored: p.GetCensored(),
	}
}

func wslProposalEqual(a, b *WSLProposal) bool {
	if a == nil || b == nil {
		return a == b
	}
	return a.ID == b.ID && slices.Equal(a.Containers, b.Containers)
}

// ApproveWSLCap records the owner's yes to the proposal with this id and sends
// it to the agent. A proposal that changed since is a conflict.
func (s *Service) ApproveWSLCap(ctx context.Context, actor, id, proposalID string) (View, error) {
	return s.decideWSLCap(ctx, actor, id, proposalID, "machine.wsl_cap.approve", func(set *Settings, p *WSLProposal) {
		set.WSLDismissed = nil
		set.WSLApproval = &WSLApproval{
			ID: newID("wsla"), ProposalID: p.ID, MemoryGiB: p.MemoryGiB, Processors: p.Processors, Reclaim: p.Reclaim,
			Expires: s.now().Add(WSLApprovalTTL).UTC(), ApprovedBy: actor,
		}
	})
}

// DismissWSLCap is "Not now": it withdraws an approval and silences the proposal.
func (s *Service) DismissWSLCap(ctx context.Context, actor, id, proposalID string) (View, error) {
	return s.decideWSLCap(ctx, actor, id, proposalID, "machine.wsl_cap.dismiss", func(set *Settings, p *WSLProposal) {
		set.WSLApproval = nil
		set.WSLDismissed = &WSLDismissal{MemoryGiB: p.MemoryGiB, Processors: p.Processors, Until: s.now().Add(WSLDismissFor).UTC()}
	})
}

func (s *Service) decideWSLCap(ctx context.Context, actor, id, proposalID, action string, change func(*Settings, *WSLProposal)) (View, error) {
	m, err := s.o.Repo.GetMachine(ctx, id)
	if err != nil {
		return View{}, err
	}
	if !m.RemovedAt.IsZero() {
		return View{}, ErrNotFound
	}
	s.mu.Lock()
	var p *WSLProposal
	if w := s.policies[id].WSLCap; w != nil {
		p = w.Proposal
	}
	s.mu.Unlock()
	if p == nil || p.ID != proposalID {
		return View{}, fmt.Errorf("%w: the proposed change of the WSL cap is not this one any more", ErrConflict)
	}
	set, err := s.o.Repo.GetSettings(ctx, id)
	if err != nil {
		return View{}, err
	}
	change(&set, p)
	set.Version++
	if err := s.o.Repo.PutSettings(ctx, id, set); err != nil {
		return View{}, err
	}
	_ = s.o.Repo.Audit(ctx, actor, action, id, fmt.Sprintf("memory %d -> %d GiB, processors %d -> %d", p.CurrentMemoryGiB, p.MemoryGiB, p.CurrentProcessors, p.Processors))
	s.pushSettings(id, set)
	s.notifyMachine(id)
	return s.Get(ctx, id)
}
