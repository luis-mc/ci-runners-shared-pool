// Package ownaddr answers one question: is this host one of the controller's
// own addresses (github-integration R5.8, web-console R5.1). The console, the
// API, the sign-in handoff and the CSRF origin check all ask it, so there is
// one list: the loopback names, every address of this machine, the names the
// controller is configured with and every console origin registered with the
// GitHub App. Every one of them is paired with the ports the controller
// listens on.
package ownaddr

import (
	"net"
	"net/url"
	"strings"
	"sync"
	"time"
)

// Options builds a Set. Every field is optional.
type Options struct {
	// Ports are the ports the console listens on, such as "8460".
	Ports []string
	// Names are host names or addresses the controller is known by (the
	// configured public name, the machine's host name, a chosen listen
	// address). A name may carry a port, which then is also accepted.
	Names []string
	// Origins gives the registered console origins (scheme://host:port). It is
	// read on every miss, so a name added later works without a restart.
	Origins func() []string
	// Webhook gives the public address the owner set for GitHub deliveries
	// (a URL or host[:port]). Such a name is accepted for requests (Host), not
	// as an address a sign-in may return to (Origin).
	Webhook func() string
	// Addrs reads the addresses of this machine; nil uses net.InterfaceAddrs.
	Addrs func() ([]net.Addr, error)
	// Now is the clock; nil uses time.Now.
	Now func() time.Time
}

// Set is the controller's list of its own addresses. It is safe for use by
// several goroutines.
type Set struct {
	ports   map[string]bool
	names   map[string]bool // lowercase host, no port
	named   map[string]bool // host:port given with a port
	origins func() []string
	webhook func() string
	addrs   func() ([]net.Addr, error)
	now     func() time.Time

	mu      sync.Mutex
	ifaces  map[string]bool
	readAt  time.Time
	hasRead bool
}

// ifaceTTL is how long the machine's address list is reused before a miss
// reads it again.
const ifaceTTL = 5 * time.Second

// New returns a Set.
func New(o Options) *Set {
	s := &Set{ports: map[string]bool{}, names: map[string]bool{}, named: map[string]bool{},
		origins: o.Origins, webhook: o.Webhook, addrs: o.Addrs, now: o.Now}
	if s.addrs == nil {
		s.addrs = net.InterfaceAddrs
	}
	if s.now == nil {
		s.now = time.Now
	}
	for _, p := range o.Ports {
		if p != "" {
			s.ports[p] = true
		}
	}
	for _, n := range o.Names {
		h, p := split(n)
		if h == "" {
			continue
		}
		if p == "" {
			s.names[h] = true
		} else {
			s.named[net.JoinHostPort(h, p)] = true
		}
	}
	return s
}

// AddPort adds a listener port after construction. A Set is made before the
// listeners are open, so the wiring adds each port as it binds.
func (s *Set) AddPort(p string) {
	if p == "" {
		return
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	s.ports[p] = true
}

// Host reports whether a Host header value is one of the own addresses. tls
// says whether the request came over TLS, which fixes the port a header
// without one stands for.
func (s *Set) Host(hostport string, tls bool) bool {
	return s.host(hostport, tls) || s.webhookHost(hostport, tls)
}

func (s *Set) host(hostport string, tls bool) bool {
	h, p := split(hostport)
	if h == "" {
		return false
	}
	if p == "" {
		p = "80"
		if tls {
			p = "443"
		}
	}
	return s.match(h, p)
}

// Origin reports whether an origin (scheme://host[:port], as in an Origin
// header or a stored handoff address) is one of the own addresses.
func (s *Set) Origin(origin string) bool {
	u, err := url.Parse(strings.TrimSpace(origin))
	if err != nil || u.Host == "" || (u.Scheme != "http" && u.Scheme != "https") ||
		u.User != nil || (u.Path != "" && u.Path != "/") || u.RawQuery != "" || u.Fragment != "" {
		return false
	}
	return s.host(u.Host, u.Scheme == "https")
}

func (s *Set) match(h, p string) bool {
	s.mu.Lock()
	portOK := s.ports[p]
	s.mu.Unlock()
	if s.named[net.JoinHostPort(h, p)] {
		return true
	}
	if portOK {
		if h == "localhost" || s.names[h] {
			return true
		}
		if ip := net.ParseIP(h); ip != nil {
			if ip.IsLoopback() && (ip.Equal(net.IPv4(127, 0, 0, 1)) || ip.Equal(net.IPv6loopback)) {
				return true
			}
			if s.isLocalIP(ip.String()) {
				return true
			}
		}
	}
	return s.registered(h, p)
}

// registered matches a console origin the App has a callback URL for. The
// port of the registered origin counts, not the listener port.
func (s *Set) registered(h, p string) bool {
	if s.origins == nil {
		return false
	}
	for _, o := range s.origins() {
		u, err := url.Parse(o)
		if err != nil || u.Host == "" {
			continue
		}
		oh, op := split(u.Host)
		if op == "" {
			op = "80"
			if u.Scheme == "https" {
				op = "443"
			}
		}
		if oh == h && op == p {
			return true
		}
	}
	return false
}

// isLocalIP is true for an address of this machine. The list is cached; a
// miss reads it again once the cache is old, so an address that appears later
// (a VPN, a new lease) is accepted without a restart.
func (s *Set) isLocalIP(ip string) bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.hasRead && s.ifaces[ip] {
		return true
	}
	if s.hasRead && s.now().Sub(s.readAt) < ifaceTTL {
		return false
	}
	m := map[string]bool{}
	if addrs, err := s.addrs(); err == nil {
		for _, a := range addrs {
			if n, ok := a.(*net.IPNet); ok {
				m[n.IP.String()] = true
			}
		}
	}
	s.ifaces, s.readAt, s.hasRead = m, s.now(), true
	return m[ip]
}

// split returns the lowercase host (no brackets, no trailing dot, IPv6 in its
// short form) and the port of a host[:port] value.
func split(hostport string) (host, port string) {
	hostport = strings.TrimSpace(hostport)
	if hostport == "" || strings.ContainsAny(hostport, "/\\@ \t") {
		return "", ""
	}
	host = hostport
	if h, p, err := net.SplitHostPort(hostport); err == nil {
		host, port = h, p
	} else if strings.HasPrefix(hostport, "[") && strings.HasSuffix(hostport, "]") {
		host = hostport[1 : len(hostport)-1]
	} else if strings.Count(hostport, ":") > 0 && net.ParseIP(hostport) == nil {
		return "", ""
	}
	host = strings.TrimSuffix(strings.ToLower(host), ".")
	if ip := net.ParseIP(host); ip != nil {
		host = ip.String()
	}
	return host, port
}

// webhookHost matches the configured webhook address.
func (s *Set) webhookHost(hostport string, tls bool) bool {
	if s.webhook == nil {
		return false
	}
	raw := strings.TrimSpace(s.webhook())
	if raw == "" {
		return false
	}
	wh := raw
	scheme := "https"
	if u, err := url.Parse(raw); err == nil && u.Host != "" {
		wh, scheme = u.Host, u.Scheme
	}
	h, p := split(hostport)
	wHost, wPort := split(wh)
	if h == "" || wHost == "" {
		return false
	}
	if p == "" {
		p = "80"
		if tls {
			p = "443"
		}
	}
	if wPort == "" {
		wPort = "80"
		if scheme == "https" {
			wPort = "443"
		}
	}
	return h == wHost && p == wPort
}
