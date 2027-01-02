//go:build !linux && !darwin

package main

import "errors"

// The service runs in a Linux container only; elsewhere the disk is not read.
func cacheDiskFree(string) (int64, error) { return 0, errors.New("not read on this system") }
