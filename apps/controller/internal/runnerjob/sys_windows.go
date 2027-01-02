//go:build windows

package runnerjob

import (
	"fmt"
	"sync"
	"unsafe"

	"golang.org/x/sys/windows"
)

var (
	kernel32         = windows.NewLazySystemDLL("kernel32.dll")
	procIsProcessInJ = kernel32.NewProc("IsProcessInJob")
)

// OSSys is the Windows implementation of Sys. It keeps the job handles open for
// the life of the agent: a job lives while a handle is open or a process is in it.
type OSSys struct {
	mu   sync.Mutex
	jobs map[string]windows.Handle
}

var _ Sys = (*OSSys)(nil)

// ServicePID implements Sys.
func (*OSSys) ServicePID(service string) (uint32, error) {
	scm, err := windows.OpenSCManager(nil, nil, windows.SC_MANAGER_CONNECT)
	if err != nil {
		return 0, fmt.Errorf("open service manager: %w", err)
	}
	defer func() { _ = windows.CloseServiceHandle(scm) }()
	n, err := windows.UTF16PtrFromString(service)
	if err != nil {
		return 0, err
	}
	h, err := windows.OpenService(scm, n, windows.SERVICE_QUERY_STATUS)
	if err != nil {
		return 0, fmt.Errorf("open service %s: %w", service, err)
	}
	defer func() { _ = windows.CloseServiceHandle(h) }()
	var st windows.SERVICE_STATUS_PROCESS
	var need uint32
	if err := windows.QueryServiceStatusEx(h, windows.SC_STATUS_PROCESS_INFO, (*byte)(unsafe.Pointer(&st)), uint32(unsafe.Sizeof(st)), &need); err != nil { //nolint:gosec // fixed size
		return 0, fmt.Errorf("query service %s: %w", service, err)
	}
	return st.ProcessId, nil
}

// job returns the handle of the named job, making the job when it is new.
func (o *OSSys) job(name string) (windows.Handle, error) {
	o.mu.Lock()
	defer o.mu.Unlock()
	if h, ok := o.jobs[name]; ok {
		return h, nil
	}
	n, err := windows.UTF16PtrFromString(name)
	if err != nil {
		return 0, err
	}
	h, err := windows.CreateJobObject(nil, n)
	if err != nil {
		return 0, fmt.Errorf("create job object %s: %w", name, err)
	}
	// A job an older crsp made keeps its name while the service stands in it, so the flags are
	// set on the job we just opened too: this is what lets an update fix a service without a restart.
	if err := AllowBreakaway(h, true); err != nil {
		_ = windows.CloseHandle(h)
		return 0, fmt.Errorf("allow breakaway in job object %s: %w", name, err)
	}
	if o.jobs == nil {
		o.jobs = map[string]windows.Handle{}
	}
	o.jobs[name] = h
	return h, nil
}

func inJob(proc, job windows.Handle) (bool, error) {
	var res int32
	r, _, e := procIsProcessInJ.Call(uintptr(proc), uintptr(job), uintptr(unsafe.Pointer(&res)))
	if r == 0 {
		return false, e
	}
	return res != 0, nil
}

// InJobs implements Sys.
func (o *OSSys) InJobs(pid uint32, name string) (bool, bool, error) {
	p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return false, false, fmt.Errorf("open process %d: %w", pid, err)
	}
	defer func() { _ = windows.CloseHandle(p) }()
	anyJob, err := inJob(p, 0)
	if err != nil {
		return false, false, fmt.Errorf("read job of process %d: %w", pid, err)
	}
	if !anyJob {
		return false, false, nil
	}
	h, err := o.job(name)
	if err != nil {
		return true, false, nil //nolint:nilerr // the own job cannot be made: it is not ours
	}
	own, err := inJob(p, h)
	if err != nil {
		return true, false, fmt.Errorf("read own job of process %d: %w", pid, err)
	}
	return true, own, nil
}

// Assign implements Sys.
func (o *OSSys) Assign(name string, pid uint32) error {
	h, err := o.job(name)
	if err != nil {
		return err
	}
	p, err := windows.OpenProcess(windows.PROCESS_SET_QUOTA|windows.PROCESS_TERMINATE, false, pid)
	if err != nil {
		return fmt.Errorf("open process %d: %w", pid, err)
	}
	defer func() { _ = windows.CloseHandle(p) }()
	if err := windows.AssignProcessToJobObject(h, p); err != nil {
		return fmt.Errorf("assign process %d to %s: %w", pid, name, err)
	}
	return nil
}

// AllowBreakaway adds the breakaway flags to a job and keeps every other limit it has (OPS149).
// JOB_OBJECT_LIMIT_BREAKAWAY_OK lets a child that asks for CREATE_BREAKAWAY_FROM_JOB leave the job;
// with silent true JOB_OBJECT_LIMIT_SILENT_BREAKAWAY_OK is set too, and every child starts outside the
// job. Silent is for a job that only marks a process (the named job of a runner service). A job that
// caps or counts the runner tree (CPU cap, memory cap, job samples) must keep its children in it, so
// it passes silent false. Neither flag sets KILL_ON_JOB_CLOSE, so a job never ends its processes.
func AllowBreakaway(h windows.Handle, silent bool) error {
	var info windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	if err := windows.QueryInformationJobObject(h, windows.JobObjectExtendedLimitInformation,
		uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info)), nil); err != nil { //nolint:gosec // fixed size
		return fmt.Errorf("read the job limits: %w", err)
	}
	info.BasicLimitInformation.LimitFlags |= windows.JOB_OBJECT_LIMIT_BREAKAWAY_OK
	if silent {
		info.BasicLimitInformation.LimitFlags |= windows.JOB_OBJECT_LIMIT_SILENT_BREAKAWAY_OK
	}
	if _, err := windows.SetInformationJobObject(h, windows.JobObjectExtendedLimitInformation,
		uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info))); err != nil { //nolint:gosec // fixed size
		return fmt.Errorf("set the job limits: %w", err)
	}
	return nil
}

// JobFlags reads the limit flags of a job.
func JobFlags(h windows.Handle) (uint32, error) {
	var info windows.JOBOBJECT_EXTENDED_LIMIT_INFORMATION
	if err := windows.QueryInformationJobObject(h, windows.JobObjectExtendedLimitInformation,
		uintptr(unsafe.Pointer(&info)), uint32(unsafe.Sizeof(info)), nil); err != nil { //nolint:gosec // fixed size
		return 0, fmt.Errorf("read the job limits: %w", err)
	}
	return info.BasicLimitInformation.LimitFlags, nil
}
