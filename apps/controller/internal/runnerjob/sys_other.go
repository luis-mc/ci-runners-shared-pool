//go:build !windows

package runnerjob

// OSSys has no Windows Job Objects here: nothing is read and nothing is assigned,
// so a pass reports no service in a job.
type OSSys struct{}

var _ Sys = (*OSSys)(nil)

// ServicePID implements Sys.
func (*OSSys) ServicePID(string) (uint32, error) { return 0, nil }

// InJobs implements Sys.
func (*OSSys) InJobs(uint32, string) (bool, bool, error) { return false, false, nil }

// Assign implements Sys.
func (*OSSys) Assign(string, uint32) error { return nil }

// ForeignLimit implements Sys.
func (*OSSys) ForeignLimit(uint32) (Limit, error) { return Limit{Known: true}, nil }
