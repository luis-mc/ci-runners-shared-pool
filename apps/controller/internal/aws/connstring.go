package aws

import (
	"fmt"
	"strings"
)

// ConnString is the value the stack prints as its one output (aws-overflow R5.13):
// v=1;account=<id>;region=<r>;role=<arn>;anchor=<arn>;profile=<arn>;controller=<id>;ca=<sha256>. It holds no secret.
type ConnString struct {
	Account, Region, Role, Anchor, Profile, Controller, CA string
}

// ParseConnString reads a pasted connection string. It refuses a string that is not version 1, misses a field, or
// belongs to another controller or CA (the owner pasted another controller's stack).
func ParseConnString(s, controllerID, caHash string) (ConnString, error) {
	var c ConnString
	got := map[string]string{}
	for _, part := range strings.Split(strings.TrimSpace(s), ";") {
		k, v, ok := strings.Cut(strings.TrimSpace(part), "=")
		if !ok || k == "" {
			return c, fmt.Errorf("%w: a part has no name", ErrBadConnectionString)
		}
		got[k] = v
	}
	if got["v"] != "1" {
		return c, fmt.Errorf("%w: version %q", ErrBadConnectionString, got["v"])
	}
	for _, k := range []string{"account", "region", "role", "anchor", "profile", "controller", "ca"} {
		if got[k] == "" {
			return c, fmt.Errorf("%w: %s is missing", ErrBadConnectionString, k)
		}
	}
	c = ConnString{got["account"], got["region"], got["role"], got["anchor"], got["profile"], got["controller"], got["ca"]}
	if c.Controller != controllerID {
		return ConnString{}, fmt.Errorf("%w: the stack belongs to another controller", ErrBadConnectionString)
	}
	if !strings.EqualFold(c.CA, caHash) {
		return ConnString{}, fmt.Errorf("%w: the stack trusts another certificate authority", ErrBadConnectionString)
	}
	return c, nil
}

// String writes the connection string back (used by the stack file and by tests).
func (c ConnString) String() string {
	return fmt.Sprintf("v=1;account=%s;region=%s;role=%s;anchor=%s;profile=%s;controller=%s;ca=%s",
		c.Account, c.Region, c.Role, c.Anchor, c.Profile, c.Controller, c.CA)
}
