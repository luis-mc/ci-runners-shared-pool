package vmguest

import (
	"context"
	"errors"
	"net"
	"strings"
	"testing"
	"time"
)

func pair() (net.Conn, net.Conn) { return net.Pipe() }

func TestJobRoundTrip(t *testing.T) {
	host, guest := pair()
	var got Job
	done := make(chan error, 1)
	go func() {
		done <- Serve(context.Background(), guest, "vm-1", func(_ context.Context, j Job, log func(string, string)) Result {
			got = j
			log("info", "runner started")
			return Result{ExitCode: 0}
		})
	}()
	s, err := Hello(host, "vm-1", time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.SendJob(Job{JITConfig: "secret-config", CPUs: 4, MemoryMB: 8192}); err != nil {
		t.Fatal(err)
	}
	var lines []string
	res, err := s.Follow(context.Background(), func(l, m string) { lines = append(lines, l+":"+m) })
	if err != nil || res.ExitCode != 0 {
		t.Fatalf("%v %+v", err, res)
	}
	if err := <-done; err != nil {
		t.Fatal(err)
	}
	if got.CPUs != 4 || got.MemoryMB != 8192 || got.JITConfig != "secret-config" {
		t.Fatalf("job %+v", got)
	}
	if len(lines) != 1 || lines[0] != "info:runner started" {
		t.Fatalf("lines %v", lines)
	}
}

func TestWrongVMRefused(t *testing.T) {
	host, guest := pair()
	go func() {
		_ = Serve(context.Background(), guest, "other-vm", func(context.Context, Job, func(string, string)) Result { return Result{} })
	}()
	if _, err := Hello(host, "vm-1", time.Second); !errors.Is(err, ErrWrongVM) {
		t.Fatalf("want ErrWrongVM, got %v", err)
	}
}

func TestWrongVersionRefused(t *testing.T) {
	host, guest := pair()
	go func() {
		c := NewCodec(guest)
		_ = c.Write(Frame{Kind: KindHello, VMID: "vm-1", Version: Version + 1})
	}()
	if _, err := Hello(host, "vm-1", time.Second); !errors.Is(err, ErrWrongVersion) {
		t.Fatalf("got %v", err)
	}
}

func TestFirstFrameMustBeHello(t *testing.T) {
	host, guest := pair()
	go func() { _ = NewCodec(guest).Write(Frame{Kind: KindLog, Message: "x"}) }()
	if _, err := Hello(host, "vm-1", time.Second); !errors.Is(err, ErrNoHello) {
		t.Fatalf("got %v", err)
	}
}

func TestWrongNonceRefused(t *testing.T) {
	host, guest := pair()
	go func() {
		c := NewCodec(guest)
		_ = c.Write(Frame{Kind: KindHello, VMID: "vm-1", Version: Version})
		if _, err := c.Read(); err != nil {
			return
		}
		_ = c.Write(Frame{Kind: KindAck, Nonce: "replayed-from-an-earlier-session"})
	}()
	s, err := Hello(host, "vm-1", time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.SendJob(Job{JITConfig: "x"}); !errors.Is(err, ErrWrongNonce) {
		t.Fatalf("got %v", err)
	}
}

func TestGuestDiesWithoutResult(t *testing.T) {
	host, guest := pair()
	go func() {
		c := NewCodec(guest)
		_ = c.Write(Frame{Kind: KindHello, VMID: "vm-1", Version: Version})
		f, _ := c.Read()
		_ = c.Write(Frame{Kind: KindAck, Nonce: f.Nonce})
		_ = guest.Close()
	}()
	s, err := Hello(host, "vm-1", time.Second)
	if err != nil {
		t.Fatal(err)
	}
	if err := s.SendJob(Job{}); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Follow(context.Background(), nil); err == nil || !strings.Contains(err.Error(), "before it sent a result") {
		t.Fatalf("got %v", err)
	}
}

func TestFollowStopsOnCancel(t *testing.T) {
	host, guest := pair()
	go func() {
		c := NewCodec(guest)
		_ = c.Write(Frame{Kind: KindHello, VMID: "vm-1", Version: Version})
		f, _ := c.Read()
		_ = c.Write(Frame{Kind: KindAck, Nonce: f.Nonce})
	}()
	s, _ := Hello(host, "vm-1", time.Second)
	_ = s.SendJob(Job{})
	ctx, cancel := context.WithTimeout(context.Background(), 50*time.Millisecond)
	defer cancel()
	if _, err := s.Follow(ctx, nil); !errors.Is(err, context.DeadlineExceeded) {
		t.Fatalf("got %v", err)
	}
}

func TestNonceIsRandom(t *testing.T) {
	a, _ := NewNonce()
	b, _ := NewNonce()
	if a == b || len(a) != 32 {
		t.Fatalf("%q %q", a, b)
	}
}
