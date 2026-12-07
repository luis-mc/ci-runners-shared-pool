//go:build !windows

package agent

// prepareHookDir has nothing to do here: the socket's mode and group are set on the file.
func prepareHookDir(string) (func(), error) { return func() {}, nil }
