//go:build linux

package netscan

import "os"

func readARP() string {
	b, err := os.ReadFile("/proc/net/arp")
	if err != nil {
		return ""
	}
	return string(b)
}
