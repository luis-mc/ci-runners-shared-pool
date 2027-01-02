package lancache

import (
	"context"
	"encoding/hex"
	"errors"
	"net"
	"net/http"
	"net/netip"
	"strings"
	"syscall"
	"time"
)

// Tool downloads (CRSP971): a job asks for a file by its address and the
// SHA-256 it expects; the service downloads it once and answers from its store.
//
//	GET /tool/<owner__repo>/<token>?url=https://...&sha256=<hex>
//
// Only a file that matches the pin is kept or served. Only https, and only
// public addresses: the service is on every pool's network, so it must not be
// a way to reach another pool or the machine.
const (
	ToolPrefix = "/tool/"
	// EnvToolURL is the job's variable with the address above, without a query.
	EnvToolURL = "CRSP_TOOL_URL"
)

var errNotPublic = errors.New("not a public address")

var sharedRange = netip.MustParsePrefix("100.64.0.0/10")

func publicAddr(a netip.Addr) bool {
	a = a.Unmap()
	return a.IsGlobalUnicast() && !a.IsPrivate() && !sharedRange.Contains(a)
}

// publicOnly refuses a connection after the name is resolved, so a name that
// points inside, also after a redirect, is refused too.
func publicOnly(_, address string, _ syscall.RawConn) error {
	ap, err := netip.ParseAddrPort(address)
	if err != nil || !publicAddr(ap.Addr()) {
		return errNotPublic
	}
	return nil
}

func toolClient() *http.Client {
	return &http.Client{
		Transport: &http.Transport{
			DialContext:           (&net.Dialer{Timeout: 20 * time.Second, Control: publicOnly}).DialContext,
			ResponseHeaderTimeout: time.Minute,
		},
		CheckRedirect: func(r *http.Request, via []*http.Request) error {
			if r.URL.Scheme != "https" || len(via) > 5 {
				return errNotPublic
			}
			return nil
		},
	}
}

func (j *JobService) tool(w http.ResponseWriter, r *http.Request) {
	repo, token, ok := strings.Cut(strings.TrimPrefix(r.URL.Path, ToolPrefix), "/")
	if !ok || !j.AuthorizePackage(r, repo, token) {
		http.Error(w, "a job token of this pool is needed", http.StatusUnauthorized)
		return
	}
	u, sum := r.URL.Query().Get("url"), strings.ToLower(r.URL.Query().Get("sha256"))
	if b, err := hex.DecodeString(sum); err != nil || len(b) != 32 || !strings.HasPrefix(u, "https://") {
		http.Error(w, "url (https) and sha256 are needed", http.StatusBadRequest)
		return
	}
	name, err := Name(NSPackages, repo, "tool-"+sum)
	if err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	if _, err := j.Store.Lookup(name); err != nil {
		if err := j.download(r.Context(), name, u, sum); err != nil {
			if errors.Is(err, ErrDiskLow) || errors.Is(err, ErrTooLarge) {
				storeFail(w, err)
				return
			}
			http.Error(w, "the file could not be fetched or does not match its sha256", http.StatusBadGateway)
			return
		}
	}
	f, _, err := j.Store.Get(name)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	defer func() { _ = f.Close() }()
	w.Header().Set("Content-Type", "application/octet-stream")
	http.ServeContent(w, r, "", time.Time{}, f)
}

func (j *JobService) download(ctx context.Context, name, u, sum string) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return err
	}
	c := j.Tools
	if c == nil {
		c = toolClient()
	}
	resp, err := c.Do(req)
	if err != nil {
		return err
	}
	defer func() { _ = resp.Body.Close() }()
	if resp.StatusCode != http.StatusOK {
		return errUpstream
	}
	_, err = j.Store.Put(name, sum, resp.Body)
	return err
}
