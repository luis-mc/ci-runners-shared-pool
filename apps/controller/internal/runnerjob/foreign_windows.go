//go:build windows

package runnerjob

import (
	"errors"
	"fmt"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Reading the limit of a foreign job (CRSP868). Windows gives no handle to the job of
// another process, and a query with no handle answers for the caller's own job only. The
// job is found among the handles of the system: every job handle is copied for query, and
// it is kept when the process stands in that job. Nothing is changed in any job.

const (
	systemExtendedHandleInformation = 64
	statusInfoLengthMismatch        = 0xC0000004
	jobObjectQuery                  = 0x0004
	jobCPURateEnable                = 0x1
	jobCPURateHardCap               = 0x4
	maxHandleTable                  = 256 << 20 // a table larger than this is not read
)

// handleEntry is SYSTEM_HANDLE_TABLE_ENTRY_INFO_EX.
type handleEntry struct {
	Object         uintptr
	ProcessID      uintptr
	HandleValue    uintptr
	GrantedAccess  uint32
	BackTraceIndex uint16
	TypeIndex      uint16
	Attributes     uint32
	Reserved       uint32
}

// cpuRateControl is JOBOBJECT_CPU_RATE_CONTROL_INFORMATION.
type cpuRateControl struct {
	ControlFlags uint32
	CPURate      uint32
}

// handleTable reads the extended handle table of the system.
func handleTable() ([]handleEntry, error) {
	size := uint32(1 << 20)
	for size <= maxHandleTable {
		buf := make([]byte, size)
		var need uint32
		err := windows.NtQuerySystemInformation(systemExtendedHandleInformation, unsafe.Pointer(&buf[0]), size, &need)
		if err == nil {
			n := *(*uintptr)(unsafe.Pointer(&buf[0]))
			head := 2 * unsafe.Sizeof(uintptr(0))
			es := unsafe.Sizeof(handleEntry{})
			if n == 0 || head+n*es > uintptr(len(buf)) {
				return nil, errors.New("the handle table is malformed")
			}
			out := make([]handleEntry, n)
			for i := range out {
				out[i] = *(*handleEntry)(unsafe.Pointer(&buf[head+uintptr(i)*es])) //nolint:gosec // bounds checked above
			}
			return out, nil
		}
		if !errors.Is(err, windows.NTStatus(statusInfoLengthMismatch)) {
			return nil, fmt.Errorf("read the handle table: %w", err)
		}
		size = max(size*2, need+(1<<16))
	}
	return nil, errors.New("the handle table is too large")
}

// jobTypeIndex is the object type index of a job, read from a job this process makes.
func jobTypeIndex(table []handleEntry, own windows.Handle) (uint16, bool) {
	self := uintptr(windows.GetCurrentProcessId())
	for _, e := range table {
		if e.ProcessID == self && e.HandleValue == uintptr(own) {
			return e.TypeIndex, true
		}
	}
	return 0, false
}

// ForeignLimit implements Sys. The strongest CPU limit and any time limit of the jobs
// the process stands in are the answer; a process in nested jobs has more than one.
func (*OSSys) ForeignLimit(pid uint32) (Limit, error) {
	p, err := windows.OpenProcess(windows.PROCESS_QUERY_LIMITED_INFORMATION, false, pid)
	if err != nil {
		return Limit{}, fmt.Errorf("open process %d: %w", pid, err)
	}
	defer func() { _ = windows.CloseHandle(p) }()
	probe, err := windows.CreateJobObject(nil, nil)
	if err != nil {
		return Limit{}, fmt.Errorf("make a probe job: %w", err)
	}
	table, err := handleTable()
	idx, ok := jobTypeIndex(table, probe)
	_ = windows.CloseHandle(probe)
	if err != nil {
		return Limit{}, err
	}
	if !ok {
		return Limit{}, errors.New("the job handle type was not found")
	}
	self := windows.CurrentProcess()
	seen := map[uintptr]bool{}
	owners := map[uintptr]windows.Handle{}
	defer func() {
		for _, h := range owners {
			if h != 0 {
				_ = windows.CloseHandle(h)
			}
		}
	}()
	var lim Limit
	found := false
	for _, e := range table {
		if e.TypeIndex != idx || seen[e.Object] {
			continue
		}
		src, tried := owners[e.ProcessID]
		if !tried {
			src, _ = windows.OpenProcess(windows.PROCESS_DUP_HANDLE, false, uint32(e.ProcessID)) //nolint:gosec // a pid is small
			owners[e.ProcessID] = src
		}
		if src == 0 {
			continue
		}
		var h windows.Handle
		if windows.DuplicateHandle(src, windows.Handle(e.HandleValue), self, &h, jobObjectQuery, false, 0) != nil {
			continue
		}
		seen[e.Object] = true
		in, ierr := inJob(p, h)
		if ierr == nil && in {
			if l, rerr := readJobLimit(h); rerr == nil {
				lim = mergeLimit(lim, l)
				found = true
			}
		}
		_ = windows.CloseHandle(h)
	}
	if !found {
		return Limit{}, errors.New("the job of the process was not found")
	}
	lim.Known = true
	return lim, nil
}

// mergeLimit keeps the lower CPU limit, any time limit and any lock on breakaway.
func mergeLimit(a, b Limit) Limit {
	out := Limit{Time: a.Time || b.Time, Locked: a.Locked || b.Locked, CPUPct: a.CPUPct}
	if b.CPUPct > 0 && (out.CPUPct == 0 || b.CPUPct < out.CPUPct) {
		out.CPUPct = b.CPUPct
	}
	return out
}

// readJobLimit reads the hard CPU limit and the time limit of one job.
func readJobLimit(h windows.Handle) (Limit, error) {
	var l Limit
	var basic windows.JOBOBJECT_BASIC_LIMIT_INFORMATION
	if err := windows.QueryInformationJobObject(h, windows.JobObjectBasicLimitInformation,
		uintptr(unsafe.Pointer(&basic)), uint32(unsafe.Sizeof(basic)), nil); err != nil { //nolint:gosec // fixed size
		return l, fmt.Errorf("read the job limits: %w", err)
	}
	if basic.LimitFlags&windows.JOB_OBJECT_LIMIT_PROCESS_TIME != 0 && basic.PerProcessUserTimeLimit > 0 ||
		basic.LimitFlags&windows.JOB_OBJECT_LIMIT_JOB_TIME != 0 && basic.PerJobUserTimeLimit > 0 {
		l.Time = true
	}
	l.Locked = basic.LimitFlags&(windows.JOB_OBJECT_LIMIT_BREAKAWAY_OK|windows.JOB_OBJECT_LIMIT_SILENT_BREAKAWAY_OK) == 0
	var rate cpuRateControl
	if err := windows.QueryInformationJobObject(h, windows.JobObjectCpuRateControlInformation,
		uintptr(unsafe.Pointer(&rate)), uint32(unsafe.Sizeof(rate)), nil); err != nil { //nolint:gosec // fixed size
		// A job with no CPU rate control answers with an error on some systems: no CPU limit.
		return l, nil //nolint:nilerr // no rate control is no CPU limit
	}
	if rate.ControlFlags&jobCPURateEnable != 0 && rate.ControlFlags&jobCPURateHardCap != 0 {
		l.CPUPct = min(max(int(rate.CPURate/100), 1), 100) //nolint:gosec // at most 10000
	}
	return l, nil
}
