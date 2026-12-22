package main

// The network scan of Add a machine (LOOK498): the permission and the ignored machines live in the settings table, so
// they survive a restart. Scanning is off until the owner allows it.

import (
	"context"
	"encoding/json"
	"sync"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/netscan"
)

const (
	scanEnabledKey = "network_scan_enabled"
	scanIgnoredKey = "network_scan_ignored"
)

// scanKV is the small settings store the scan keeps its choices in.
type scanKV interface {
	RawSetting(ctx context.Context, key string) (string, bool, error)
	PutRawSetting(ctx context.Context, key, jsonValue, by string) error
}

// scanStore is the netscan.Store over the settings table.
type scanStore struct {
	mu sync.Mutex
	kv scanKV
}

func newScanStore(kv scanKV) *scanStore { return &scanStore{kv: kv} }

func (s *scanStore) Enabled() bool {
	raw, ok, err := s.kv.RawSetting(context.Background(), scanEnabledKey)
	if err != nil || !ok {
		return false
	}
	var on bool
	return json.Unmarshal([]byte(raw), &on) == nil && on
}

func (s *scanStore) SetEnabled(on bool) {
	b, _ := json.Marshal(on)
	_ = s.kv.PutRawSetting(context.Background(), scanEnabledKey, string(b), "console")
}

func (s *scanStore) load() map[string]netscan.Found {
	out := map[string]netscan.Found{}
	raw, ok, err := s.kv.RawSetting(context.Background(), scanIgnoredKey)
	if err != nil || !ok {
		return out
	}
	var list []netscan.Found
	if json.Unmarshal([]byte(raw), &list) == nil {
		for _, f := range list {
			out[f.ID] = f
		}
	}
	return out
}

func (s *scanStore) save(m map[string]netscan.Found) {
	list := make([]netscan.Found, 0, len(m))
	for _, f := range m {
		list = append(list, f)
	}
	b, _ := json.Marshal(list)
	_ = s.kv.PutRawSetting(context.Background(), scanIgnoredKey, string(b), "console")
}

func (s *scanStore) Ignored() []netscan.Found {
	s.mu.Lock()
	defer s.mu.Unlock()
	m := s.load()
	mem := netscan.NewMemoryStore()
	for _, f := range m {
		mem.Ignore(f)
	}
	return mem.Ignored() // the order of id
}

func (s *scanStore) Ignore(f netscan.Found) {
	s.mu.Lock()
	defer s.mu.Unlock()
	m := s.load()
	m[f.ID] = f
	s.save(m)
}

func (s *scanStore) Unignore(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	m := s.load()
	delete(m, id)
	s.save(m)
}

// newNetScan is the scan service of a controller on a real network.
func newNetScan(kv scanKV) *netscan.Service {
	return netscan.New(netscan.Config{
		Store: newScanStore(kv),
		Vantage: netscan.LocalVantage{
			Prefixes: netscan.InterfacePrefixes,
			Net:      &netscan.TCP{HostKey: netscan.SSHHostKey},
		},
	})
}
