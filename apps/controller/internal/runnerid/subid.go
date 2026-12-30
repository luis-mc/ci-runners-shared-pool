package runnerid

import "fmt"

// The subordinate ids of the per-job Docker daemon (runners R5.231). The daemon
// image gives every uid of the pool's range its own block of SubIDSize ids,
// starting at SubIDBase + (uid - Low) * SubIDSize, so the blocks of two uids
// never overlap and no job can reach the files of another's through the daemon.
// images/dockerd/crsp-ids.sh writes the same numbers into the image; a test
// keeps the two equal.
const (
	SubIDBase = 2000000000
	SubIDSize = 65536
	// subIDLimit is the first id no range may reach (2^32).
	subIDLimit = 1 << 32
)

// SubIDStart is the first subordinate id of the block of a uid of the range.
func (r Range) SubIDStart(uid int) (int64, error) {
	if !r.Contains(uid) {
		return 0, fmt.Errorf("%w: uid %d is not in %s", ErrBadRange, uid, r)
	}
	return SubIDBase + int64(uid-r.Low)*SubIDSize, nil
}

// CheckSubIDs refuses a range whose last block would reach 2^32: the kernel
// takes ids of 32 bits.
func (r Range) CheckSubIDs() error {
	if err := r.Validate(); err != nil {
		return err
	}
	if end := SubIDBase + int64(r.Size())*SubIDSize; end > subIDLimit {
		return fmt.Errorf("%w: %s needs subordinate ids up to %d, above %d (use at most %d ids)",
			ErrBadRange, r, end-1, int64(subIDLimit)-1, (subIDLimit-SubIDBase)/SubIDSize)
	}
	return nil
}
