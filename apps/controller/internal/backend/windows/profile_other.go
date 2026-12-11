//go:build !windows

package windows

// nativeDeleteProfile is nil off Windows: there are no profiles to delete.
var nativeDeleteProfile func(string) error
