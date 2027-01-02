//go:build windows

package guestsvc

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"strings"
)

// mountScript finds the one data disk (the cache disk), formats it when it is
// raw, gives it the letter E and makes the cache folder. No value of the job
// is in it. UNPROVEN until the hand spike (CRSP889).
const mountScript = `
$ErrorActionPreference = 'Stop'
$d = Get-Disk | Where-Object { -not $_.IsBoot -and -not $_.IsSystem -and $_.Size -gt 0 } | Select-Object -First 1
if (-not $d) { throw 'no cache disk is attached' }
if ($d.IsOffline) { Set-Disk -Number $d.Number -IsOffline $false }
if ($d.IsReadOnly -and $d.PartitionStyle -ne 'RAW') { Set-Disk -Number $d.Number -IsReadOnly $false }
if ($d.PartitionStyle -eq 'RAW') {
  Initialize-Disk -Number $d.Number -PartitionStyle GPT
  $p = New-Partition -DiskNumber $d.Number -UseMaximumSize -DriveLetter E
  Format-Volume -Partition $p -FileSystem NTFS -NewFileSystemLabel crsp-cache -Confirm:$false | Out-Null
} else {
  $p = Get-Partition -DiskNumber $d.Number | Where-Object { $_.Type -eq 'Basic' } | Select-Object -First 1
  if (-not $p) { throw 'the cache disk has no data partition' }
  if ($p.DriveLetter -ne 'E') { Set-Partition -DiskNumber $d.Number -PartitionNumber $p.PartitionNumber -NewDriveLetter E }
}
New-Item -ItemType Directory -Force -Path 'E:\crsp-cache' | Out-Null
`

func init() { MountCache = mountCacheDisk }

func mountCacheDisk(ctx context.Context) error {
	cmd := exec.CommandContext(ctx, "powershell.exe", "-NoProfile", "-NonInteractive", "-Command", mountScript) //nolint:gosec // fixed script, no job value
	cmd.Env = os.Environ()
	out, err := cmd.CombinedOutput()
	if err != nil {
		return fmt.Errorf("%w: %s", err, strings.TrimSpace(string(out)))
	}
	return nil
}
