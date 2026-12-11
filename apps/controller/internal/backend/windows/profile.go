package windows

import (
	"context"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/runners"
)

// CRSP805: every crsp runner runs as its own local account, and Windows keeps a profile folder under C:\Users for
// each account that ever logged on. Removing the account does not remove the profile, so the folders piled up. The
// backend now deletes the profile with the account (DeleteProfileW, by SID, after the service stopped) and the heal
// pass deletes the profiles of crsp accounts that are gone.

// ProfileCleanEvery is how often the heal pass looks for profiles of accounts that no longer exist.
const ProfileCleanEvery = time.Hour

// Profile is one user profile as Windows lists it (Win32_UserProfile).
type Profile struct {
	SID    string `json:"sid"`
	Path   string `json:"path"`   // the profile folder, for example C:\Users\crsp-box-1a2b
	Loaded bool   `json:"loaded"` // a session holds the profile: it cannot be deleted
}

// folderName is the last part of a Windows path.
func folderName(p string) string {
	p = strings.TrimRight(strings.ReplaceAll(p, "/", `\`), `\`)
	if i := strings.LastIndex(p, `\`); i >= 0 {
		p = p[i+1:]
	}
	return p
}

// OrphanProfiles picks the profiles crsp may delete: the folder name starts with the crsp account prefix (so a
// ".MACHINE" suffix still counts), the SID is a local-machine user SID, no local account has that SID, and no session
// holds the profile. Any other profile is never picked. An empty list of local accounts picks nothing: Windows always
// has some, so empty means the list could not be read.
func OrphanProfiles(profiles []Profile, localSIDs []string) []Profile {
	if len(localSIDs) == 0 {
		return nil
	}
	have := make(map[string]bool, len(localSIDs))
	for _, s := range localSIDs {
		have[strings.ToUpper(strings.TrimSpace(s))] = true
	}
	var out []Profile
	for _, p := range profiles {
		sid := strings.ToUpper(strings.TrimSpace(p.SID))
		if p.Loaded || !strings.HasPrefix(sid, "S-1-5-21-") || have[sid] {
			continue
		}
		if !strings.HasPrefix(strings.ToLower(folderName(p.Path)), runners.AccountPrefix) {
			continue
		}
		out = append(out, p)
	}
	return out
}

// scriptListProfiles lists the user profiles (not the special ones) and the SIDs of the local accounts as JSON.
const scriptListProfiles = scriptHeader + `
$users = @(Get-LocalUser -ErrorAction Stop | ForEach-Object { $_.SID.Value })
$profiles = @(Get-CimInstance -ClassName Win32_UserProfile -ErrorAction Stop | Where-Object { -not $_.Special } |
    ForEach-Object { [pscustomobject]@{ sid = $_.SID; path = $_.LocalPath; loaded = [bool]$_.Loaded } })
ConvertTo-Json -InputObject ([pscustomobject]@{ users = $users; profiles = $profiles }) -Compress -Depth 4
`

// deleteProfileOf deletes the profile of an account that was just removed. It logs a failure and carries on: a
// profile left behind is found and deleted by the next heal pass.
func (b *Backend) deleteProfileOf(account, sid string) {
	if b.cfg.DeleteProfile == nil || sid == "" {
		return
	}
	if err := b.cfg.DeleteProfile(sid); err != nil {
		b.log("profile", "could not delete the profile of "+account+": "+b.redact(err.Error()))
		return
	}
	b.log("profile", "deleted the profile of "+account)
}

// accountSIDBeforeRemoval reads the SID of an account that is about to go, for its profile. Empty when it cannot
// be read or profiles are not deleted here; a failure is logged, never raised.
func (b *Backend) accountSIDBeforeRemoval(ctx context.Context, account string) string {
	if b.cfg.DeleteProfile == nil {
		return ""
	}
	sid, err := b.accountSID(ctx, account, map[string]string{"CRSP_ACCOUNT": account})
	if err != nil {
		b.log("profile", "could not read the SID of "+account+", its profile is left for the heal pass: "+b.redact(err.Error()))
		return ""
	}
	return sid
}

// CleanProfiles deletes the profiles of crsp accounts that no longer exist and returns the folders it deleted.
func (b *Backend) CleanProfiles(ctx context.Context) ([]string, error) {
	if b.cfg.DeleteProfile == nil {
		return nil, nil
	}
	res, err := b.ps(ctx, scriptListProfiles, nil, nil)
	if err != nil {
		return nil, fmt.Errorf("list profiles: %w", err)
	}
	if res.ExitCode != 0 {
		return nil, fmt.Errorf("list profiles: powershell exited %d: %s", res.ExitCode, b.redact(plainError(res.Stderr, res.Stdout)))
	}
	var l struct {
		Users    []string  `json:"users"`
		Profiles []Profile `json:"profiles"`
	}
	if err := json.Unmarshal([]byte(strings.TrimSpace(res.Stdout)), &l); err != nil {
		return nil, fmt.Errorf("list profiles: read the answer: %w", err)
	}
	var gone []string
	for _, p := range OrphanProfiles(l.Profiles, l.Users) {
		if err := b.cfg.DeleteProfile(p.SID); err != nil {
			b.log("profile", "could not delete the profile "+p.Path+": "+b.redact(err.Error()))
			continue
		}
		b.log("profile", "deleted the profile "+p.Path+": its account no longer exists")
		gone = append(gone, p.Path)
	}
	return gone, nil
}

// cleanProfilesOften runs CleanProfiles at most once per ProfileCleanEvery; a failure is logged.
func (b *Backend) cleanProfilesOften(ctx context.Context) {
	if b.cfg.DeleteProfile == nil {
		return
	}
	now := b.clock()
	b.profMu.Lock()
	if now.Before(b.profNext) {
		b.profMu.Unlock()
		return
	}
	b.profNext = now.Add(ProfileCleanEvery)
	b.profMu.Unlock()
	if _, err := b.CleanProfiles(ctx); err != nil {
		b.log("profile", err.Error())
	}
}
