package aws

import (
	"strconv"
	"time"
)

// The tag keys of every instance crsp starts (aws-overflow R5.40, R5.53). The role may touch only an instance that
// carries TagController with this controller's id, so a sweep and a terminate never reach another instance.
const (
	TagController = "crsp-controller"
	TagMachine    = "crsp-machine"
	TagKind       = "crsp-kind"
	TagEnds       = "crsp-ends-at"
)

// Kinds of an instance crsp starts.
const (
	KindJob   = "job"   // one instance for one waiting job (aws-overflow)
	KindCloud = "cloud" // a persistent cloud machine (decision 0010)
)

// Tags returns the tags of an instance crsp starts. ends is the hard end time (zero for a cloud machine, which the
// idle and money guards end instead).
func Tags(controllerID, machineID, kind string, ends time.Time) map[string]string {
	t := map[string]string{TagController: controllerID, TagKind: kind}
	if machineID != "" {
		t[TagMachine] = machineID
	}
	if !ends.IsZero() {
		t[TagEnds] = strconv.FormatInt(ends.Unix(), 10)
	}
	return t
}

// EndsAt reads the hard end time of an instance from its tags; false when it has none.
func EndsAt(tags map[string]string) (time.Time, bool) {
	s, ok := tags[TagEnds]
	if !ok {
		return time.Time{}, false
	}
	n, err := strconv.ParseInt(s, 10, 64)
	if err != nil {
		return time.Time{}, false
	}
	return time.Unix(n, 0).UTC(), true
}
