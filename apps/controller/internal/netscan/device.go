package netscan

import (
	"context"
	"io"
	"net"
	"os"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Reading what a machine says about itself, for the router and access point ruling (CRSP825). Each read is a field of
// TCP, so a test passes fakes. None of them logs in or changes anything.

// defaultGateway reads the default route of /proc/net/route (Linux); other systems answer none.
func defaultGateway() string {
	b, err := os.ReadFile("/proc/net/route")
	if err != nil {
		return ""
	}
	return GatewayFromRoutes(string(b))
}

// GatewayFromRoutes reads the default gateway out of /proc/net/route text: the line whose destination is 00000000. The
// gateway is a little-endian hex number.
func GatewayFromRoutes(table string) string {
	for _, line := range strings.Split(table, "\n") {
		f := strings.Fields(line)
		if len(f) < 3 || f[1] != "00000000" {
			continue
		}
		n, err := strconv.ParseUint(f[2], 16, 32)
		if err != nil || n == 0 {
			continue
		}
		return net.IPv4(byte(n), byte(n>>8), byte(n>>16), byte(n>>24)).String()
	}
	return ""
}

var titleRE = regexp.MustCompile(`(?is)<title[^>]*>(.*?)</title>`)

// TitleOf reads the title of an HTML page, cut to 120 characters; empty when there is none.
func TitleOf(page string) string {
	m := titleRE.FindStringSubmatch(page)
	if m == nil {
		return ""
	}
	t := strings.Join(strings.Fields(m[1]), " ")
	if len(t) > 120 {
		t = t[:120]
	}
	return t
}

// webTitle asks port 80 for its first page and reads the title. A machine with no web page answers none.
func (t *TCP) webTitle(ctx context.Context, addr string) string {
	if t.WebTitle != nil {
		return t.WebTitle(ctx, addr)
	}
	c, err := t.dial(ctx, net.JoinHostPort(addr, "80"))
	if err != nil {
		return ""
	}
	defer func() { _ = c.Close() }()
	_ = c.SetDeadline(deadline(ctx, t.timeout()))
	if _, err := c.Write([]byte("GET / HTTP/1.0\r\nHost: " + addr + "\r\nConnection: close\r\n\r\n")); err != nil {
		return ""
	}
	b, _ := io.ReadAll(io.LimitReader(c, 16<<10))
	return TitleOf(string(b))
}

// upnpType asks a machine on UDP port 1900 which UPnP device it is: a router answers for an internet gateway device, an
// access point for a Wi-Fi access point device. The answer is the UPnP* constant or empty.
func (t *TCP) upnpType(ctx context.Context, addr string) string {
	if t.UPnP != nil {
		return t.UPnP(ctx, addr)
	}
	for _, q := range []struct{ st, kind string }{
		{"urn:schemas-upnp-org:device:InternetGatewayDevice:1", UPnPRouter},
		{"urn:schemas-upnp-org:device:WLANAccessPointDevice:1", UPnPAP},
	} {
		if upnpAnswers(ctx, addr, q.st, t.timeout()) {
			return q.kind
		}
	}
	return ""
}

func upnpAnswers(ctx context.Context, addr, st string, wait time.Duration) bool {
	var d net.Dialer
	c, err := d.DialContext(ctx, "udp", net.JoinHostPort(addr, "1900"))
	if err != nil {
		return false
	}
	defer func() { _ = c.Close() }()
	_ = c.SetDeadline(deadline(ctx, wait))
	msg := "M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: \"ssdp:discover\"\r\nMX: 1\r\nST: " + st + "\r\n\r\n"
	if _, err := c.Write([]byte(msg)); err != nil {
		return false
	}
	buf := make([]byte, 2048)
	n, err := c.Read(buf)
	if err != nil {
		return false
	}
	return strings.Contains(strings.ToLower(string(buf[:n])), strings.ToLower(st))
}

func deadline(ctx context.Context, d time.Duration) time.Time {
	at := time.Now().Add(d)
	if dl, ok := ctx.Deadline(); ok && dl.Before(at) {
		return dl
	}
	return at
}
