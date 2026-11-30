package ownaddr

import (
	"net"
	"testing"
	"time"
)

func fixedAddrs(ips ...string) func() ([]net.Addr, error) {
	return func() ([]net.Addr, error) {
		var out []net.Addr
		for _, s := range ips {
			out = append(out, &net.IPNet{IP: net.ParseIP(s), Mask: net.CIDRMask(24, 32)})
		}
		return out, nil
	}
}

func newSet() *Set {
	return New(Options{
		Ports:   []string{"8460"},
		Names:   []string{"Build-PC", "crsp.lan.example."},
		Origins: func() []string { return []string{"https://console.example:9443", "http://127.0.0.1:8460"} },
		Addrs:   fixedAddrs("192.168.1.169", "10.0.0.7"),
	})
}

func TestHostList(t *testing.T) {
	s := newSet()
	cases := []struct {
		host string
		tls  bool
		want bool
	}{
		{"127.0.0.1:8460", false, true},
		{"[::1]:8460", false, true},
		{"localhost:8460", false, true},
		{"LOCALHOST:8460", false, true},
		{"localhost.:8460", false, true},
		{"192.168.1.169:8460", true, true},
		{"10.0.0.7:8460", true, true},
		{"build-pc:8460", true, true},
		{"crsp.lan.example:8460", true, true},
		{"console.example:9443", true, true},
		{"other.example", false, false},
		{"other.example:8460", false, false},
		{"192.168.1.170:8460", true, false},
		{"127.0.0.1:9999", false, false},
		{"127.0.0.1", false, false},
		{"console.example:8460", true, false},
		{"", false, false},
		{"other.example/@127.0.0.1:8460", false, false},
		{"127.0.0.1:8460@other.example", false, false},
		{"127.0.0.1:8460:1", false, false},
	}
	for _, c := range cases {
		if got := s.Host(c.host, c.tls); got != c.want {
			t.Errorf("Host(%q, tls=%v) = %v, want %v", c.host, c.tls, got, c.want)
		}
	}
}

func TestOriginList(t *testing.T) {
	s := newSet()
	cases := map[string]bool{
		"http://127.0.0.1:8460":        true,
		"https://192.168.1.169:8460":   true,
		"https://console.example:9443": true,
		"https://console.example":      false,
		"https://other.example:8460":   false,
		"https://127.0.0.1:8460/x":     false,
		"ftp://127.0.0.1:8460":         false,
		"https://u@127.0.0.1:8460":     false,
		"not a url":                    false,
		"":                             false,
	}
	for o, want := range cases {
		if got := s.Origin(o); got != want {
			t.Errorf("Origin(%q) = %v, want %v", o, got, want)
		}
	}
}

func TestNewAddressIsPickedUpAfterTheCacheExpires(t *testing.T) {
	now := time.Unix(1000, 0)
	ips := []string{"192.168.1.169"}
	s := New(Options{Ports: []string{"8460"}, Now: func() time.Time { return now },
		Addrs: func() ([]net.Addr, error) { return fixedAddrs(ips...)() }})
	if s.Host("172.16.0.9:8460", true) {
		t.Fatal("an address the machine does not have was accepted")
	}
	ips = append(ips, "172.16.0.9")
	if s.Host("172.16.0.9:8460", true) {
		t.Fatal("the cached list was read again too soon")
	}
	now = now.Add(ifaceTTL + time.Second)
	if !s.Host("172.16.0.9:8460", true) {
		t.Fatal("a new address of the machine was refused after the cache expired")
	}
}

func TestPortAddedAfterConstruction(t *testing.T) {
	s := New(Options{})
	if s.Host("127.0.0.1:8460", false) {
		t.Fatal("no listener port yet")
	}
	s.AddPort("8460")
	if !s.Host("127.0.0.1:8460", false) {
		t.Fatal("the listener port was not added")
	}
}

func TestWebhookAddressIsAHostNotAnOrigin(t *testing.T) {
	s := New(Options{Ports: []string{"8460"}, Webhook: func() string { return "https://hooks.example/github" }, Addrs: fixedAddrs()})
	if !s.Host("hooks.example", true) {
		t.Fatal("the webhook address was refused as a host")
	}
	if s.Host("hooks.example:8460", true) || s.Host("other.example", true) {
		t.Fatal("a name other than the webhook address was accepted")
	}
	if s.Origin("https://hooks.example") {
		t.Fatal("the webhook address was accepted as a sign-in origin")
	}
}
