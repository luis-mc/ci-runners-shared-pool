// Package vmguest is the channel between the agent and the `crsp guest`
// service inside a job VM (runners R5.160). The agent dials the guest over a
// Hyper-V socket; the guest answers on the same connection. One connection
// carries one job: a hello, the job, log lines and one result.
//
// The job's JIT config travels only on this connection, after the VM has
// booted. It is never written to a disk, an argument, an environment
// variable or a log (R5.163, R6.2). The frames are JSON lines; the package
// works on any net.Conn, so tests use net.Pipe and no VM.
package vmguest

import (
	"bufio"
	"context"
	"crypto/rand"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net"
	"sync"
	"time"
)

// ServiceID is the Hyper-V socket service id of the guest service, as a GUID
// text. The host registers it once under GuestCommunicationServices.
const ServiceID = "6a3d5b0e-5c1e-4f5b-9a0f-3a9c6b1c7e21"

// Version is the protocol version. A guest with another version is refused.
const Version = 1

// MaxFrame is the longest frame in bytes. A longer one ends the session.
const MaxFrame = 1 << 20

// Frame kinds.
const (
	KindHello  = "hello"  // guest -> host: who I am
	KindJob    = "job"    // host -> guest: the job to run
	KindAck    = "ack"    // guest -> host: job accepted, echoes the nonce
	KindLog    = "log"    // guest -> host: one log line
	KindResult = "result" // guest -> host: the job ended
)

// Frame is one message.
type Frame struct {
	Kind string `json:"kind"`
	// Hello.
	VMID    string `json:"vm_id,omitempty"`
	Version int    `json:"version,omitempty"`
	// Job.
	Nonce string `json:"nonce,omitempty"`
	Job   *Job   `json:"job,omitempty"`
	// Log.
	Level   string `json:"level,omitempty"`
	Message string `json:"message,omitempty"`
	// Result.
	ExitCode int    `json:"exit_code,omitempty"`
	Error    string `json:"error,omitempty"`
}

// Job is what the guest needs to run one job.
type Job struct {
	// JITConfig is the encoded just-in-time runner config. Secret.
	JITConfig string `json:"jit_config"`
	// CPUs and MemoryMB are the admitted size of the job (R5.63); the guest
	// exports them as CI_MAX_PARALLEL and limits for its tools.
	CPUs     int `json:"cpus"`
	MemoryMB int `json:"memory_mb"`
	// Env is extra environment for the runner, never a secret.
	Env map[string]string `json:"env,omitempty"`
	// CacheDisk says whether the cache disk is attached, and where the guest
	// mounts it (R5.43).
	CacheDisk bool `json:"cache_disk,omitempty"`
}

// Errors.
var (
	ErrWrongVM      = errors.New("the guest named another VM than the one dialled")
	ErrWrongVersion = errors.New("the guest speaks another protocol version")
	ErrWrongNonce   = errors.New("the guest answered with the wrong nonce")
	ErrFrameTooLong = errors.New("a frame is longer than the limit")
	ErrNoHello      = errors.New("the guest did not say hello first")
)

// NewNonce returns a one-time random nonce.
func NewNonce() (string, error) {
	b := make([]byte, 16)
	if _, err := rand.Read(b); err != nil {
		return "", fmt.Errorf("make a nonce: %w", err)
	}
	return hex.EncodeToString(b), nil
}

// Codec reads and writes frames on one connection.
type Codec struct {
	r  *bufio.Reader
	mu sync.Mutex
	w  io.Writer
}

// NewCodec wraps a connection.
func NewCodec(c io.ReadWriter) *Codec {
	return &Codec{r: bufio.NewReaderSize(c, 64<<10), w: c}
}

// Write sends one frame.
func (c *Codec) Write(f Frame) error {
	b, err := json.Marshal(f)
	if err != nil {
		return err
	}
	if len(b) > MaxFrame {
		return ErrFrameTooLong
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	_, err = c.w.Write(append(b, '\n'))
	return err
}

// Read reads one frame.
func (c *Codec) Read() (Frame, error) {
	var line []byte
	for {
		chunk, isPrefix, err := c.r.ReadLine()
		if err != nil {
			return Frame{}, err
		}
		line = append(line, chunk...)
		if len(line) > MaxFrame {
			return Frame{}, ErrFrameTooLong
		}
		if !isPrefix {
			break
		}
	}
	var f Frame
	if err := json.Unmarshal(line, &f); err != nil {
		return Frame{}, fmt.Errorf("read a frame: %w", err)
	}
	return f, nil
}

// Result is how a job ended.
type Result struct {
	ExitCode int
	Error    string
}

// Session is the host side of one connection.
type Session struct {
	codec *Codec
	conn  io.Closer
	once  sync.Once
}

// Hello reads the guest's hello and checks it names wantVM and speaks Version.
// It refuses anything else, and a first frame that is not a hello.
func Hello(conn net.Conn, wantVM string, timeout time.Duration) (*Session, error) {
	s := &Session{codec: NewCodec(conn), conn: conn}
	if timeout > 0 {
		_ = conn.SetReadDeadline(time.Now().Add(timeout))
		defer func() { _ = conn.SetReadDeadline(time.Time{}) }()
	}
	f, err := s.codec.Read()
	if err != nil {
		_ = conn.Close()
		return nil, fmt.Errorf("wait for the guest hello: %w", err)
	}
	switch {
	case f.Kind != KindHello:
		_ = conn.Close()
		return nil, ErrNoHello
	case f.Version != Version:
		_ = conn.Close()
		return nil, fmt.Errorf("%w: %d, want %d", ErrWrongVersion, f.Version, Version)
	case subtle.ConstantTimeCompare([]byte(f.VMID), []byte(wantVM)) != 1:
		_ = conn.Close()
		return nil, ErrWrongVM
	}
	return s, nil
}

// SendJob sends the job with a fresh nonce and waits for the guest to echo it.
// The nonce makes a reply of an earlier session useless.
func (s *Session) SendJob(j Job) error {
	n, err := NewNonce()
	if err != nil {
		return err
	}
	if err := s.codec.Write(Frame{Kind: KindJob, Nonce: n, Job: &j}); err != nil {
		return fmt.Errorf("send the job: %w", err)
	}
	f, err := s.codec.Read()
	if err != nil {
		return fmt.Errorf("wait for the job ack: %w", err)
	}
	if f.Kind != KindAck || subtle.ConstantTimeCompare([]byte(f.Nonce), []byte(n)) != 1 {
		return ErrWrongNonce
	}
	return nil
}

// Follow passes log lines to log until the result arrives, the connection
// ends or ctx ends. A connection that ends with no result is an error: the
// guest died.
func (s *Session) Follow(ctx context.Context, log func(level, msg string)) (Result, error) {
	stop := context.AfterFunc(ctx, func() { _ = s.Close() })
	defer stop()
	for {
		f, err := s.codec.Read()
		if err != nil {
			if ctx.Err() != nil {
				return Result{}, ctx.Err()
			}
			if errors.Is(err, io.EOF) {
				return Result{}, errors.New("the guest closed the connection before it sent a result")
			}
			return Result{}, err
		}
		switch f.Kind {
		case KindLog:
			if log != nil {
				log(f.Level, f.Message)
			}
		case KindResult:
			return Result{ExitCode: f.ExitCode, Error: f.Error}, nil
		}
	}
}

// Close ends the session.
func (s *Session) Close() error {
	var err error
	s.once.Do(func() { err = s.conn.Close() })
	return err
}

// Handler is what the guest does with a job. It calls log for each line and
// returns the result.
type Handler func(ctx context.Context, j Job, log func(level, msg string)) Result

// Serve is the guest side of one connection: hello, read one job, ack it,
// run it, send the result. It serves one job only, then returns.
func Serve(ctx context.Context, conn net.Conn, vmID string, h Handler) error {
	defer func() { _ = conn.Close() }()
	c := NewCodec(conn)
	if err := c.Write(Frame{Kind: KindHello, VMID: vmID, Version: Version}); err != nil {
		return fmt.Errorf("say hello: %w", err)
	}
	f, err := c.Read()
	if err != nil {
		return fmt.Errorf("wait for the job: %w", err)
	}
	if f.Kind != KindJob || f.Job == nil || f.Nonce == "" {
		return errors.New("the host sent something other than a job")
	}
	if err := c.Write(Frame{Kind: KindAck, Nonce: f.Nonce}); err != nil {
		return fmt.Errorf("ack the job: %w", err)
	}
	res := h(ctx, *f.Job, func(level, msg string) {
		_ = c.Write(Frame{Kind: KindLog, Level: level, Message: msg})
	})
	return c.Write(Frame{Kind: KindResult, ExitCode: res.ExitCode, Error: res.Error})
}
