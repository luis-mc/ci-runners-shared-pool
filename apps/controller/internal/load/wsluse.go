package load

// WSLMemoryArgs read the memory of the WSL 2 VM from its default distribution.
var WSLMemoryArgs = []string{"wsl", "-e", "cat", "/proc/meminfo", "/proc/vmstat"}

// ReadGuestMemory reads the WSL 2 VM's memory; ok is false when it cannot be read.
func ReadGuestMemory(p Probe) (GuestMemory, bool) {
	res, ok := limitedProbe{Probe: p, limit: DockerLimit}.Run(WSLMemoryArgs)
	if !ok || res.Code != 0 {
		return GuestMemory{}, false
	}
	return ParseGuestMemory(res.Out)
}

// sampleWSLUse adds one reading of WSL's own memory use to the 7-day tracker.
// A rise of the kernel's kill count marks the step: the peak was cut short. The
// caller holds s.refreshing, which guards wslOOM.
func (s *Sampler) sampleWSLUse() {
	g, ok := ReadGuestMemory(s.p)
	if !ok {
		return
	}
	s.wslUse.Add(s.p.Now(), g.UsedBytes)
	// A VM that restarted counts from 0 again, so a first count above 0 after a fall is a kill too.
	if s.wslOOMSeen && (g.OOMKills > s.wslOOM || (g.OOMKills < s.wslOOM && g.OOMKills > 0)) {
		s.wslUse.MarkKilled()
	}
	s.wslOOM, s.wslOOMSeen = g.OOMKills, true
}

// WSLUse is the tracker of the memory in use inside WSL (Windows only).
func (s *Sampler) WSLUse() *HostUse { return &s.wslUse }
