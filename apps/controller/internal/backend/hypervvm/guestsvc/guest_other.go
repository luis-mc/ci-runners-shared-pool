//go:build !windows

package guestsvc

import (
	"errors"
	"net"
)

// SystemDeps has no OS parts outside Windows: crsp guest runs only in a
// Windows job VM.
func SystemDeps() Deps {
	return Deps{
		Listen: func() (net.Listener, error) { return nil, errors.New("Hyper-V sockets need Windows") },
		VMID:   func() (string, error) { return "", errors.New("not a Windows VM") },
	}
}
