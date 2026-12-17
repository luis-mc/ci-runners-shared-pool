package netscan

import (
	"context"
	"crypto/sha256"
	"encoding/base64"
	"net"
	"net/netip"
	"time"

	"golang.org/x/crypto/ssh"
)

// SSHHostKey returns the SHA256 fingerprint of the host key an SSH server on address:22 offers, in the short form the
// join compares (D697). It reads the key during the handshake and sends no credentials; "" when nothing answers.
func SSHHostKey(ctx context.Context, address string) string {
	d := net.Dialer{Timeout: time.Second}
	conn, err := d.DialContext(ctx, "tcp", net.JoinHostPort(address, "22"))
	if err != nil {
		return ""
	}
	defer func() { _ = conn.Close() }()
	_ = conn.SetDeadline(time.Now().Add(2 * time.Second))
	var print string
	cfg := &ssh.ClientConfig{
		User: "crsp-scan",
		HostKeyCallback: func(_ string, _ net.Addr, key ssh.PublicKey) error {
			sum := sha256.Sum256(key.Marshal())
			print = "SHA256:" + base64.RawStdEncoding.EncodeToString(sum[:])
			return nil
		},
		Timeout: 2 * time.Second,
	}
	if c, _, _, herr := ssh.NewClientConn(conn, address, cfg); herr == nil {
		_ = c.Close()
	}
	return print
}

// InterfacePrefixes lists the controller's own IPv4 addresses with their prefix lengths (a LocalVantage's Prefixes).
func InterfacePrefixes() []netip.Prefix {
	addrs, err := net.InterfaceAddrs()
	if err != nil {
		return nil
	}
	var out []netip.Prefix
	for _, a := range addrs {
		if p, err := netip.ParsePrefix(a.String()); err == nil && p.Addr().Is4() && !p.Addr().IsLoopback() {
			out = append(out, p)
		}
	}
	return out
}
