//go:build windows

package hypervvm

import (
	"context"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"strings"
	"time"
	"unsafe"

	"golang.org/x/sys/windows"
)

// The Hyper-V socket address family and protocol (hvsocket.h).
const (
	afHyperV   = 34
	hvProtoRaw = 1
)

// hvSockaddr is SOCKADDR_HV: family, reserved, VmId GUID, ServiceId GUID.
type hvSockaddr struct {
	family    uint16
	reserved  uint16
	vmID      windows.GUID
	serviceID windows.GUID
}

var (
	ws2         = windows.NewLazySystemDLL("ws2_32.dll")
	procConnect = ws2.NewProc("connect")
)

// DialHV opens a Hyper-V socket from the host to the service in the VM. It is
// UNPROVEN until the hand spike (CRSP889) runs it on a real host.
func DialHV(ctx context.Context, vmID, serviceID string) (net.Conn, error) {
	vm, err := windows.GUIDFromString("{" + strings.Trim(vmID, "{}") + "}")
	if err != nil {
		return nil, fmt.Errorf("VM id %q: %w", vmID, err)
	}
	svc, err := windows.GUIDFromString("{" + strings.Trim(serviceID, "{}") + "}")
	if err != nil {
		return nil, fmt.Errorf("service id %q: %w", serviceID, err)
	}
	var wsa windows.WSAData
	if err := windows.WSAStartup(0x0202, &wsa); err != nil {
		return nil, fmt.Errorf("start Winsock: %w", err)
	}
	s, err := windows.Socket(afHyperV, windows.SOCK_STREAM, hvProtoRaw)
	if err != nil {
		return nil, fmt.Errorf("open a Hyper-V socket: %w", err)
	}
	sa := hvSockaddr{family: afHyperV, vmID: vm, serviceID: svc}
	done := make(chan error, 1)
	go func() {
		r, _, e := procConnect.Call(uintptr(s), uintptr(unsafe.Pointer(&sa)), unsafe.Sizeof(sa))
		if int32(r) != 0 {
			done <- e
			return
		}
		done <- nil
	}()
	select {
	case err := <-done:
		if err != nil {
			_ = windows.Closesocket(s)
			return nil, fmt.Errorf("connect to the guest: %w", err)
		}
	case <-ctx.Done():
		_ = windows.Closesocket(s)
		return nil, ctx.Err()
	}
	return &hvConn{s: s, vm: vmID}, nil
}

type hvAddr string

func (a hvAddr) Network() string { return "hvsock" }
func (a hvAddr) String() string  { return string(a) }

// hvConn is a blocking net.Conn over a Winsock handle.
type hvConn struct {
	s  windows.Handle
	vm string
}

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

func (c *hvConn) Close() error         { return windows.Closesocket(c.s) }
func (c *hvConn) LocalAddr() net.Addr  { return hvAddr("host") }
func (c *hvConn) RemoteAddr() net.Addr { return hvAddr(c.vm) }

func (c *hvConn) SetDeadline(t time.Time) error {
	if err := c.setTimeout(windows.SO_RCVTIMEO, t); err != nil {
		return err
	}
	return c.setTimeout(windows.SO_SNDTIMEO, t)
}
func (c *hvConn) SetReadDeadline(t time.Time) error  { return c.setTimeout(windows.SO_RCVTIMEO, t) }
func (c *hvConn) SetWriteDeadline(t time.Time) error { return c.setTimeout(windows.SO_SNDTIMEO, t) }

// setTimeout sets SO_RCVTIMEO or SO_SNDTIMEO (milliseconds) from a deadline.
// A zero time clears the timeout, which is what a finished hello needs.
func (c *hvConn) setTimeout(opt int32, t time.Time) error {
	ms := uint32(0)
	if !t.IsZero() {
		d := time.Until(t)
		if d <= 0 {
			d = time.Millisecond
		}
		ms = uint32(d / time.Millisecond)
	}
	var b [4]byte
	binary.LittleEndian.PutUint32(b[:], ms)
	return windows.Setsockopt(c.s, windows.SOL_SOCKET, opt, &b[0], 4)
}
