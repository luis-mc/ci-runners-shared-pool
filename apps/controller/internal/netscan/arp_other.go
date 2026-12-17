//go:build !linux

package netscan

// readARP: only Linux exposes the ARP table as a file; elsewhere the scan has no MAC (Proxmox guests are then not told by MAC).
func readARP() string { return "" }
