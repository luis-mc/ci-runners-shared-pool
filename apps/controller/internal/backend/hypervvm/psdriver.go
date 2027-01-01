package hypervvm

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net"
	"strconv"
	"strings"

	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/hypervvm/vmguest"
	"github.com/luis-mc/ci-runners-shared-pool/apps/controller/internal/backend/sys"
)

// PSDriver is the real Driver: PowerShell with the Hyper-V module for the
// host calls, and a Hyper-V socket for the guest channel. The script text is
// fixed; every value reaches it through the environment, never by joining
// text into a script (R5.18). The scripts are UNPROVEN: no Hyper-V host ran
// them when they were written. The owner's hand spike (CRSP889) is the proof.
//
// The PowerShell part runs through sys.Commands, so tests check the exact
// calls with a fake and need no Windows.
type PSDriver struct {
	Cmd sys.Commands
	// Dialer opens the Hyper-V socket to a VM; DialHV on Windows. nil refuses.
	Dialer func(ctx context.Context, vmID, serviceID string) (net.Conn, error)
}

var _ Driver = (*PSDriver)(nil)

// extendedACLBase is the weight of the first fence rule; each next rule
// weighs one less, so an earlier rule wins (Hyper-V checks the highest first).
const extendedACLBase = 1000

func (p *PSDriver) ps(ctx context.Context, script string, env map[string]string) (string, error) {
	res, err := p.Cmd.Run(ctx, sys.Command{
		Name:  "powershell.exe",
		Args:  []string{"-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "-"},
		Stdin: "$ErrorActionPreference='Stop'\n" + script,
		Env:   env,
	})
	if err != nil {
		return "", err
	}
	if res.ExitCode != 0 {
		msg := strings.TrimSpace(res.Stderr)
		if msg == "" {
			msg = strings.TrimSpace(res.Stdout)
		}
		return "", fmt.Errorf("powershell exited %d: %s", res.ExitCode, msg)
	}
	return strings.TrimSpace(res.Stdout), nil
}

const hostScript = `
$f = Get-WindowsOptionalFeature -Online -FeatureName Microsoft-Hyper-V-All
$svc = Get-Service -Name vmms -ErrorAction SilentlyContinue
$sw = Get-VMSwitch -Name $env:CRSP_SWITCH -ErrorAction SilentlyContinue
[pscustomobject]@{ feature = "$($f.State)"; service = "$($svc.Status)"; switch = [bool]$sw } | ConvertTo-Json -Compress
`

// Host implements Driver.
func (p *PSDriver) Host(ctx context.Context) (HostInfo, error) {
	out, err := p.ps(ctx, hostScript, map[string]string{"CRSP_SWITCH": DefaultSwitch})
	if err != nil {
		return HostInfo{Reason: "Hyper-V could not be read: " + err.Error()}, nil
	}
	var r struct {
		Feature string `json:"feature"`
		Service string `json:"service"`
		Switch  bool   `json:"switch"`
	}
	if err := json.Unmarshal([]byte(out), &r); err != nil {
		return HostInfo{}, fmt.Errorf("read the Hyper-V state: %w", err)
	}
	h := HostInfo{SwitchPresent: r.Switch}
	switch {
	case r.Feature != "Enabled":
		h.Reason = "the Hyper-V feature is off"
	case r.Service != "Running":
		h.Reason = "the Hyper-V management service is not running; a restart may be pending"
	default:
		h.Enabled = true
	}
	return h, nil
}

// DefaultSwitch is the name of the internal NAT switch crsp makes (Z10).
const DefaultSwitch = "crsp-nat"

// NewDiff implements Driver.
func (p *PSDriver) NewDiff(ctx context.Context, parent, child string) error {
	_, err := p.ps(ctx, `New-VHD -Path $env:CRSP_CHILD -ParentPath $env:CRSP_PARENT -Differencing | Out-Null`,
		map[string]string{"CRSP_PARENT": parent, "CRSP_CHILD": child})
	return err
}

// RemoveDisk implements Driver.
func (p *PSDriver) RemoveDisk(ctx context.Context, path string) error {
	_, err := p.ps(ctx, `Remove-Item -LiteralPath $env:CRSP_PATH -Force -ErrorAction SilentlyContinue`,
		map[string]string{"CRSP_PATH": path})
	return err
}

// FreeBytes implements Driver.
func (p *PSDriver) FreeBytes(ctx context.Context, dir string) (int64, error) {
	out, err := p.ps(ctx, `(Get-Volume -DriveLetter ([System.IO.Path]::GetPathRoot($env:CRSP_DIR).Substring(0,1))).SizeRemaining`,
		map[string]string{"CRSP_DIR": dir})
	if err != nil {
		return 0, err
	}
	n, err := strconv.ParseInt(out, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("read the free space: %q: %w", out, err)
	}
	return n, nil
}

// NewDisk implements Driver.
func (p *PSDriver) NewDisk(ctx context.Context, path string, maxBytes int64) error {
	_, err := p.ps(ctx, `New-VHD -Path $env:CRSP_PATH -SizeBytes ([int64]$env:CRSP_SIZE) -Dynamic | Out-Null`,
		map[string]string{"CRSP_PATH": path, "CRSP_SIZE": strconv.FormatInt(maxBytes, 10)})
	return err
}

// DiskBytes implements Driver.
func (p *PSDriver) DiskBytes(ctx context.Context, path string) (int64, error) {
	out, err := p.ps(ctx, `if (Test-Path -LiteralPath $env:CRSP_PATH) { (Get-Item -LiteralPath $env:CRSP_PATH).Length } else { 'missing' }`,
		map[string]string{"CRSP_PATH": path})
	if err != nil {
		return 0, err
	}
	if out == "missing" {
		return 0, fmt.Errorf("%s: %w", path, ErrNoDisk)
	}
	n, err := strconv.ParseInt(out, 10, 64)
	if err != nil {
		return 0, fmt.Errorf("read the disk size: %q: %w", out, err)
	}
	return n, nil
}

// ListDisks implements Driver.
func (p *PSDriver) ListDisks(ctx context.Context, dir string) ([]string, error) {
	out, err := p.ps(ctx, `@(Get-ChildItem -LiteralPath $env:CRSP_DIR -Filter ('*' + $env:CRSP_SUFFIX) -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName }) | ConvertTo-Json -Compress`,
		map[string]string{"CRSP_DIR": dir, "CRSP_SUFFIX": DiskSuffix})
	if err != nil {
		return nil, err
	}
	return decodeList(out)
}

// decodeList reads a PowerShell JSON list; a single item has no brackets.
func decodeList(out string) ([]string, error) {
	out = strings.TrimSpace(out)
	if out == "" || out == "null" {
		return nil, nil
	}
	var many []string
	if err := json.Unmarshal([]byte(out), &many); err == nil {
		return many, nil
	}
	var one string
	if err := json.Unmarshal([]byte(out), &one); err != nil {
		return nil, fmt.Errorf("read a list: %w", err)
	}
	return []string{one}, nil
}

const newVMScript = `
$svc = 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\Virtualization\GuestCommunicationServices\' + $env:CRSP_SERVICE
if (-not (Test-Path $svc)) { New-Item -Path $svc -Force | Out-Null; Set-ItemProperty -Path $svc -Name ElementName -Value 'crsp guest' }
$vm = New-VM -Name $env:CRSP_NAME -Generation 2 -MemoryStartupBytes ([int64]$env:CRSP_MEM_MB * 1MB) -VHDPath $env:CRSP_DISK -SwitchName $env:CRSP_SWITCH -NoVHD:$false
Set-VM -VM $vm -ProcessorCount ([int]$env:CRSP_CPUS) -StaticMemory -CheckpointType Disabled -AutomaticStartAction Nothing -AutomaticStopAction TurnOff -Notes $env:CRSP_NOTES
Set-VMProcessor -VM $vm -ExposeVirtualizationExtensions $false
Set-VMFirmware -VM $vm -EnableSecureBoot On
Get-VMIntegrationService -VM $vm | Where-Object { $_.Name -in 'Guest Service Interface','Time Synchronization' } | Disable-VMIntegrationService
$vm.Id.ToString()
`

// NewVM implements Driver.
func (p *PSDriver) NewVM(ctx context.Context, s VMSpec) (VMRef, error) {
	out, err := p.ps(ctx, newVMScript, map[string]string{
		"CRSP_SERVICE": vmguest.ServiceID, "CRSP_NAME": s.Name, "CRSP_MEM_MB": strconv.Itoa(s.MemoryMB),
		"CRSP_DISK": s.Disk, "CRSP_SWITCH": s.Switch, "CRSP_CPUS": strconv.Itoa(s.CPUs),
		"CRSP_NOTES": Notes(s.Owner, s.JobID)})
	if err != nil {
		return VMRef{}, err
	}
	return VMRef{ID: out, Name: s.Name}, nil
}

// fenceCommand turns one rule into a Hyper-V extended port ACL call. The
// weight orders the rules: the first rule of the list has the highest weight.
func fenceCommand(r FenceRule, weight int) (script string, env map[string]string) {
	action := "Allow"
	if r.Action == Block {
		action = "Deny"
	}
	remote := "Any"
	if !r.Any() {
		remote = r.Remote.String()
	}
	env = map[string]string{"CRSP_ACTION": action, "CRSP_REMOTE": remote, "CRSP_WEIGHT": strconv.Itoa(weight),
		"CRSP_PORT": strconv.Itoa(int(r.Port))}
	dir := "Outbound"
	switch r.Direction {
	case Inbound:
		dir = "Inbound"
	case HostInbound:
		// Traffic from the VM to the host's own address on the switch is
		// an outbound rule of the VM.
		dir = "Outbound"
	}
	env["CRSP_DIR"] = dir
	script = `$args2 = @{ VMName = $env:CRSP_VMNAME; Action = $env:CRSP_ACTION; Direction = $env:CRSP_DIR; RemoteIPAddress = $env:CRSP_REMOTE; Weight = [int]$env:CRSP_WEIGHT; Stateful = $true }
if ($env:CRSP_PORT -ne '0') { $args2.Protocol = 'TCP'; $args2.RemotePort = $env:CRSP_PORT }
Add-VMNetworkAdapterExtendedAcl @args2`
	return script, env
}

// ApplyFence implements Driver. It applies the rules in order, and removes
// the ones it made when one fails, so a VM never keeps a half fence.
func (p *PSDriver) ApplyFence(ctx context.Context, ref VMRef, rules []FenceRule) error {
	if len(rules) == 0 {
		return errors.New("no fence rules")
	}
	for i, r := range rules {
		script, env := fenceCommand(r, extendedACLBase-i)
		env["CRSP_VMNAME"] = ref.Name
		if _, err := p.ps(ctx, script, env); err != nil {
			_, _ = p.ps(ctx, `Get-VMNetworkAdapterExtendedAcl -VMName $env:CRSP_VMNAME | Remove-VMNetworkAdapterExtendedAcl`,
				map[string]string{"CRSP_VMNAME": ref.Name})
			return fmt.Errorf("rule %d (%s): %w", i+1, r, err)
		}
	}
	return nil
}

// Attach implements Driver.
func (p *PSDriver) Attach(ctx context.Context, ref VMRef, disk string) error {
	_, err := p.ps(ctx, `Add-VMHardDiskDrive -VMName $env:CRSP_VMNAME -Path $env:CRSP_PATH`,
		map[string]string{"CRSP_VMNAME": ref.Name, "CRSP_PATH": disk})
	return err
}

// Detach implements Driver.
func (p *PSDriver) Detach(ctx context.Context, ref VMRef, disk string) error {
	_, err := p.ps(ctx, `Get-VMHardDiskDrive -VMName $env:CRSP_VMNAME -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $env:CRSP_PATH } | Remove-VMHardDiskDrive`,
		map[string]string{"CRSP_VMNAME": ref.Name, "CRSP_PATH": disk})
	return err
}

// Start implements Driver.
func (p *PSDriver) Start(ctx context.Context, ref VMRef) error {
	_, err := p.ps(ctx, `Start-VM -Name $env:CRSP_VMNAME`, map[string]string{"CRSP_VMNAME": ref.Name})
	return err
}

// Stop implements Driver.
func (p *PSDriver) Stop(ctx context.Context, ref VMRef) error {
	_, err := p.ps(ctx, `$v = Get-VM -Name $env:CRSP_VMNAME -ErrorAction SilentlyContinue; if ($v -and $v.State -ne 'Off') { Stop-VM -VM $v -TurnOff -Force }`,
		map[string]string{"CRSP_VMNAME": ref.Name})
	return err
}

// RemoveVM implements Driver.
func (p *PSDriver) RemoveVM(ctx context.Context, ref VMRef) error {
	_, err := p.ps(ctx, `$v = Get-VM -Name $env:CRSP_VMNAME -ErrorAction SilentlyContinue; if ($v) { Remove-VM -VM $v -Force }`,
		map[string]string{"CRSP_VMNAME": ref.Name})
	return err
}

const listScript = `
@(Get-VM | ForEach-Object {
  [pscustomobject]@{ id = $_.Id.ToString(); name = $_.Name; notes = "$($_.Notes)"; running = ($_.State -eq 'Running');
    memory_mb = [int]($_.MemoryAssigned / 1MB); cpus = [int]$_.ProcessorCount; disks = @($_.HardDrives | ForEach-Object { $_.Path }) }
}) | ConvertTo-Json -Compress -Depth 3
`

// List implements Driver.
func (p *PSDriver) List(ctx context.Context) ([]VMInfo, error) {
	out, err := p.ps(ctx, listScript, nil)
	if err != nil {
		return nil, err
	}
	return decodeVMs(out)
}

type vmJSON struct {
	ID       string   `json:"id"`
	Name     string   `json:"name"`
	Notes    string   `json:"notes"`
	Running  bool     `json:"running"`
	MemoryMB int      `json:"memory_mb"`
	CPUs     int      `json:"cpus"`
	Disks    []string `json:"disks"`
}

func decodeVMs(out string) ([]VMInfo, error) {
	out = strings.TrimSpace(out)
	if out == "" || out == "null" {
		return nil, nil
	}
	var many []vmJSON
	if err := json.Unmarshal([]byte(out), &many); err != nil {
		var one vmJSON
		if err2 := json.Unmarshal([]byte(out), &one); err2 != nil {
			return nil, fmt.Errorf("read the VM list: %w", err)
		}
		many = []vmJSON{one}
	}
	infos := make([]VMInfo, 0, len(many))
	for _, v := range many {
		infos = append(infos, VMInfo{Ref: VMRef{ID: v.ID, Name: v.Name}, Notes: v.Notes, Running: v.Running, MemoryMB: v.MemoryMB, CPUs: v.CPUs, Disks: v.Disks})
	}
	return infos, nil
}

// Dial implements Driver.
func (p *PSDriver) Dial(ctx context.Context, ref VMRef) (net.Conn, error) {
	if p.Dialer == nil {
		return nil, ErrNotSupported
	}
	return p.Dialer(ctx, ref.ID, vmguest.ServiceID)
}
