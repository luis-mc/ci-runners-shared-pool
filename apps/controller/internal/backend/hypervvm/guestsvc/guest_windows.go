//go:build windows

package guestsvc

import (
	"errors"
	"fmt"
	"io"
	"net"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
	"golang.org/x/sys/windows/registry"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
)

const afHyperV = 34

// sockaddrHV is SOCKADDR_HV.
type sockaddrHV struct {
	family    uint16
	reserved  uint16
	vmID      windows.GUID
	serviceID windows.GUID
}

var (
	ws2        = windows.NewLazySystemDLL("ws2_32.dll")
	procBind   = ws2.NewProc("bind")
	procListen = ws2.NewProc("listen")
	procAccept = ws2.NewProc("accept")
)

// SystemDeps is the real socket and VM id. UNPROVEN until the hand spike (CRSP889).
func SystemDeps() Deps {
	return Deps{Listen: listenHV, VMID: readVMID}
}

// readVMID reads the VM id the host gave this guest.
func readVMID() (string, error) {
	k, err := registry.OpenKey(registry.LOCAL_MACHINE, `SOFTWARE\Microsoft\Virtual Machine\Guest\Parameters`, registry.QUERY_VALUE)
	if err != nil {
		return "", err
	}
	defer func() { _ = k.Close() }()
	v, _, err := k.GetStringValue("VirtualMachineId")
	if err != nil {
		return "", err
	}
	return strings.ToLower(strings.Trim(v, "{}")), nil
}

func listenHV() (net.Listener, error) {
	var wsa windows.WSAData
	if err := windows.WSAStartup(0x0202, &wsa); err != nil {
		return nil, err
	}
	svc, err := windows.GUIDFromString("{" + vmguest.ServiceID + "}")
	if err != nil {
		return nil, err
	}
	s, err := windows.Socket(afHyperV, windows.SOCK_STREAM, 1)
	if err != nil {
		return nil, fmt.Errorf("open a Hyper-V socket: %w", err)
	}
	// The wildcard VM id accepts the host only: a guest socket is reachable
	// from its own host and nobody else.
	sa := sockaddrHV{family: afHyperV, serviceID: svc}
	if r, _, e := procBind.Call(uintptr(s), uintptr(unsafe.Pointer(&sa)), unsafe.Sizeof(sa)); int32(r) != 0 {
		_ = windows.Closesocket(s)
		return nil, fmt.Errorf("bind: %w", e)
	}
	if r, _, e := procListen.Call(uintptr(s), 1); int32(r) != 0 {
		_ = windows.Closesocket(s)
		return nil, fmt.Errorf("listen: %w", e)
	}
	return &hvListener{s: s}, nil
}

type hvListener struct{ s windows.Handle }

func (l *hvListener) Accept() (net.Conn, error) {
	r, _, e := procAccept.Call(uintptr(l.s), 0, 0)
	if r == ^uintptr(0) {
		return nil, errors.Join(net.ErrClosed, e)
	}
	return &hvConn{s: windows.Handle(r)}, nil
}
func (l *hvListener) Close() error   { return windows.Closesocket(l.s) }
func (l *hvListener) Addr() net.Addr { return hvAddr("guest") }

type hvAddr string

func (a hvAddr) Network() string { return "hvsock" }
func (a hvAddr) String() string  { return string(a) }

type hvConn struct{ s windows.Handle }

func (c *hvConn) Read(b []byte) (int, error) {
	if len(b) == 0 {
		return 0, nil
	}
	var n, flags uint32
	buf := windows.WSABuf{Len: uint32(len(b)), Buf: &b[0]}
	if err := windows.WSARecv(c.s, &buf, 1, &n, &flags, nil, nil); err != nil {
		return 0, err
	}
	if n == 0 {
		return 0, io.EOF
	}
	return int(n), nil
}

func (c *hvConn) Write(b []byte) (int, error) {
	total := 0
	for total < len(b) {
		var n uint32
		chunk := b[total:]
		buf := windows.WSABuf{Len: uint32(len(chunk)), Buf: &chunk[0]}
		if err := windows.WSASend(c.s, &buf, 1, &n, 0, nil, nil); err != nil {
			return total, err
		}
		total += int(n)
	}
	return total, nil
}

func (c *hvConn) Close() error                     { return windows.Closesocket(c.s) }
func (c *hvConn) LocalAddr() net.Addr              { return hvAddr("guest") }
func (c *hvConn) RemoteAddr() net.Addr             { return hvAddr("host") }
func (c *hvConn) SetDeadline(time.Time) error      { return nil }
func (c *hvConn) SetReadDeadline(time.Time) error  { return nil }
func (c *hvConn) SetWriteDeadline(time.Time) error { return nil }
