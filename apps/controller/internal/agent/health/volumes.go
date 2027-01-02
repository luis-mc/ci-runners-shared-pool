package health

import (
	"cmp"
	"encoding/json"
	"slices"
	"strings"
	"time"

	"google.golang.org/protobuf/proto"

	agentv1 "github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/gen/agent/v1"
)

// The size of each Docker volume (CRSP969). The labels and the name prefix are
// the ones the container backend and the database of a repository set.
const (
	labelHomeVolume = "crsp.job-volume"
	labelDockerJob  = "crsp.docker-job"
	databasePrefix  = "crsp-pgdata-"

	// maxVolumes bounds the report, which goes out every minute.
	maxVolumes = 200
	// volumesWait is how long `docker system df -v` may take; on a full disk it is slow.
	volumesWait = 3 * time.Minute

	volumesNotYet = "not read yet; the size of each volume is read when no job runs"
)

type volumeRead struct {
	list    []*agentv1.DockerVolumeUse
	omitted int32
	atMs    int64
	reason  string
}

// withVolumes adds the last volume sizes to a copy of the Docker use and starts
// a new read when one is due and no job runs.
func (m *Monitor) withVolumes(use *agentv1.DockerUseHealth, pool *agentv1.PoolUseHealth) *agentv1.DockerUseHealth {
	poolBusy := slices.ContainsFunc(pool.GetContainers(), (*agentv1.PoolContainerUse).GetJobRunning)
	last, _ := m.slowRead("volumes", m.cfg.VolumesEvery, func() any {
		prev := m.lastVolumes()
		if poolBusy || m.dockerJobRuns() {
			return nil
		}
		return m.readVolumes(prev)
	}).(*volumeRead)
	out := proto.Clone(use).(*agentv1.DockerUseHealth)
	if last == nil {
		out.VolumesUnknownReason = volumesNotYet
		return out
	}
	out.Volumes, out.VolumesOmitted, out.VolumesReadUnixMs, out.VolumesUnknownReason = last.list, last.omitted, last.atMs, last.reason
	return out
}

func (m *Monitor) lastVolumes() *volumeRead {
	m.mu.Lock()
	t := m.slow["volumes"]
	m.mu.Unlock()
	if t == nil {
		return nil
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	v, _ := t.val.(*volumeRead)
	return v
}

// dockerJobRuns says whether a Docker job's containers run: they are no pool
// containers, so the pool use does not show them.
func (m *Monitor) dockerJobRuns() bool {
	r, ok := m.cfg.Env.RunTimeout([]string{"docker", "ps", "-q", "--filter", "label=" + labelDockerJob}, 30*time.Second)
	return ok && r.Code == 0 && strings.TrimSpace(r.Out) != ""
}

// readVolumes reads the volumes. A read that fails keeps the sizes of the last
// good one, with their time, and says why they are not newer.
func (m *Monitor) readVolumes(prev *volumeRead) *volumeRead {
	env := m.cfg.Env
	failed := func(why string) *volumeRead {
		v := &volumeRead{reason: why}
		if prev != nil {
			v.list, v.omitted, v.atMs = prev.list, prev.omitted, prev.atMs
		}
		return v
	}
	if m.cfg.Docker != nil {
		if kind, _ := m.cfg.Docker(); kind == "" {
			return &volumeRead{reason: "this machine has no container engine"}
		}
	}
	r, ok := env.RunTimeout([]string{"docker", "system", "df", "-v", "--format", "{{json .}}"}, volumesWait)
	if !ok || r.Code != 0 {
		return failed("docker system df -v did not answer")
	}
	list, ok := parseVolumes(r.Out)
	if !ok {
		return failed("docker system df -v gave an answer crsp cannot read")
	}
	v := &volumeRead{list: list, atMs: env.Now().UnixMilli()}
	if len(list) > maxVolumes {
		v.list, v.omitted = list[:maxVolumes], int32(len(list)-maxVolumes) //nolint:gosec // a count of volumes
	}
	return v
}

// parseVolumes reads the volumes of `docker system df -v --format '{{json .}}'`,
// largest first. A warning line before the JSON is skipped.
func parseVolumes(out string) ([]*agentv1.DockerVolumeUse, bool) {
	var doc struct {
		Volumes *[]struct{ Name, Labels, Links, Size string }
	}
	i := strings.IndexByte(out, '{')
	if i < 0 || json.NewDecoder(strings.NewReader(out[i:])).Decode(&doc) != nil || doc.Volumes == nil {
		return nil, false
	}
	list := make([]*agentv1.DockerVolumeUse, 0, len(*doc.Volumes))
	for _, d := range *doc.Volumes {
		v := &agentv1.DockerVolumeUse{Name: d.Name, Kind: "other", InUse: d.Links != "" && d.Links != "0" && d.Links != "N/A"}
		v.Bytes, v.SizeKnown = parseSize(d.Size)
		for _, label := range strings.Split(d.Labels, ",") {
			key, value, _ := strings.Cut(label, "=")
			switch key {
			case labelHomeVolume:
				v.Kind, v.Pool, v.MadeByCrsp = "home", value, true
			case labelDockerJob:
				v.Kind, v.MadeByCrsp = "docker_job", true
			}
		}
		if pool, ok := strings.CutPrefix(d.Name, databasePrefix); ok && !v.MadeByCrsp {
			v.Kind, v.Pool, v.MadeByCrsp = "database", pool, true
		}
		list = append(list, v)
	}
	slices.SortFunc(list, func(a, b *agentv1.DockerVolumeUse) int {
		return cmp.Or(cmp.Compare(b.Bytes, a.Bytes), cmp.Compare(a.Name, b.Name))
	})
	return list, true
}
