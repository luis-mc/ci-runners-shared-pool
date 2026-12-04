//go:build !unix

package container

import "context"

// HostDiskFree is not available on this host: the free disk cannot be read,
// so no disk rule is applied.
func HostDiskFree(string) func(context.Context) (int64, error) { return nil }
