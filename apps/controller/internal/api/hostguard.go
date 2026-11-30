package api

import (
	"log/slog"
	"net/http"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/ownaddr"
)

// CodeMisdirected is the error code of a request whose Host is not one of the
// controller's own addresses (web-console R5.1).
const CodeMisdirected = "misdirected"

// OwnHosts answers 421 Misdirected Request, with the error envelope, to a
// request whose Host is not in own, before any handler runs. With a nil set
// every request passes (a test server).
func OwnHosts(own *ownaddr.Set, logger *slog.Logger, next http.Handler) http.Handler {
	if own == nil {
		return next
	}
	if logger == nil {
		logger = slog.Default()
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !own.Host(r.Host, r.TLS != nil) {
			logger.Debug("request for an address that is not the controller's own", "path", r.URL.Path)
			WriteError(w, http.StatusMisdirectedRequest, CodeMisdirected,
				"this address is not one of the controller's own; use the address the controller shows")
			return
		}
		next.ServeHTTP(w, r)
	})
}
