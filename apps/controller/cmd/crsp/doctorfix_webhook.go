package main

// The Doctor fix "Send a test delivery" (P10, Q-D4): one signed ping to the webhook address the
// owner gave, the same test that turned real webhooks on. The address and the secret are the ones the
// controller keeps; the person gives nothing, so nothing free goes to the network.

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/auth"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/github"
)

// webhookTester sends the test delivery. nil in the backend means the pool has no webhook to test.
type webhookTester interface {
	TestWebhook(ctx context.Context) error
}

// webhookPing implements webhookTester over the stored address and secret.
type webhookPing struct {
	// address is the stored public address; empty when real webhooks are off.
	address func(ctx context.Context) (string, error)
	// secret is the stored webhook secret; empty when real webhooks are off.
	secret func(ctx context.Context) ([]byte, error)
	// client is the self-test client; nil uses auth.NewSelfTestClient (public addresses only, certificate checked).
	client *http.Client
}

var _ webhookTester = webhookPing{}

const webhookPingTimeout = 10 * time.Second

// errWebhookOff says why there is nothing to test; the words are for people.
var errWebhookOff = errors.New("real webhooks are off, so there is no address to test. Turn them on in Setup first")

func (w webhookPing) TestWebhook(ctx context.Context) error {
	addr, err := w.address(ctx)
	if err != nil || addr == "" {
		return errWebhookOff
	}
	secret, err := w.secret(ctx)
	if err != nil || len(secret) == 0 {
		return errWebhookOff
	}
	body := []byte(`{"zen":"crsp doctor test delivery","hook_id":0}`)
	ctx, cancel := context.WithTimeout(ctx, webhookPingTimeout)
	defer cancel()
	r, err := http.NewRequestWithContext(ctx, http.MethodPost, addr+auth.WebhookPath, bytes.NewReader(body))
	if err != nil {
		return errors.New("the stored address is not usable")
	}
	r.Header.Set("Content-Type", "application/json")
	r.Header.Set("User-Agent", "crsp-doctor-test")
	r.Header.Set("X-GitHub-Event", "ping")
	r.Header.Set("X-GitHub-Delivery", fmt.Sprintf("crsp-doctor-%d", time.Now().UnixNano()))
	r.Header.Set("X-Hub-Signature-256", github.Sign(secret, body))
	c := w.client
	if c == nil {
		c = auth.NewSelfTestClient()
	}
	res, err := c.Do(r)
	if err != nil {
		return fmt.Errorf("the controller could not reach %s: no answer in %d seconds, or the connection or certificate failed", addr, int(webhookPingTimeout.Seconds()))
	}
	defer func() { _ = res.Body.Close() }()
	_, _ = io.Copy(io.Discard, io.LimitReader(res.Body, 4096))
	switch res.StatusCode {
	case http.StatusOK:
		return nil
	case http.StatusUnauthorized:
		return fmt.Errorf("%s answered, but not this controller: it did not accept the signed test. Check that the address forwards to this controller", addr)
	case http.StatusNotFound:
		return fmt.Errorf("%s answered 404: nothing there serves %s. Forward the address to this controller", addr, auth.WebhookPath)
	}
	return fmt.Errorf("%s answered %d to the test. It must forward to this controller", addr, res.StatusCode)
}
