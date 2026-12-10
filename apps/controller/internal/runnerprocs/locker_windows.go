//go:build windows

package runnerprocs

import (
	"io/fs"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// Restart Manager (rstrtmgr.dll) tells which processes keep files open. It is
// best effort: any failure means no name, never an error (CRSP798).
var (
	rstrtmgr           = windows.NewLazySystemDLL("rstrtmgr.dll")
	procRmStartSession = rstrtmgr.NewProc("RmStartSession")
	procRmRegister     = rstrtmgr.NewProc("RmRegisterResources")
	procRmGetList      = rstrtmgr.NewProc("RmGetList")
	procRmEndSession   = rstrtmgr.NewProc("RmEndSession")
)

const (
	rmSessionKeyLen = 33 // CCH_RM_SESSION_KEY + 1
	rmMaxFiles      = 200
	rmWalkLimit     = 3 * time.Second
	rmMoreData      = 234
)

// rmUniqueProcess is RM_UNIQUE_PROCESS.
type rmUniqueProcess struct {
	PID       uint32
	StartTime windows.Filetime
}

// rmProcessInfo is RM_PROCESS_INFO.
type rmProcessInfo struct {
	Process          rmUniqueProcess
	AppName          [256]uint16
	ServiceShortName [64]uint16
	ApplicationType  uint32
	AppStatus        uint32
	TSSessionID      uint32
	Restartable      int32
}

// LockedBy names the processes that hold path open: the file itself, or any
// file under a folder (the first few hundred). Best effort; nil when unknown.
func LockedBy(path string) []Holder {
	files := filesUnder(path)
	if len(files) == 0 {
		return nil
	}
	var session uint32
	key := make([]uint16, rmSessionKeyLen)
	if r, _, _ := procRmStartSession.Call(uintptr(unsafe.Pointer(&session)), 0, uintptr(unsafe.Pointer(&key[0]))); r != 0 {
		return nil
	}
	defer func() { _, _, _ = procRmEndSession.Call(uintptr(session)) }()
	ptrs := make([]*uint16, 0, len(files))
	for _, f := range files {
		p, err := windows.UTF16PtrFromString(f)
		if err != nil {
			continue
		}
		ptrs = append(ptrs, p)
	}
	if len(ptrs) == 0 {
		return nil
	}
	if r, _, _ := procRmRegister.Call(uintptr(session), uintptr(len(ptrs)), uintptr(unsafe.Pointer(&ptrs[0])), 0, 0, 0, 0); r != 0 {
		return nil
	}
	var needed, have, reasons uint32
	infos := make([]rmProcessInfo, 16)
	for try := 0; try < 3; try++ {
		have = uint32(len(infos))
		r, _, _ := procRmGetList.Call(uintptr(session), uintptr(unsafe.Pointer(&needed)), uintptr(unsafe.Pointer(&have)),
			uintptr(unsafe.Pointer(&infos[0])), uintptr(unsafe.Pointer(&reasons)))
		if r == rmMoreData {
			infos = make([]rmProcessInfo, needed+4)
			continue
		}
		if r != 0 {
			return nil
		}
		break
	}
	var out []Holder
	self := int64(os.Getpid())
	for _, in := range infos[:min(int(have), len(infos))] {
		pid := int64(in.Process.PID)
		if pid == self || pid == 0 {
			continue
		}
		name := ""
		if img := imagePath(in.Process.PID); img != "" {
			name = strings.TrimSuffix(baseName(img), ".exe")
		}
		if name == "" {
			name = windows.UTF16ToString(in.AppName[:])
		}
		if name == "" {
			continue
		}
		out = append(out, Holder{PID: pid, Name: name})
	}
	return out
}

// filesUnder is path itself when it is a file, else the files below it, with a
// cap on count and time so a huge workspace never stalls the clean-up.
func filesUnder(path string) []string {
	fi, err := os.Lstat(path)
	if err != nil {
		return nil
	}
	if !fi.IsDir() {
		return []string{path}
	}
	var out []string
	stop := time.Now().Add(rmWalkLimit)
	_ = filepath.WalkDir(path, func(p string, d fs.DirEntry, err error) error {
		if err != nil {
			return nil
		}
		if len(out) >= rmMaxFiles || time.Now().After(stop) {
			return filepath.SkipAll
		}
		if !d.IsDir() {
			out = append(out, p)
		}
		return nil
	})
	return out
}
