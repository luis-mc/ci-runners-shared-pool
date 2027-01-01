package aws

import (
	"errors"
	"time"
)

// State is where the one connection stands (aws-overflow 4.1).
type State string

// The connection states the API shows.
const (
	NotConnected State = "not_connected"
	Connecting   State = "connecting"
	Connected    State = "connected"
	Expiring     State = "expiring"
	Failed       State = "failed"
)

// Limits are the owner's choices made in the wizard (aws-overflow 4.2, step 1).
type Limits struct {
	MaxRunners    int      `json:"max_runners"`
	MaxMinutes    int      `json:"max_minutes"`
	MonthlyUSD    float64  `json:"monthly_usd"`
	IdleHours     int      `json:"idle_hours"`
	InstanceTypes []string `json:"instance_types"`
}

// DefaultLimits are the defaults of the wizard (CORE-4): 2 runners, 60 minutes, 20 USD a month, 8 idle hours.
func DefaultLimits() Limits {
	return Limits{MaxRunners: 2, MaxMinutes: 60, MonthlyUSD: 20, IdleHours: 8, InstanceTypes: []string{"c7a.xlarge"}}
}

// Connection is the stored, non-secret part of the connection. It is kept in the
// secret store as one document (store.go), never in the database.
type Connection struct {
	State        State     `json:"state"`
	Region       string    `json:"region"`
	ControllerID string    `json:"controller_id"`
	CAHash       string    `json:"ca_hash"`
	Account      string    `json:"account,omitempty"`
	RoleARN      string    `json:"role_arn,omitempty"`
	AnchorARN    string    `json:"anchor_arn,omitempty"`
	ProfileARN   string    `json:"profile_arn,omitempty"`
	Limits       Limits    `json:"limits"`
	CheckedAt    time.Time `json:"checked_at,omitempty"`
	Reason       string    `json:"reason,omitempty"`
	Checks       []Check   `json:"checks,omitempty"`
}

// CheckState is the result of one check.
type CheckState string

// Check results.
const (
	CheckOK      CheckState = "ok"
	CheckFailed  CheckState = "failed"
	CheckSkipped CheckState = "skipped"
)

// Check is one of the 7 checks of Test connection (aws-overflow R5.30).
type Check struct {
	ID     string     `json:"id"`
	Label  string     `json:"label"`
	State  CheckState `json:"state"`
	Detail string     `json:"detail,omitempty"`
}

// Errors the service and the interfaces answer with.
var (
	// ErrNotConnected: a call needs a connection and there is none.
	ErrNotConnected = errors.New("AWS is not connected")
	// ErrAlreadyConnected: connect was asked while connected.
	ErrAlreadyConnected = errors.New("AWS is connected already")
	// ErrBadConnectionString: the pasted value is not a connection string for this controller.
	ErrBadConnectionString = errors.New("not a connection string for this controller")
	// ErrDryRunOK is what EC2 answers to a dry run that would have been allowed (AWS code DryRunOperation).
	ErrDryRunOK = errors.New("dry run: allowed")
	// ErrDenied is what EC2 answers when the role may not do it (AWS code UnauthorizedOperation).
	ErrDenied = errors.New("denied by the role")
)
