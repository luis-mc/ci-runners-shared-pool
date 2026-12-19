package runners

import "context"

// LOOK468 (D821): what the person decided about the runner proposal of each machine, kept in one settings row.
const keyRunnerProposal = "turn_on.runner_proposal"

// RunnerProposal is the decisions kept for one machine; the zero value is "never approved".
func (s *TurnOnState) RunnerProposal(ctx context.Context, machineID string) (ProposalState, error) {
	all := map[string]ProposalState{}
	err := s.read(ctx, keyRunnerProposal, &all)
	return all[machineID], err
}

// SetRunnerProposal replaces the decisions kept for one machine.
func (s *TurnOnState) SetRunnerProposal(ctx context.Context, machineID, by string, st ProposalState) error {
	all := map[string]ProposalState{}
	if err := s.read(ctx, keyRunnerProposal, &all); err != nil {
		return err
	}
	all[machineID] = st
	return s.write(ctx, keyRunnerProposal, by, all)
}
