package main

import (
	"context"
	"net"
	"os"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/ownaddr"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/settings"
)

// newOwnAddresses is the one list of the controller's own addresses (web-console
// R5.1, github-integration R5.8): the loopback names, the addresses of this
// machine, the name runners reach it at, its host name, the chosen listen
// address, the console origins the GitHub App has callback URLs for and the
// webhook address. The console port is the port of the listen address; a
// listen address that cannot be bound falls back to loopback on the same port.
func newOwnAddresses(ctx context.Context, listenAddr, publicHost string, cb *settings.Service) *ownaddr.Set {
	port := "8460"
	names := []string{publicHost}
	if h, p, err := net.SplitHostPort(listenAddr); err == nil {
		if p != "" {
			port = p
		}
		if h != "" && !isWildcard(h) {
			names = append(names, h)
		}
	}
	if h, err := os.Hostname(); err == nil {
		names = append(names, h)
	}
	return ownaddr.New(ownaddr.Options{
		Ports: []string{port},
		Names: names,
		Origins: func() []string {
			o, _ := cb.GetCallbackOrigins(ctx)
			return o
		},
		Webhook: func() string {
			a, _ := cb.GetWebhookAddress(ctx)
			return strings.TrimSpace(a)
		},
	})
}
