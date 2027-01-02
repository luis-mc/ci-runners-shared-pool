//go:build !windows

package hypervvm

import (
	"context"
	"net"
)

// DialHV is only for Windows.
func DialHV(context.Context, string, string) (net.Conn, error) { return nil, ErrNotSupported }
